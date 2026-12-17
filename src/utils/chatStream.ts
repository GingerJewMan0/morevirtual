/** Read the chat API's SSE protocol without assuming network chunk boundaries. */
export async function readChatResponse(
    response: Response,
    onContent: (content: string) => void = () => {}
): Promise<string> {
    const contentType = (response.headers.get('content-type') || '')
        .split(';')[0].trim().toLowerCase();
    let content = '';

    function append(text: string) {
        content += text;
        onContent(content);
    }

    function parsePayload(raw: string): Record<string, unknown> {
        let payload: unknown;
        try {
            payload = JSON.parse(raw);
        } catch {
            throw new Error('Respuesta JSON invalida');
        }
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            throw new Error('Formato de respuesta invalido');
        }
        const data = payload as Record<string, unknown>;
        if (typeof data.error === 'string' && data.error) {
            throw new Error(data.error);
        }
        return data;
    }

    if (contentType === 'application/json') {
        const data = parsePayload(await response.text());
        const text = data.response ?? data.message ?? data.text;
        if (typeof text !== 'string' || !text.trim()) {
            throw new Error('Respuesta vacia del servidor');
        }
        append(text);
        return content;
    }
    if (contentType !== 'text/event-stream') {
        throw new Error('Formato de respuesta no admitido');
    }

    let pending = '';
    let dataLines: string[] = [];
    let completed = false;

    function consumeLine(line: string) {
        if (line === '') {
            if (!dataLines.length) return;
            const raw = dataLines.join('\n');
            dataLines = [];
            if (raw === '[DONE]') {
                completed = true;
                return;
            }
            const data = parsePayload(raw);
            if (typeof data.text !== 'string') {
                throw new Error('Evento de chat sin texto valido');
            }
            if (data.text) append(data.text);
            return;
        }
        if (line.startsWith(':')) return;
        const colon = line.indexOf(':');
        const field = colon < 0 ? line : line.slice(0, colon);
        if (field !== 'data') return;
        let value = colon < 0 ? '' : line.slice(colon + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        dataLines.push(value);
    }

    function feed(chunk: string, eof = false) {
        pending += chunk;
        while (!completed) {
            const index = pending.search(/[\r\n]/);
            if (index < 0) break;
            // A CR at a chunk boundary might be followed by LF.
            if (!eof && pending[index] === '\r' && index === pending.length - 1) break;
            const width = pending[index] === '\r' && pending[index + 1] === '\n' ? 2 : 1;
            const line = pending.slice(0, index);
            pending = pending.slice(index + width);
            consumeLine(line);
        }
    }

    if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8', { fatal: true });
        let eof = false;
        try {
            while (!completed) {
                const result = await reader.read();
                if (result.done) {
                    eof = true;
                    feed(decoder.decode(), true);
                    break;
                }
                feed(decoder.decode(result.value, { stream: true }));
            }
        } finally {
            try {
                if (!eof) await reader.cancel().catch(() => {});
            } finally {
                reader.releaseLock();
            }
        }
    } else {
        feed(await response.text(), true);
    }

    if (!completed) throw new Error('Respuesta interrumpida antes de finalizar');
    if (!content.trim()) throw new Error('Respuesta vacia del servidor');
    return content;
}
