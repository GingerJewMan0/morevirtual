import { Capacitor } from '@capacitor/core';

const PRODUCTION_API = 'https://rabvirtual.onrender.com';

export type ApiEndpoint =
    | '/api/chat'
    | '/api/tts'
    | '/api/transcribe'
    | '/api/translate-content'
    | '/api/translate-parasha'
    | '/api/auth/status'
    | '/api/auth/login'
    | '/api/auth/register'
    | '/api/auth/me'
    | '/api/auth/logout';

interface ApiEnvironment {
    native: boolean;
    production: boolean;
    mode: string;
}

export function resolveApiUrl(
    endpoint: ApiEndpoint,
    environment: ApiEnvironment
): string {
    if (!environment.native) {
        return endpoint;
    }

    if (
        environment.production &&
        environment.mode === 'native-production'
    ) {
        return PRODUCTION_API + endpoint;
    }

    throw new Error(
        'API remota deshabilitada en compilaciones nativas de prueba'
    );
}

export function getApiUrl(endpoint: ApiEndpoint): string {
    return resolveApiUrl(endpoint, {
        native: Capacitor.isNativePlatform(),
        production: import.meta.env.PROD,
        mode: import.meta.env.MODE
    });
}
