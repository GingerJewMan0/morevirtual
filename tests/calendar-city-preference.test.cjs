const test = require('node:test');
const assert = require('node:assert/strict');

const preferences = import('../src/utils/calendarCityPreference.ts');
const cities = import('../src/data/citiesZmanim.ts');

test('Saved city resolves to the exact configured location', async () => {
    const { readSavedCalendarCity } = await preferences;
    const { CITIES_DATABASE } = await cities;

    for (const city of CITIES_DATABASE) {
        assert.deepEqual(
            readSavedCalendarCity(() => city.id),
            city
        );
    }
});

test('Missing or invalid city does not invent a saved location', async () => {
    const { readSavedCalendarCity } = await preferences;

    for (const id of [null, '', 'unknown', 'invalid', 'MEXICO_CITY']) {
        assert.equal(
            readSavedCalendarCity(() => id),
            null
        );
    }
});

test('Unavailable storage permits normal fallback', async () => {
    const { readSavedCalendarCity } = await preferences;

    assert.equal(
        readSavedCalendarCity(() => {
            throw new Error('Storage unavailable');
        }),
        null
    );
});
