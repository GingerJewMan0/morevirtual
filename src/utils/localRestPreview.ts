import { CITIES_DATABASE } from '../data/citiesZmanim.ts';
import { evaluateRestPeriod } from './localRestPeriod.ts';
import type { RestEvaluation } from './localRestPeriod.ts';

export const REST_PREVIEW_KEY = 'rabvirtual_rest_preview_v1';
export type LocalRestPreview = RestEvaluation | { status: 'disabled' } |
    { status: 'indeterminate'; reason: 'configuration-required' | 'storage-unavailable' };

export function isLocalRestPreviewHost(host: string, native: boolean): boolean {
    return !native && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host.toLowerCase());
}

export function evaluateLocalRestPreview(instant: Date, cityId: string | null, raw: string | null): LocalRestPreview {
    if (raw === null) return { status: 'disabled' };
    const unknown = { status: 'indeterminate', reason: 'configuration-required' } as const;
    const city = CITIES_DATABASE.find(c => c.id === cityId);
    if (!city) return unknown;
    try {
        const profile = JSON.parse(raw);
        if (!profile || typeof profile !== 'object' || Array.isArray(profile) ||
            profile.cityId !== cityId || typeof profile.israel !== 'boolean' ||
            typeof profile.candleLightingMinutes !== 'number' ||
            typeof profile.nightfallDegrees !== 'number') return unknown;
        return evaluateRestPeriod(instant, city, profile.israel, {
            candleLightingMinutes: profile.candleLightingMinutes,
            nightfallDegrees: profile.nightfallDegrees,
        });
    } catch { return unknown; }
}
