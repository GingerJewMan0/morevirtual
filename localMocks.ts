import express from 'express';
import type { ErrorRequestHandler } from 'express';

const label = '[SIMULACION LOCAL]';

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
