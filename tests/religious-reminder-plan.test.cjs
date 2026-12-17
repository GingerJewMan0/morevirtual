const test=require('node:test');
const assert=require('node:assert/strict');
let fetches=0;
globalThis.fetch=async()=>{fetches++;throw new Error('External fetch forbidden');};
const engine=import('../src/utils/religiousReminderPlan.ts');
const solar=import('../src/utils/localZmanim.ts');
const mexico={name:'Mexico City',latitude:19.4326,longitude:-99.1332,tzid:'America/Mexico_City'};
const policy={candleLightingMinutes:18,nightfallDegrees:8.5,restLeadMinutes:120,fridayChanukahLeadMinutes:15,nightfallDelayMinutes:1};
const plans=engine.then(({buildReligiousReminderPlan:build})=>({
    diaspora:build(2026,mexico,false,policy),
    israel:build(2026,mexico,true,policy),
    next:build(2027,mexico,false,policy),
}));
const kind=(list,k)=>list.filter(e=>e.kind===k);

test('Omer contains 49 civil evenings with correct numbers',async()=>{
    const o=kind((await plans).diaspora,'omer');
    assert.equal(o.length,49);
    assert.deepEqual(o.map(e=>e.dayNumber),Array.from({length:49},(_,i)=>i+1));
    assert.equal(o[0].civilDate,'2026-04-02');
    assert.equal(o.at(-1).civilDate,'2026-05-20');
});
test('Chanukah contains eight nights including Friday',async()=>{
    const c=kind((await plans).diaspora,'chanukah');
    assert.equal(c.length,8);
    assert.equal(c[0].civilDate,'2026-12-04');
    assert.equal(c.at(-1).civilDate,'2026-12-11');
    assert.deepEqual(c.map(e=>e.dayNumber),[1,2,3,4,5,6,7,8]);
    const {calculateDailyZmanim}=await solar;
    const sunset=calculateDailyZmanim(c[0].civilDate,mexico,policy).shekia;
    assert.equal(sunset.getTime()-c[0].at.getTime(),33*60000);
    assert.equal(c[0].status,'candidate');
});
test('Saturday Chanukah candidate is after calculated nightfall',async()=>{
    const c=kind((await plans).diaspora,'chanukah')[1];
    const {calculateDailyZmanim}=await solar;
    const end=calculateDailyZmanim(c.civilDate,mexico,policy).tzaitHakochavim;
    assert.equal(c.at.getTime()-end.getTime(),60000);
    assert.equal(c.status,'candidate');
});
test('Pesach and Shabbat yield one advance reminder in Diaspora',async()=>{
    const r=kind((await plans).diaspora,'rest').find(e=>e.civilDate==='2026-04-01');
    assert.equal(r.firstRestDate,'2026-04-02');
    assert.equal(r.lastRestDate,'2026-04-04');
    assert.equal(r.includesShabbat,true);
    assert.equal(r.includesYomTov,true);
    assert.ok(!kind((await plans).diaspora,'rest').some(e=>e.civilDate==='2026-04-03'));
    const {calculateDailyZmanim}=await solar;
    const sunset=calculateDailyZmanim(r.civilDate,mexico,policy).shekia;
    assert.equal(sunset.getTime()-r.at.getTime(),138*60000);
});
test('Israel calendar separates Pesach from subsequent Shabbat',async()=>{
    const r=kind((await plans).israel,'rest');
    assert.equal(r.find(e=>e.civilDate==='2026-04-01').lastRestDate,'2026-04-02');
    assert.equal(r.find(e=>e.civilDate==='2026-04-03').firstRestDate,'2026-04-04');
});
test('Omer during a continuing rest is suppressed',async()=>{
    const a=kind((await plans).diaspora,'omer')[0];
    const b=kind((await plans).israel,'omer')[0];
    assert.equal(a.status,'suppressed-rest');
    assert.equal(b.status,'candidate');
});
test('Year boundary and following Hebrew year are calculated',async()=>{
    const {next}=await plans;
    const c=kind(next,'chanukah');
    const o=kind(next,'omer');
    assert.equal(c.length,8);
    assert.equal(c[0].civilDate,'2027-12-24');
    assert.equal(c.at(-1).civilDate,'2027-12-31');
    assert.equal(o.length,49);
    assert.equal(o[0].civilDate,'2027-04-22');
    assert.equal(o.at(-1).civilDate,'2027-06-09');
});
test('Candidate IDs are stable and unique and dates are ordered',async()=>{
    const {diaspora}=await plans;
    const {buildReligiousReminderPlan:build}=await engine;
    assert.equal(new Set(diaspora.map(e=>e.id)).size,diaspora.length);
    assert.deepEqual(build(2026,mexico,false,policy),diaspora);
    for(let i=1;i<diaspora.length;i++) assert.ok(diaspora[i].civilDate>=diaspora[i-1].civilDate);
});
test('Polar missing solar events are not candidates',async()=>{
    const {buildReligiousReminderPlan:build}=await engine;
    const list=build(2026,{name:'Tromso',latitude:69.6492,longitude:18.9553,tzid:'Europe/Oslo'},false,policy);
    const r=list.find(e=>e.kind==='rest' && e.civilDate==='2026-06-19');
    assert.equal(r.at,null);
    assert.equal(r.status,'unavailable');
});
test('Invalid configuration rejects rather than invents reminders',async()=>{
    const {buildReligiousReminderPlan:build}=await engine;
    assert.throws(()=>build(2026,mexico,undefined,policy));
    assert.throws(()=>build(2026,mexico,false,{...policy,restLeadMinutes:0}));
    assert.throws(()=>build(2026,{...mexico,tzid:'Invalid/Timezone'},false,policy));
    assert.throws(()=>build(2026,{...mexico,latitude:91},false,policy));
});
test('Labels exist in five languages with regional fallback',async()=>{
    const {reminderLabel}=await engine;
    const item=kind((await plans).diaspora,'omer')[0];
    assert.equal(new Set(['es','en','he','fr','pt'].map(l=>reminderLabel(item,l))).size,5);
    assert.equal(reminderLabel(item,'es-MX'),reminderLabel(item,'es'));
    assert.equal(reminderLabel(item,'constructor'),reminderLabel(item,'es'));
    assert.match(reminderLabel(item,'he'),/1$/);
});
test('All plans are calculated without fetch',async()=>{
    await plans;
    assert.equal(fetches,0);
});
