const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=()=>fs.readFileSync('dist/index.html','utf8');
const families={'Cinzel':[500,600,700],'Frank Ruhl Libre':[400,500,700],'Heebo':[300,400,500,600,700],'Plus Jakarta Sans':[300,400,500,600,700]};
function localAsset(url,base='/'){
  const origin='http://127.0.0.1:4173';
  const parsed=new URL(url,origin+base);
  assert.equal(parsed.origin,origin,'External asset: '+url);
  const file=path.join('dist',decodeURIComponent(parsed.pathname).replace(/^\/+/,''));
  assert.ok(fs.existsSync(file),file);
  assert.ok(fs.statSync(file).isFile(),file);
  return file;
}
test('Built HTML no longer references Google Fonts',()=>{
  assert.doesNotMatch(html(),/fonts\.(?:googleapis|gstatic)\.com/i);
});
test('Built favicon resolves to a real JPEG asset',()=>{
  const tags=[...html().matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]);
  const icon=tags.find(t=>/\brel=["']icon["']/i.test(t));
  assert.ok(icon);
  assert.match(icon,/\btype=["']image\/jpeg["']/i);
  const href=icon.match(/\bhref=["']([^"']+)["']/i);
  assert.ok(href);
  const bytes=fs.readFileSync(localAsset(href[1]));
  assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
  assert.deepEqual(bytes,fs.readFileSync('src/icon.jpg'));
});
test('All four original font families and requested weights are bundled locally',()=>{
  const files=fs.readdirSync('dist/assets').filter(f=>f.endsWith('.css'));
  const faces=files.flatMap(f=>[...fs.readFileSync(path.join('dist/assets',f),'utf8').matchAll(/@font-face\s*\{[^}]*\}/g)].map(m=>({css:m[0],base:'/assets/'+f})));
  for(const [name,weights] of Object.entries(families)){
    for(const weight of weights){
      const selected=faces.filter(({css})=>{
        const family=css.match(/font-family\s*:\s*([^;}]+)/i)?.[1].trim().replace(/^["']|["']$/g,'');
        const w=css.match(/font-weight\s*:\s*([^;}]+)/i)?.[1].trim();
        return family===name && (w===String(weight) || (weight===400&&w==='normal') || (weight===700&&w==='bold'));
      });
      assert.ok(selected.length,`${name} ${weight}`);
      let foundWoff2=false;
      for(const {css,base} of selected){
        for(const match of css.matchAll(/url\(\s*(["']?)([^)"']+)\1\s*\)/g)){
          const url=match[2].trim();
          if(url.startsWith('data:'))continue;
          const file=localAsset(url,base);
          if(file.endsWith('.woff2')){
            assert.equal(fs.readFileSync(file).subarray(0,4).toString('ascii'),'wOF2');
            foundWoff2=true;
          }
        }
      }
      assert.ok(foundWoff2,`Missing local WOFF2: ${name} ${weight}`);
    }
  }
});
test('Font license notices are distributed with the application',()=>{
  for(const name of ['cinzel','frank-ruhl-libre','heebo','plus-jakarta-sans']){
    assert.match(fs.readFileSync(`dist/licenses/fonts/${name}.txt`,'utf8'),/SIL OPEN FONT LICENSE/i);
  }
});
