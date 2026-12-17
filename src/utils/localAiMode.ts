export type LocalAiMode = 'mock' | 'disabled' | 'unverified';

export function classifyLocalAiMode(value: unknown): LocalAiMode {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return 'unverified';
    const health = value as Record<string, unknown>;
    if (health.status !== 'ok' || health.ai !== 'disabled') return 'unverified';
    if (health.mode === 'mock') return 'mock';
    return health.mode === undefined ? 'disabled' : 'unverified';
}

export async function readLocalAiMode(signal: AbortSignal, request: typeof fetch = fetch): Promise<LocalAiMode> {
    try {
        const response = await request('/api/health', { signal, cache: 'no-store', redirect: 'error' });
        if (!response.ok || !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') || '')) return 'unverified';
        const mode = classifyLocalAiMode(await response.json());
        return signal.aborted ? 'unverified' : mode;
    } catch { return 'unverified'; }
}

const messages = {
    "es": {
        "mock": "IA simulada: respuestas ficticias y audio de prueba. No constituyen orientaci\u00f3n religiosa.",
        "disabled": "IA externa deshabilitada. Simulaci\u00f3n inactiva.",
        "unverified": "Estado de IA no verificado. No utilices el chat ni el audio hasta confirmarlo."
    },
    "en": {
        "mock": "Simulated AI: fictional responses and test audio. Not religious guidance.",
        "disabled": "External AI disabled. Simulation inactive.",
        "unverified": "AI status unverified. Do not use chat or audio until confirmed."
    },
    "he": {
        "mock": "\u05d1\u05d9\u05e0\u05d4 \u05de\u05dc\u05d0\u05db\u05d5\u05ea\u05d9\u05ea \u05de\u05d3\u05d5\u05de\u05d4: \u05ea\u05e9\u05d5\u05d1\u05d5\u05ea \u05d1\u05d3\u05d5\u05d9\u05d5\u05ea \u05d5\u05e9\u05de\u05e2 \u05dc\u05d1\u05d3\u05d9\u05e7\u05d4 \u05d1\u05dc\u05d1\u05d3. \u05d0\u05d9\u05df \u05d1\u05db\u05da \u05d4\u05d3\u05e8\u05db\u05d4 \u05d3\u05ea\u05d9\u05ea.",
        "disabled": "\u05d1\u05d9\u05e0\u05d4 \u05de\u05dc\u05d0\u05db\u05d5\u05ea\u05d9\u05ea \u05d7\u05d9\u05e6\u05d5\u05e0\u05d9\u05ea \u05de\u05d5\u05e9\u05d1\u05ea\u05ea. \u05d4\u05d4\u05d3\u05de\u05d9\u05d4 \u05d0\u05d9\u05e0\u05d4 \u05e4\u05e2\u05d9\u05dc\u05d4.",
        "unverified": "\u05de\u05e6\u05d1 \u05d4\u05d1\u05d9\u05e0\u05d4 \u05d4\u05de\u05dc\u05d0\u05db\u05d5\u05ea\u05d9\u05ea \u05dc\u05d0 \u05d0\u05d5\u05de\u05ea. \u05d0\u05d9\u05df \u05dc\u05d4\u05e9\u05ea\u05de\u05e9 \u05d1\u05e6\u05f3\u05d0\u05d8 \u05d0\u05d5 \u05d1\u05e9\u05de\u05e2 \u05e2\u05d3 \u05dc\u05d0\u05d9\u05de\u05d5\u05ea."
    },
    "fr": {
        "mock": "IA simul\u00e9e : r\u00e9ponses fictives et audio de test. Pas de conseil religieux.",
        "disabled": "IA externe d\u00e9sactiv\u00e9e. Simulation inactive.",
        "unverified": "\u00c9tat de l\u2019IA non v\u00e9rifi\u00e9. N\u2019utilisez ni le chat ni l\u2019audio avant confirmation."
    },
    "pt": {
        "mock": "IA simulada: respostas fict\u00edcias e \u00e1udio de teste. N\u00e3o constituem orienta\u00e7\u00e3o religiosa.",
        "disabled": "IA externa desativada. Simula\u00e7\u00e3o inativa.",
        "unverified": "Estado da IA n\u00e3o verificado. N\u00e3o use o chat nem o \u00e1udio at\u00e9 a confirma\u00e7\u00e3o."
    }
} as const;

export function localAiModeMessage(mode: LocalAiMode, language: string) {
    const base = (language || 'es').toLowerCase().split(/[-_]/)[0];
    const lang = Object.prototype.hasOwnProperty.call(messages, base) ? base as keyof typeof messages : 'es';
    return messages[lang][mode];
}
