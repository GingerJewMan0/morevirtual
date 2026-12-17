const test = require('node:test');
const assert = require('node:assert/strict');
const preview = import('../src/utils/religiousReminderPreview.ts');
const mexico = {name:'Mexico City',latitude:19.4326,longitude:-99.1332,tzid:'America/Mexico_City'};
const policy = {candleLightingMinutes:18,nightfallDegrees:8.5,restLeadMinutes:120,fridayChanukahLeadMinutes:15,nightfallDelayMinutes:1};
const now = new Date('2026-12-17T18:00:00Z');
const row = (id,iso,status='candidate',civilDate='2026-12-17') => ({id,kind:'rest',civilDate,at:iso===null?null:new Date(iso),status});
async function select(entries,instant=now,days=1,tzid=mexico.tzid) {
    return (await preview).selectReminderPreview(entries,instant,days,tzid);
}

test('Preview excludes past, current instant and exclusive upper boundary', async()=>{
    const p=await select([
        row('past','2026-12-17T17:59:59.999Z'),row('now','2026-12-17T18:00:00Z'),
        row('future','2026-12-17T18:00:00.001Z'),row('last','2026-12-18T17:59:59.999Z'),
        row('end','2026-12-18T18:00:00Z')]);
    assert.deepEqual(p.candidates.map(x=>x.id),['future','last']);
});
test('Preview orders exact instants, not civil labels, with stable ties',async()=>{
    const p=await select([
        row('z','2026-12-18T01:00:00Z'),row('b','2026-12-17T22:00:00Z'),
        row('a','2026-12-17T22:00:00Z','candidate','2026-12-18')]);
    assert.deepEqual(p.candidates.map(x=>x.id),['a','b','z']);
});
test('Restricted and unavailable reminders are never candidates',async()=>{
    const p=await select([row('blocked','2026-12-17T19:00:00Z','suppressed-rest'),
        row('uncertain','2026-12-17T20:00:00Z','unavailable'),
        row('safe','2026-12-17T21:00:00Z')]);
    assert.deepEqual(p.candidates.map(x=>x.id),['safe']);
    assert.deepEqual(p.suppressed.map(x=>x.id),['blocked']);
    assert.deepEqual(p.unavailable.map(x=>x.id),['uncertain']);
});
test('Unknown times stay separate and use selected city civil dates',async()=>{
    const entries=[row('previous',null,'unavailable','2026-12-16'),
        row('today',null,'unavailable','2026-12-17'),row('next',null,'unavailable','2026-12-18'),
        row('after',null,'unavailable','2026-12-19')];
    const instant=new Date('2026-12-18T02:00:00Z');
    const p=await select(entries,instant,1);
    assert.deepEqual(p.unavailable.map(x=>x.id),['today','next']);
    assert.equal(p.candidates.length,0);
    const utc=await select(entries,instant,1,'UTC');
    assert.deepEqual(utc.unavailable.map(x=>x.id),['next','after']);
});
test('Invalid windows and timezone reject instead of returning availability',async()=>{
    const {selectReminderPreview:f}=await preview;
    for(const days of [0,-1,91,1.5,NaN]) assert.throws(()=>f([],now,days,mexico.tzid));
    assert.throws(()=>f([],new Date(NaN),1,mexico.tzid));
    assert.throws(()=>f([],now,1,'Invalid/Timezone'));
});
test('Duplicate IDs and inconsistent times are rejected',async()=>{
    const {selectReminderPreview:f}=await preview;
    const item=row('same','2026-12-17T19:00:00Z');
    assert.throws(()=>f([item,item],now,1,mexico.tzid));
    assert.throws(()=>f([row('missing',null)],now,1,mexico.tzid));
    assert.throws(()=>f([row('invalid','invalid')],now,1,mexico.tzid));
});
test('Filtering does not reorder or change the original plan',async()=>{
    const entries=[row('b','2026-12-17T21:00:00Z'),row('a','2026-12-17T19:00:00Z')];
    const before=JSON.stringify(entries);
    await select(entries);
    assert.equal(JSON.stringify(entries),before);
});
test('Rolling horizon is elapsed time even across daylight saving changes',async()=>{
    const instant=new Date('2026-03-08T06:00:00Z');
    const p=await select([],instant,1,'America/New_York');
    assert.equal(p.until.getTime()-p.from.getTime(),86400000);
});
test('Real preview crosses Gregorian years without losing January reminders',async()=>{
    const {buildReligiousReminderPreview:build}=await preview;
    const instant=new Date('2027-12-30T18:00:00Z');
    const p=build(instant,14,mexico,false,policy);
    const all=[...p.candidates,...p.suppressed,...p.unavailable];
    assert.ok(all.some(x=>x.kind==='chanukah' && x.civilDate==='2027-12-31' && x.dayNumber===8));
    assert.ok(all.some(x=>x.kind==='rest' && x.firstRestDate==='2028-01-01'));
    assert.ok(all.some(x=>x.kind==='rest' && x.firstRestDate==='2028-01-08'));
    assert.equal(new Set(all.map(x=>x.id)).size,all.length);
    for(const x of [...p.candidates,...p.suppressed]) assert.ok(x.at>p.from && x.at<p.until);
});
test('Real preview uses no fetch and retains suppressed Omer separately',async()=>{
    const {buildReligiousReminderPreview:build}=await preview;
    const original=globalThis.fetch;
    let attempts=0;
    try {
        globalThis.fetch=async()=>{attempts++;throw new Error('External requests forbidden');};
        const p=build(new Date('2026-04-02T18:00:00Z'),7,mexico,false,policy);
        assert.ok(p.suppressed.some(x=>x.kind==='omer' && x.dayNumber===1));
        assert.ok(!p.candidates.some(x=>x.kind==='omer' && x.dayNumber===1));
        assert.equal(attempts,0);
    } finally {globalThis.fetch=original;}
});
