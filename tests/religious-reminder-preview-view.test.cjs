const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const view = import('../src/utils/religiousReminderPreviewView.ts');
const now = new Date('2026-04-02T18:00:00Z');
const plan = view.then(v=>v.createReminderPreview(now,7,'mexico_city','diaspora'));

test('Preview panel labels cover five languages and regional variants',async()=>{
    const v=await view;
    const langs=['es','en','he','fr','pt'];
    const keys=Object.keys(v.reminderPreviewLabels('es')).sort();
    for(const lang of langs){
        const labels=v.reminderPreviewLabels(lang);
        assert.deepEqual(Object.keys(labels).sort(),keys);
        assert.ok(Object.values(labels).every(x=>typeof x==='string' && x.length>0));
    }
    assert.equal(new Set(langs.map(l=>v.reminderPreviewLabels(l).title)).size,5);
    assert.equal(v.reminderPreviewLanguage('he-IL'),'he');
    assert.equal(v.reminderPreviewLanguage('constructor'),'es');
});
test('Preview requires a saved city and explicit calendar selection',async()=>{
    const v=await view;
    for(const city of [null,'unknown']) assert.throws(()=>v.createReminderPreview(now,7,city,'diaspora'));
    for(const region of ['', 'unknown']) assert.throws(()=>v.createReminderPreview(now,7,'mexico_city',region));
    assert.throws(()=>v.createReminderPreview(now,91,'mexico_city','diaspora'));
});
test('Preview groups preserve suppressed entries and category filtering',async()=>{
    const v=await view;
    const p=await plan;
    const o=v.filterReminderGroups(p,'omer');
    assert.ok(o.suppressed.some(e=>e.dayNumber===1));
    assert.ok(!o.candidates.some(e=>e.dayNumber===1));
    assert.ok(Object.values(o).flat().every(e=>e.kind==='omer'));
    assert.deepEqual(v.filterReminderGroups(p,'all'),{candidates:p.candidates,suppressed:p.suppressed,unavailable:p.unavailable});
});
test('Displayed time uses selected city rather than device timezone',async()=>{
    const v=await view;
    const instant=new Date('2026-12-18T02:00:00Z');
    assert.match(v.formatReminderInstant(instant,'America/Mexico_City','en'),/17\/12\/2026.*20:00/);
    assert.match(v.formatReminderInstant(instant,'UTC','en'),/18\/12\/2026.*02:00/);
});
test('Preview panel calculations do not call fetch',async()=>{
    const v=await view;
    const original=globalThis.fetch;
    let attempts=0;
    try {globalThis.fetch=async()=>{attempts++;throw new Error('External fetch forbidden');};
        const p=v.createReminderPreview(now,7,'mexico_city','diaspora');
        assert.ok(p.candidates.length>0);
        assert.equal(attempts,0);
    } finally {globalThis.fetch=original;}
});
test('Settings mounts local-only panel without notification API calls',()=>{
    const settings=fs.readFileSync('src/components/SettingsTab.tsx','utf8');
    const component=fs.readFileSync('src/components/ReligiousReminderPreviewPanel.tsx','utf8');
    assert.ok(settings.includes('<ReligiousReminderPreviewPanel />'));
    assert.ok(component.includes('isLocalRestPreviewHost(window.location.hostname, Capacitor.isNativePlatform())'));
    assert.ok(!/LocalNotifications|requestPermissions|\.schedule\(/.test(component));
});
