import express from 'express';
import type { ErrorRequestHandler } from 'express';

const label = '[SIMULACION LOCAL]';

// Generated test tone. Not speech or religious content.
const localTestAudioBase64 =
    [
        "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",
        "TUUzLjEwMKqqqqqqqqqqqqoL47JbaJKpNtUAykQU/BILmJhCb8xps4QCQbYqteKS+NsDGD7zgnPi",
        "dTNNyO73//NCxOwWuFngAOfyRCFrGKR/2f/1Huhee/8t/HdeygtZFRpCioDAoBjB8RDA8hTNwGzR",
        "szDTw4zhbLTGruj/UYj3LXzJ6BjcESDuFjJ8z9AxQwIlpoBYkBRuLJJrMxQkgOE8AEBqgQhG//NA",
        "xO0UAFXkVN/6QEZVMnkpie4dLrtLvZW1xc9COBUQyE8Vk6F03/GqTEFNRTMuMTAwqqqqqqqqqqqq",
        "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/80LE5RB4ThBeDjgG",
        "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
        "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/80DE/xkY2aQI7piJqqqqqqqqqqqq",
        "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
        "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg=="
    ].join('');

const messages: Record<string, string> = {
    es: 'Respuesta ficticia. No constituye una consulta religiosa.',
    en: 'Test response. This is not religious guidance.',
    he: '\u05ea\u05e9\u05d5\u05d1\u05ea \u05d1\u05d3\u05d9\u05e7\u05d4 \u05d1\u05dc\u05d1\u05d3.',
    fr: 'Reponse de test. Ceci ne constitue pas un conseil religieux.',
    pt: 'Resposta de teste. Nao constitui orientacao religiosa.'
};

function demoText(language: unknown): string {
    const code = typeof language === 'string'
        ? language.toLowerCase().split('-')[0]
        : 'es';

    const message = Object.prototype.hasOwnProperty.call(messages, code)
        ? messages[code]
        : messages.es;

    return label + ' ' + message;
}

function nonEmpty(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

export function createLocalMockRouter() {
    const router = express.Router();
    const json = express.json({ limit: '10mb' });

    router.use((_req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        next();
    });

    router.post('/chat', json, (req, res) => {
        if (
            !Array.isArray(req.body?.messages) ||
            req.body.messages.length === 0
        ) {
            res.status(400).json({
                error: 'Mensajes requeridos',
                simulated: true
            });
            return;
        }

        const text = demoText(req.body.language);

        res.setHeader(
            'Content-Type',
            'text/event-stream; charset=utf-8'
        );

        res.setHeader('X-RabVirtual-Mode', 'mock');

        res.end(
            'data: ' + JSON.stringify({ text }) +
            '\n\ndata: [DONE]\n\n'
        );
    });

    router.post('/translate-content', json, (req, res) => {
        if (
            !nonEmpty(req.body?.textToTranslate) ||
            !nonEmpty(req.body?.targetLanguage)
        ) {
            res.status(400).json({
                error: 'Texto e idioma requeridos',
                simulated: true
            });
            return;
        }

        res.json({
            translatedText: demoText(req.body.targetLanguage),
            simulated: true
        });
    });

    router.post('/transcribe', json, (req, res) => {
        if (
            !nonEmpty(req.body?.audioBase64) ||
            !nonEmpty(req.body?.mimeType)
        ) {
            res.status(400).json({
                error: 'Audio requerido',
                simulated: true
            });
            return;
        }

        res.json({
            text: label + ' Audio de prueba. No es una transcripcion real.',
            simulated: true
        });
    });

    router.post('/tts', json, (req, res) => {
        if (!nonEmpty(req.body?.text)) {
            res.status(400).json({
                error: 'Texto requerido',
                simulated: true
            });
            return;
        }

        res.setHeader('X-RabVirtual-Mode', 'mock');

        res.json({
            audioBase64: localTestAudioBase64,
            simulated: true
        });
    });

    const invalidJson: ErrorRequestHandler = (err, _req, res, next) => {
        if (err.status === 400 || err.status === 413) {
            res.status(err.status).json({
                error: 'Solicitud JSON invalida',
                simulated: true
            });
            return;
        }

        next(err);
    };

    router.use(invalidJson);

    return router;
}
