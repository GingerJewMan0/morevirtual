const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

test('Local server isolation', async (t) => {
    const child = spawn(
        process.execPath,
        ['--import', 'tsx', 'server.ts'],
        {
            cwd: process.cwd(),
            env: {
                ...process.env,
                NODE_OPTIONS: '',
                NODE_ENV: 'production',
                PORT: '0',
                RENDER: 'false',
                RABVIRTUAL_ENABLE_LIVE_AI: 'false',
                RABVIRTUAL_ENABLE_AUTH: 'false',
                RABVIRTUAL_DB_PASSWORD: '',
                RABVIRTUAL_LOCAL_MOCKS: 'false',
                GEMINI_API_KEY: 'LOCAL_TEST_ONLY',
                ELEVENLABS_API_KEY: 'LOCAL_TEST_ONLY'
            },
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true
        }
    );

    const closed = new Promise(resolve => {
        child.once('close', resolve);
    });

    t.after(async () => {
        if (
            child.pid &&
            child.exitCode === null &&
            child.signalCode === null
        ) {
            child.kill();
        }

        await closed;
        console.log('[OK] Test server closed');
    });

    child.stderr.on('data', chunk => {
        process.stderr.write(chunk);
    });

    const port = await new Promise((resolve, reject) => {
        let output = '';

        const timer = setTimeout(() => {
            reject(new Error('Server startup timeout'));
        }, 15000);

        child.stdout.on('data', chunk => {
            output += chunk.toString();

            const match = output.match(
                /listening on http:\/\/127\.0\.0\.1:(\d+)/
            );

            if (match) {
                clearTimeout(timer);
                resolve(Number(match[1]));
            }
        });

        child.once('error', error => {
            clearTimeout(timer);
            reject(error);
        });

        child.once('exit', code => {
            clearTimeout(timer);
            reject(new Error('Server exited: ' + code));
        });
    });

    assert.ok(port > 0);

    const base = 'http://127.0.0.1:' + port;

    async function request(path, options = {}) {
        return fetch(base + path, {
            ...options,
            redirect: 'error',
            signal: AbortSignal.timeout(5000)
        });
    }

    await t.test('Health check', async () => {
        const response = await request('/api/health');

        assert.equal(response.status, 200);

        assert.deepEqual(await response.json(), {
            status: 'ok',
            ai: 'disabled'
        });
    });

    let html = '';

    await t.test('Local HTML and CSP', async () => {
        const response = await request('/');

        assert.equal(response.status, 200);

        const csp = response.headers.get(
            'content-security-policy'
        );

        assert.ok(csp);

        const directives = new Map(
            csp.split(';').map(part => {
                const [name, ...values] =
                    part.trim().split(/\s+/);

                return [name, values.join(' ')];
            })
        );

        assert.equal(
            directives.get('connect-src'),
            "'self'"
        );

        assert.equal(
            directives.get('script-src'),
            "'self'"
        );

        assert.equal(
            directives.get('object-src'),
            "'none'"
        );

        assert.equal(
            directives.get('frame-src'),
            "'none'"
        );

        html = await response.text();

        assert.match(html, /<html[\s>]/i);
    });

    await t.test('No inline executable scripts', async () => {
        const response = await request('/');

        assert.equal(response.status, 200);

        const document = await response.text();

        const scripts = [...document.matchAll(
            /<script\b([^>]*)>/gi
        )];

        assert.ok(scripts.length > 0);

        for (const script of scripts) {
            assert.match(
                script[1],
                /(?:^|\s)src\s*=/
            );
        }

        assert.ok(!document.includes('window.WebSocket'));
        assert.ok(!document.includes('dummyWs'));
        assert.ok(!document.includes('OrigWS'));
    });

    await t.test('Additional security headers', async () => {
        const response = await request('/');

        assert.equal(
            response.headers.get('x-content-type-options'),
            'nosniff'
        );

        assert.equal(
            response.headers.get('referrer-policy'),
            'no-referrer'
        );

        await response.text();
    });

    await t.test('Local static resources', async () => {
        const match = html.match(
            /(?:src|href)="(\/assets\/[^"]+)"/
        );

        assert.ok(match);

        const response = await request(match[1]);

        assert.equal(response.status, 200);

        await response.arrayBuffer();
    });

    const endpoints = [
        '/api/chat',
        '/api/tts',
        '/api/transcribe',
        '/api/translate-content',
        '/api/translate-parasha'
    ];

    for (const endpoint of endpoints) {
        await t.test(endpoint + ' blocked', async () => {
            const response = await request(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    test: true
                })
            });

            assert.equal(response.status, 503);

            assert.equal(
                (await response.json()).code,
                'AI_DISABLED'
            );
        });
    }

    await t.test('Malformed JSON blocked', async () => {
        const response = await request('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: '{"invalid":'
        });

        assert.equal(response.status, 503);

        assert.equal(
            (await response.json()).code,
            'AI_DISABLED'
        );
    });

    await t.test('Unknown API blocked', async () => {
        const response = await request('/api/test-unknown');

        assert.equal(response.status, 503);

        assert.equal(
            (await response.json()).code,
            'AI_DISABLED'
        );
    });
});