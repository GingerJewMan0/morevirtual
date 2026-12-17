const test = require('node:test');
const assert = require('node:assert/strict');
const preview = import('../src/utils/localRestPreview.ts');
const zmanim = import('../src/utils/localZmanim.ts');
const city = {name:'Mexico City',latitude:19.4326,longitude:-99.1332,tzid:'America/Mexico_City'};
const profile = {cityId:'mexico_city',israel:false,candleLightingMinutes:18,nightfallDegrees:8.5};
const now = new Date('2026-12-17T18:00:00Z');
const raw = JSON.stringify(profile);

test('Preview limited to local non-native web hosts', async () => {
    const {isLocalRestPreviewHost: allowed} = await preview;
    for (const host of ['127.0.0.1','localhost','[::1]']) {
        assert.equal(allowed(host,false),true);
        assert.equal(allowed(host,true),false);
    }
    for (const host of ['rabvirtual.onrender.com','localhost.example.com','192.168.1.5','']) assert.equal(allowed(host,false),false);
});
test('Absent profile explicitly disables preview', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    assert.deepEqual(evaluate(now,'mexico_city',null),{status:'disabled'});
});
test('Missing or mismatched saved city is indeterminate', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    for (const id of [null,'unknown','jerusalem']) assert.equal(evaluate(now,id,raw).status,'indeterminate');
});
test('Invalid profiles do not imply availability', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    for (const value of ['{','null','[]','{}',JSON.stringify({...profile,israel:'false'}),JSON.stringify({...profile,nightfallDegrees:'8.5'}),JSON.stringify({...profile,nightfallDegrees:0})]) {
        assert.equal(evaluate(now,'mexico_city',value).status,'indeterminate');
    }
});
test('Configured ordinary date is available under test policy', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    assert.equal(evaluate(now,'mexico_city',raw).status,'available');
});
test('Re-evaluation enters and exits test interval', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    const {calculateWeeklyShabbat} = await zmanim;
    const times = calculateWeeklyShabbat('2026-12-18',city,profile);
    const at = ms => evaluate(new Date(ms),'mexico_city',raw).status;
    assert.equal(at(times.candleLighting.getTime()-1),'available');
    assert.equal(at(times.candleLighting.getTime()),'restricted');
    assert.equal(at(times.havdalah.getTime()-1),'restricted');
    assert.equal(at(times.havdalah.getTime()),'available');
});
test('Explicit Israel or Diaspora selection is respected', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    const at = new Date('2026-04-03T10:00:00Z');
    const j = {...profile,cityId:'jerusalem'};
    assert.equal(evaluate(at,'jerusalem',JSON.stringify({...j,israel:true})).status,'available');
    assert.equal(evaluate(at,'jerusalem',JSON.stringify({...j,israel:false})).status,'restricted');
});
test('Preview evaluation makes no fetch requests', async () => {
    const {evaluateLocalRestPreview: evaluate} = await preview;
    const original = globalThis.fetch;
    let attempts=0;
    try {
        globalThis.fetch=async()=>{attempts++;throw new Error('fetch forbidden');};
        assert.equal(evaluate(now,'mexico_city',raw).status,'available');
        assert.equal(attempts,0);
    } finally { globalThis.fetch=original; }
});
