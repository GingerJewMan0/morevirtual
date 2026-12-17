import { CITIES_DATABASE } from '../data/citiesZmanim.ts';
import type { CityLocation } from '../data/citiesZmanim.ts';

export const CITY_PREFERENCE_EVENT =
    'rabvirtual:city-preference-changed';

export function readSavedCalendarCity(
    read: () => string | null
): CityLocation | null {
    try {
        const id = read();

        if (typeof id !== 'string' || !id) {
            return null;
        }

        return CITIES_DATABASE.find(city => city.id === id) ?? null;
    } catch {
        return null;
    }
}
