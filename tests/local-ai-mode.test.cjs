const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const mod = import('../src/utils/localAiMode.ts');
const healthy = {status:'ok',ai:'disabled',mode:'mock'};
const signal = () => new AbortController().signal;

test('Mock requires explicit healthy disabled external AI', async () => {
    const {classifyLocalAiMode:f} = await mod;
    assert.equal(f(healthy),'mock');
    assert.equal(f({status:'ok',ai:'disabled'}),'disabled');
    for(const x of [null,[],{},'ok',{...healthy,status:'error'},{...healthy,ai:'enabled'},{...healthy,mode:'unknown'},{...healthy,mode:null}]) assert.equal(f(x),'unverified');
});
test('Health request is relative, uncached and does not follow redirects',async()=>{
    const {readLocalAiMode:f}=await mod;
    const s=signal();
    assert.equal(await f(s,async(url,options)=>{
        assert.equal(url,'/api/health');
        assert.equal(options.cache,'no-store');
        assert.equal(options.redirect,'error');
        assert.equal(options.signal,s);
        return Response.json(healthy);
    }),'mock');
});
test('HTTP errors, HTML, invalid JSON and network failures stay unverified',async()=>{
    const {readLocalAiMode:f}=await mod;
    for(const request of [async()=>Response.json(healthy,{status:503}),async()=>new Response('<html>'),async()=>new Response('{',{headers:{'content-type':'application/json'}}),async()=>{throw Error('offline');}]) assert.equal(await f(signal(),request),'unverified');
});
test('Aborted request cannot confirm simulation',async()=>{
    const {readLocalAiMode:f}=await mod;
    const controller=new AbortController();
    controller.abort();
    assert.equal(await f(controller.signal,async()=>Response.json(healthy)),'unverified');
});
test('Every mode has five languages and safe regional fallback',async()=>{
    const {localAiModeMessage:f}=await mod;
    for(const mode of ['mock','disabled','unverified']) {
        assert.equal(new Set(['es','en','he','fr','pt'].map(l=>f(mode,l))).size,5);
        assert.equal(f(mode,'he-IL'),f(mode,'he'));
        assert.equal(f(mode,'constructor'),f(mode,'es'));
    }
});
test('Notice is mounted in App and limited to local non-native web',()=>{
    const app=fs.readFileSync('src/App.tsx','utf8');
    const notice=fs.readFileSync('src/components/LocalAiModeNotice.tsx','utf8');
    assert.ok(app.includes('<LocalAiModeNotice />'));
    assert.ok(notice.includes('isLocalRestPreviewHost(window.location.hostname, Capacitor.isNativePlatform())'));
    assert.ok(notice.includes("useState<LocalAiMode>('unverified')"));
});
