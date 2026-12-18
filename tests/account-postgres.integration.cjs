const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomUUID, createHash } = require('node:crypto');
const { Pool } = require('pg');

test('Local PostgreSQL authentication and simulated AI isolation', {timeout: 120000}, async t => {
  assert.equal(process.env.RABVIRTUAL_ENABLE_AUTH,'true');
  assert.ok(process.env.RABVIRTUAL_DB_PASSWORD && process.env.RABVIRTUAL_DB_PASSWORD.length>=15);
  const pool = new Pool({host:'127.0.0.1',port:5432,database:'db_rabino_virtual_dev',
    user:'rabino_virtual_dev',password:process.env.RABVIRTUAL_DB_PASSWORD,ssl:false,connectionTimeoutMillis:5000,statement_timeout:5000});
  const id=randomUUID();
  const emailA='test-'+id+'-a@example.invalid', emailB='test-'+id+'-b@example.invalid';
  const password='fictional-'+randomUUID();
  let child, closed;
  t.after(async()=>{
    if(child && child.exitCode===null && child.signalCode===null) child.kill();
    if(closed) await closed;
    try {await pool.query('DELETE FROM rabvirtual_auth.users WHERE email=ANY($1::text[])',[[emailA,emailB]]);}
    finally {await pool.end();}
    console.log('[OK] Test server stopped and only generated test accounts removed');
  });
  const db=await pool.query('SELECT current_database() AS db,current_user AS role');
  assert.equal(db.rows[0].db,'db_rabino_virtual_dev');
  assert.equal(db.rows[0].role,'rabino_virtual_dev');
  child=spawn(process.execPath,['--import','tsx','server.ts'],{
    cwd:process.cwd(), env:{...process.env,NODE_ENV:'production',PORT:'0',RENDER:'false',
      RABVIRTUAL_ENABLE_LIVE_AI:'false',RABVIRTUAL_LOCAL_MOCKS:'true',RABVIRTUAL_ENABLE_AUTH:'true',
      GEMINI_API_KEY:'LOCAL_TEST_ONLY',ELEVENLABS_API_KEY:'LOCAL_TEST_ONLY',
      GOOGLE_API_KEY:'LOCAL_TEST_ONLY',API_KEY:'LOCAL_TEST_ONLY',NODE_OPTIONS:''},
    stdio:['ignore','pipe','pipe'],windowsHide:true
  });
  closed=new Promise(resolve=>child.once('close',resolve));
  const port=await new Promise((resolve,reject)=>{
    let output='';
    const timer=setTimeout(()=>reject(new Error('Startup timeout')),20000);
    child.once('error',e=>{clearTimeout(timer);reject(e);});
    child.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exit '+code));});
    child.stdout.on('data',chunk=>{
      output+=String(chunk);
      const m=output.match(/listening on http:\/\/127\.0\.0\.1:(\d+)/);
      if(m){clearTimeout(timer);resolve(Number(m[1]));}
    });
    child.stderr.on('data',()=>{}); // Do not dump potential credentials from dependency errors.
  });
  const request=(path,{token,body,method=body===undefined?'GET':'POST',origin}={})=>{
    const headers={};
    if(token)headers.Authorization='Bearer '+token;
    if(body!==undefined)headers['Content-Type']='application/json';
    if(origin)headers.Origin=origin;
    return fetch('http://127.0.0.1:'+port+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
  };
  const post=(path,body,token)=>request(path,{body,token});
  let a,b,otherSession;
  await t.test('Real providers disabled and simulation explicitly enabled',async()=>{
    const r=await request('/api/health'); assert.equal(r.status,200);
    assert.deepEqual(await r.json(),{status:'ok',ai:'disabled',mode:'mock'});
    assert.deepEqual(await (await request('/api/auth/status')).json(),{enabled:true});
  });
  await t.test('Unauthenticated AI routes and me are rejected before handlers',async()=>{
    for(const route of ['chat','tts','transcribe','translate-content','translate-parasha']){
      assert.equal((await post('/api/'+route,{})).status,401);
    }
    assert.equal((await request('/api/auth/me')).status,401);
  });
  await t.test('Foreign browser origin is denied',async()=>{
    assert.equal((await request('/api/auth/status',{origin:'https://example.invalid'})).status,403);
  });
  await t.test('Cannot set a premium tier through registration',async()=>{
    const r=await post('/api/auth/register',{email:emailA,password,tier:'premium'});
    assert.equal(r.status,400);
  });
  await t.test('Create two distinct free accounts',async()=>{
    for(const email of [emailA,emailB]){
      const r=await post('/api/auth/register',{email,password});
      assert.equal(r.status,201);
      assert.equal(r.headers.get('cache-control'),'no-store');
      const v=await r.json();
      assert.deepEqual(Object.keys(v.user).sort(),['email','id','tier']);
      assert.equal(v.user.tier,'free');
      assert.equal(v.user.email,email);
      assert.match(v.token,/^[A-Za-z0-9_-]{43}$/);
      if(email===emailA)a=v;else b=v;
    }
    assert.notEqual(a.user.id,b.user.id);assert.notEqual(a.token,b.token);
  });
  await t.test('Database stores hashes, never raw credentials or session tokens',async()=>{
    const r=await pool.query('SELECT password_hash FROM rabvirtual_auth.users WHERE id=$1',[a.user.id]);
    assert.match(r.rows[0].password_hash,/^scrypt-v1:/);
    assert.ok(!r.rows[0].password_hash.includes(password));
    const q=await pool.query('SELECT token_hash FROM rabvirtual_auth.sessions WHERE user_id=$1',[a.user.id]);
    assert.equal(q.rows[0].token_hash,createHash('sha256').update(a.token).digest('hex'));
    assert.notEqual(q.rows[0].token_hash,a.token);
  });
  await t.test('Runtime database role cannot grant Premium',async()=>{
    await assert.rejects(pool.query("UPDATE rabvirtual_auth.users SET tier='premium' WHERE id=$1",[a.user.id]),e=>e.code==='42501');
    assert.equal((await pool.query('SELECT tier FROM rabvirtual_auth.users WHERE id=$1',[a.user.id])).rows[0].tier,'free');
  });
  await t.test('Identity is determined exclusively by the session',async()=>{
    for(const session of [a,b]){
      const r=await request('/api/auth/me',{token:session.token});
      assert.equal(r.status,200); assert.deepEqual((await r.json()).user,session.user);
    }
    assert.equal((await request('/api/auth/me',{token:'x'.repeat(43)})).status,401);
  });
  await t.test('Duplicate email and incorrect password are rejected',async()=>{
    assert.equal((await post('/api/auth/register',{email:emailA.toUpperCase(),password})).status,409);
    assert.equal((await post('/api/auth/login',{email:emailA,password:'wrong-fictional-password'})).status,401);
    assert.equal((await post('/api/auth/login',{email:'missing-'+id+'@example.invalid',password})).status,401);
  });
  await t.test('Login creates a new independent session',async()=>{
    const r=await post('/api/auth/login',{email:emailA,password}); assert.equal(r.status,200);
    otherSession=await r.json(); assert.notEqual(otherSession.token,a.token);
    assert.equal(otherSession.user.id,a.user.id);
  });
  await t.test('Authenticated chat still uses simulated SSE',async()=>{
    const r=await post('/api/chat',{messages:[{role:'user',content:'prueba ficticia'}],language:'es'},a.token);
    assert.equal(r.status,200); assert.equal(r.headers.get('x-rabvirtual-mode'),'mock');
    assert.match(await r.text(),/\[DONE\]/);
  });
  await t.test('Logout revokes exactly the selected session and protects AI again',async()=>{
    assert.equal((await request('/api/auth/logout',{method:'POST',token:a.token})).status,204);
    assert.equal((await request('/api/auth/me',{token:a.token})).status,401);
    assert.equal((await post('/api/chat',{},a.token)).status,401);
    for(const session of [otherSession,b]){
      assert.equal((await request('/api/auth/me',{token:session.token})).status,200);
      assert.equal((await request('/api/auth/logout',{method:'POST',token:session.token})).status,204);
    }
  });
});
