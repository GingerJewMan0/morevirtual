const test = require('node:test');
const assert = require('node:assert/strict');
const { readChatResponse } = require('../src/utils/chatStream.ts');

const encoder = new TextEncoder();
const event = text => 'data: ' + JSON.stringify({ text }) + '\n\n';
const done = 'data: [DONE]\n\n';

function streamed(text, size = 1) {
    const bytes = encoder.encode(text);
    let offset = 0;
    return new Response(new ReadableStream({
        pull(controller) {
            if (offset >= bytes.length) {
                controller.close();
                return;
            }
            controller.enqueue(bytes.slice(offset, offset + size));
            offset += size;
        }
    }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
}

test('SSE survives every byte boundary and UTF-8', async () => {
    const pieces = ['Shalom ', '\u05e9\u05dc\u05d5\u05dd ', 'M\u00e9xico \ud83d\ude42'];
    const updates = [];
    const result = await readChatResponse(streamed(pieces.map(event).join('') + done), text => updates.push(text));
    assert.equal(result, pieces.join(''));
    assert.deepEqual(updates, [pieces[0], pieces[0] + pieces[1], pieces.join('')]);
});

test('SSE handles several events in one chunk', async () => {
    assert.equal(await readChatResponse(streamed(event('A') + event('B') + done, 1000)), 'AB');
});

test('SSE accepts CRLF and CR line endings across chunks', async () => {
    for (const separator of ['\r\n', '\r']) {
        const wire = (event('A') + done).replace(/\n/g, separator);
        assert.equal(await readChatResponse(streamed(wire)), 'A');
    }
});

test('SSE joins multiple data lines and ignores comments', async () => {
    const wire = ': keepalive\n\nid: 1\ndata: {\ndata: "text":"test"}\n\n' + done;
    assert.equal(await readChatResponse(streamed(wire)), 'test');
});

test('SSE rejects interrupted streams even after partial text', async () => {
    await assert.rejects(readChatResponse(streamed(event('partial') + 'data: {')), /interrumpida/);
});

test('SSE rejects malformed JSON and invalid text types', async () => {
    for (const wire of ['data: {bad}\n\n', 'data: {"text":123}\n\n']) {
        await assert.rejects(readChatResponse(streamed(wire + done)), /invalida|valido/);
    }
});

test('SSE propagates server errors after valid text', async () => {
    const wire = event('partial') + 'data: {"error":"test failure"}\n\n';
    await assert.rejects(readChatResponse(streamed(wire)), /test failure/);
});

test('SSE rejects empty completed responses', async () => {
    await assert.rejects(readChatResponse(streamed(done)), /vacia/);
});

test('Chat supports explicit JSON fallback and rejects JSON errors', async () => {
    for (const key of ['response', 'message', 'text']) {
        assert.equal(await readChatResponse(Response.json({ [key]: 'fallback' })), 'fallback');
    }
    await assert.rejects(readChatResponse(Response.json({ error: 'fallback failed' })), /fallback failed/);
});

test('Chat rejects HTML instead of showing it as a response', async () => {
    const response = new Response('<html>error</html>', { headers: { 'Content-Type': 'text/html' } });
    await assert.rejects(readChatResponse(response), /no admitido/);
});

test('SSE supports a response without a readable body', async () => {
    const response = {
        headers: new Headers({ 'Content-Type': 'text/event-stream' }),
        body: null,
        text: async () => event('fallback') + done
    };
    assert.equal(await readChatResponse(response), 'fallback');
});
