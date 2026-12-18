const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

test('Local AI mocks', { timeout: 30000 }, async (t) => {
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
                RABVIRTUAL_LOCAL_MOCKS: 'true',
                RABVIRTUAL_ENABLE_LIVE_AI: 'true',
                RABVIRTUAL_ENABLE_AUTH: 'false',
                RABVIRTUAL_DB_PASSWORD: '',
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
        console.log('[OK] Mock server closed');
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
                /listening on http:\/\/127\.0\.0\.1:(\d+)\s/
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

    const base = 'http://127.0.0.1:' + port;
    const label = '[SIMULACION LOCAL]';

    function request(path, options = {}) {
        return fetch(base + path, {
            ...options,
            redirect: 'error',
            signal: AbortSignal.timeout(5000)
        });
    }

    function post(path, body) {
        return request(path, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
    }

    await t.test('Mock mode and real AI disabled', async () => {
        const response = await request('/api/health');

        assert.equal(response.status, 200);

        assert.deepEqual(await response.json(), {
            status: 'ok',
            ai: 'disabled',
            mode: 'mock'
        });
    });

    await t.test('Chat SSE response', async () => {
        const response = await post('/api/chat', {
            messages: [
                { role: 'user', content: 'Test' }
            ],
            language: 'es'
        });

        assert.equal(response.status, 200);

        assert.match(
            response.headers.get('content-type'),
            /text\/event-stream/
        );

        assert.equal(
            response.headers.get('x-rabvirtual-mode'),
            'mock'
        );

        const text = await response.text();

        const lines = text.split('\n')
            .filter(line => line.startsWith('data: '));

        assert.equal(lines.length, 2);

        const data = JSON.parse(lines[0].slice(6));

        assert.ok(data.text.startsWith(label));
        assert.equal(lines[1], 'data: [DONE]');
    });

    await t.test('Chat in five languages', async () => {
        const results = new Set();

        for (const language of ['es', 'he', 'en', 'fr', 'pt']) {
            const response = await post('/api/chat', {
                messages: [
                    { role: 'user', content: 'Test' }
                ],
                language
            });

            assert.equal(response.status, 200);

            const line = (await response.text()).split('\n')[0];

            const data = JSON.parse(line.slice(6));

            assert.ok(data.text.startsWith(label));

            results.add(data.text);
        }

        assert.equal(results.size, 5);
    });

    await t.test('Invalid chat rejected', async () => {
        const response = await post('/api/chat', {
            messages: []
        });

        assert.equal(response.status, 400);
        assert.equal((await response.json()).simulated, true);
    });

    await t.test('Simulated translation', async () => {
        const response = await post('/api/translate-content', {
            textToTranslate: 'Test',
            targetLanguage: 'en'
        });

        assert.equal(response.status, 200);

        const data = await response.json();

        assert.ok(data.translatedText.startsWith(label));
        assert.equal(data.simulated, true);
    });

    await t.test('Simulated transcription', async () => {
        const response = await post('/api/transcribe', {
            audioBase64: 'VEVTVA==',
            mimeType: 'audio/webm'
        });

        assert.equal(response.status, 200);

        const data = await response.json();

        assert.ok(data.text.startsWith(label));
        assert.equal(data.simulated, true);
    });

    await t.test('Simulated MP3 audio', async () => {
        const response = await post('/api/tts', {
            text: 'Local audio test'
        });

        assert.equal(response.status, 200);

        assert.equal(
            response.headers.get('x-rabvirtual-mode'),
            'mock'
        );

        assert.equal(
            response.headers.get('cache-control'),
            'no-store'
        );

        const data = await response.json();

        assert.equal(data.simulated, true);
        assert.equal(typeof data.audioBase64, 'string');

        const audio = Buffer.from(data.audioBase64, 'base64');

        assert.equal(audio.length, 12451);

        const hash = require('node:crypto')
            .createHash('sha256')
            .update(audio)
            .digest('hex');

        assert.equal(
            hash,
            'da21816fc0499a7ee9c4c891b58a435f913c4068dee41e159755ea428383d309'
        );
    });

    await t.test('Mock audio is deterministic', async () => {
        const first = await post('/api/tts', {
            text: 'First test'
        });

        const second = await post('/api/tts', {
            text: 'Second test'
        });

        assert.equal(first.status, 200);
        assert.equal(second.status, 200);

        const firstData = await first.json();
        const secondData = await second.json();

        assert.equal(firstData.simulated, true);
        assert.equal(secondData.simulated, true);

        assert.equal(
            firstData.audioBase64,
            secondData.audioBase64
        );
    });

    await t.test('Invalid TTS requests rejected', async () => {
        for (const body of [
            {},
            { text: '' },
            { text: '   ' },
            { text: 123 },
            { text: null }
        ]) {
            const response = await post('/api/tts', body);

            assert.equal(response.status, 400);

            const data = await response.json();

            assert.equal(data.simulated, true);
            assert.equal(data.audioBase64, undefined);
        }
    });

    await t.test('Unimplemented services remain blocked', async () => {
        for (const endpoint of [
            '/api/translate-parasha',
            '/api/test-unknown'
        ]) {
            const response = await post(endpoint, { test: true });

            assert.equal(response.status, 503);
            assert.equal(
                (await response.json()).code,
                'AI_DISABLED'
            );
        }
    });

    await t.test('Malformed JSON rejected', async () => {
        const response = await request('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: '{"invalid":'
        });

        assert.equal(response.status, 400);
        assert.equal((await response.json()).simulated, true);
    });
});