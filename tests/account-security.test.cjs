const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sec = import('../auth/security.ts');
const cfg = import('../auth/config.ts');
const client = import('../src/utils/authSession.ts');

test('Email normalization and invalid inputs', async () => {
  const { normalizeEmail:f } = await sec;
  assert.equal(f('  Test+alias@Example.invalid  '), 'test+alias@example.invalid');
  for (const v of [null, [], 1, {}, 'x', 'x@y', 'a b@x.invalid', 'a@x.invalid\r\nBcc:x', 'x'.repeat(255)+'@x.invalid']) assert.equal(f(v), null);
});
test('Password length and whitespace are not silently changed', async () => {
  const {validPassword:f}=await sec;
  assert.equal(f('x'.repeat(14)),false); assert.equal(f('x'.repeat(15)),true);
  assert.equal(f(' '.repeat(15)),false); assert.equal(f('x'.repeat(129)),false);
  assert.equal(f(123),false); assert.equal(f('😀'.repeat(128)),true);
});
test('Password digests have salts and verify only exact password', async () => {
  const {hashPassword,verifyPassword}=await sec;
  const password='fictional-long test password';
  const first=await hashPassword(password), second=await hashPassword(password);
  assert.match(first,/^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.notEqual(first,second); assert.ok(!first.includes(password));
  assert.equal(await verifyPassword(password,first),true);
  assert.equal(await verifyPassword(password+'!',first),false);
  assert.equal(await verifyPassword(password,null),false);
  assert.equal(await verifyPassword(password,'malformed'),false);
});
test('Password hashing rejects unbounded concurrency', async () => {
  const {hashPassword,HashBusy}=await sec;
  const password='long fictional data';
  const first=hashPassword(password), second=hashPassword(password);
  try { await assert.rejects(hashPassword(password), HashBusy); }
  finally { await Promise.all([first,second]); }
});
test('Opaque tokens have high entropy and only their digest is stored', async () => {
  const {issueToken,tokenDigest,bearer}=await sec;
  const a=issueToken(), b=issueToken();
  assert.equal(a.length,43); assert.notEqual(a,b);
  assert.equal(bearer('Bearer '+a),a); assert.equal(bearer('Bearer '+a+' '),null);
  assert.equal(bearer('Basic '+a),null); assert.equal(bearer([a]),null);
  assert.match(tokenDigest(a),/^[a-f0-9]{64}$/); assert.notEqual(tokenDigest(a),a);
});
test('Attempt limiter expires windows and caps high-cardinality state',async()=>{
  const {AttemptLimiter}=await sec; const x=new AttemptLimiter(2,100,2);
  assert.ok(x.allow('a',0)); assert.ok(x.allow('a',1)); assert.ok(!x.allow('a',2));
  assert.ok(x.allow('b',3)); assert.ok(!x.allow('c',4)); assert.ok(x.allow('c',105));
});
test('Auth never enables inadvertently and real AI is blocked in this block',async()=>{
  const {localAuthConfig:f}=await cfg;
  assert.equal(f({},false,false),null);
  assert.equal(f({RABVIRTUAL_ENABLE_AUTH:'false'},false,false),null);
  assert.throws(()=>f({RABVIRTUAL_ENABLE_AUTH:'true'},false,false),/PASSWORD_REQUIRED/);
  assert.throws(()=>f({},true,true),/PRODUCTION_NOT_READY/);
  assert.throws(()=>f({RABVIRTUAL_ENABLE_AUTH:'true'},true,false),/PRODUCTION_NOT_READY/);
  const r=f({RABVIRTUAL_ENABLE_AUTH:'true',RABVIRTUAL_DB_PASSWORD:'fictional-password',PGDATABASE:'unrelated',PGHOST:'remote'},false,false);
  assert.equal(r.database,'db_rabino_virtual_dev'); assert.equal(r.user,'rabino_virtual_dev'); assert.equal(r.host,'127.0.0.1');
});
test('Client accepts only valid account session responses with expiry', async ()=>{
  const {parseAuthResponse:f}=await client;
  const good={user:{id:'d51cfc4e-7e25-4f46-b553-aa83be2cab42',email:'test@example.invalid',tier:'free'},token:'a'.repeat(43),expiresAt:new Date(Date.now()+60000).toISOString()};
  assert.ok(f(good)); assert.equal(f({...good,token:'weak'}),null);
  assert.equal(f({...good,user:{...good.user,tier:'admin'}}),null);
  assert.equal(f({...good,expiresAt:new Date(Date.now()-1).toISOString()}),null);
});
test('Session memory invalidates captured scopes on login and logout', async ()=>{
  const {createSessionMemory}=await client; const m=createSessionMemory();
  const valid={user:{id:'d51cfc4e-7e25-4f46-b553-aa83be2cab42',email:'test@example.invalid',tier:'free'},token:'a'.repeat(43),expiresAt:new Date(Date.now()+60000).toISOString()};
  assert.throws(()=>m.install(valid),/INVALID_RESPONSE/);
  m.setStatus('enabled'); const before=m.get().scope; m.install(valid);
  const scope=m.get().scope;
  try {
    assert.equal(m.token(scope),valid.token); assert.throws(()=>m.token(before),/SESSION_CHANGED/);
    assert.equal(m.get().user.tier,'free'); assert.equal(Object.hasOwn(m.get(),'token'),false);
    m.clear(before); assert.ok(m.get().user);
  } finally { m.clear(scope); }
  assert.equal(m.get().user,null); assert.equal(m.token(m.get().scope),null);
});
test('Account verification precedes simulation; unverified premium paths are removed',()=>{
  const server=fs.readFileSync('server.ts','utf8'), app=fs.readFileSync('src/App.tsx','utf8');
  assert.ok(server.indexOf("app.use('/api/auth'") < server.indexOf("app.use('/api', requireAccount"));
  assert.ok(server.indexOf("app.use('/api', requireAccount") < server.indexOf("app.use('/api', createLocalMockRouter"));
  assert.ok(!app.includes('activate_premium')); assert.ok(!app.includes('rabino_virtual_premium'));
  assert.ok(!app.includes('<PaymentModal '));
  assert.match(app,/isPremium = auth\.user\?\.tier === 'premium'/);
  assert.match(app,/guestStorage = auth\.status === 'disabled'/);
});
test('All account strings are present and regional variants resolve',async()=>{
  const {accountLabels:f}=await import('../src/utils/accountLabels.ts');
  const keys=Object.keys(f('es')).sort();
  for(const lang of ['es-MX','en-US','he-IL','fr-FR','pt-BR']){
    const l=f(lang); assert.deepEqual(Object.keys(l).sort(),keys);
    assert.ok(Object.values(l).every(s=>s.length>0));
  }
  assert.deepEqual(f('__proto__'),f('es')); assert.notEqual(f('he').title,f('es').title);
});
test('Migration starts all accounts free, prevents runtime tier updates, and cascades sessions',()=>{
  const sql=fs.readFileSync('sql/001_auth.sql','utf8');
  assert.match(sql,/tier text NOT NULL DEFAULT 'free'/);
  assert.match(sql,/INSERT \(id,email,password_hash\)/);
  assert.ok(!/GRANT[^;]*UPDATE[^;]*ON rabvirtual_auth\.users/i.test(sql));
  assert.match(sql,/REFERENCES rabvirtual_auth\.users\(id\) ON DELETE CASCADE/);
});
