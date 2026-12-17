const test = require('node:test');
const assert = require('node:assert/strict');

let fetchAttempts = 0;

globalThis.fetch = async () => {
    fetchAttempts++;
    throw new Error('External requests forbidden');
};

const modulePromise = import('../src/utils/localZmanim.ts');

const mexico = {
    name: 'Mexico City',
    latitude: 19.4326,
    longitude: -99.1332,
    tzid: 'America/Mexico_City'
};

const jerusalem = {
    name: 'Jerusalem',
    latitude: 31.778,
    longitude: 35.235,
    tzid: 'Asia/Jerusalem'
};

const policy = {
    candleLightingMinutes: 18,
    nightfallDegrees: 8.5
};

test('City date differs from UTC when appropriate', async () => {
    const { getCityCivilDate } = await modulePromise;

    const instant = new Date('2026-12-18T02:00:00Z');

    assert.equal(
        getCityCivilDate(instant, mexico.tzid),
        '2026-12-17'
    );

    assert.equal(
        getCityCivilDate(instant, jerusalem.tzid),
        '2026-12-18'
    );
});

test('Daily zmanim follow chronological order', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    const result = calculateDailyZmanim(
        '2026-12-18',
        mexico,
        policy
    );

    const times = [
        result.alotHaShajar,
        result.netzHaChama,
        result.sofZmanShemaGra,
        result.sofZmanTefilah,
        result.chatzot,
        result.minchaGedolah,
        result.minchaKetanah,
        result.plagHaMincha,
        result.shekia,
        result.tzaitHakochavim
    ];

    assert.ok(times.every(value => value instanceof Date));

    for (let i = 1; i < times.length; i++) {
        assert.ok(times[i] > times[i - 1]);
    }
});

test('Zmanim use the selected geographic location', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    const a = calculateDailyZmanim('2026-12-18', mexico, policy);
    const b = calculateDailyZmanim('2026-12-18', jerusalem, policy);

    assert.notEqual(
        a.shekia.getTime(),
        b.shekia.getTime()
    );
});

test('Friday candles and Saturday Havdalah use separate dates', async () => {
    const { calculateWeeklyShabbat } = await modulePromise;

    const result = calculateWeeklyShabbat(
        '2026-12-17',
        mexico,
        policy
    );

    assert.equal(result.fridayDate, '2026-12-18');
    assert.equal(result.saturdayDate, '2026-12-19');

    assert.ok(
        result.havdalah.getTime() -
        result.candleLighting.getTime() >
        24 * 60 * 60000
    );
});

test('Candle lighting offset is configurable', async () => {
    const { calculateWeeklyShabbat } = await modulePromise;

    const a = calculateWeeklyShabbat(
        '2026-12-18',
        jerusalem,
        policy
    );

    const b = calculateWeeklyShabbat(
        '2026-12-18',
        jerusalem,
        { ...policy, candleLightingMinutes: 40 }
    );

    assert.equal(
        a.candleLighting.getTime() -
        b.candleLighting.getTime(),
        22 * 60000
    );
});

test('Fixed 72-minute Rabenu Tam calculation uses Saturday sunset', async () => {
    const {
        calculateDailyZmanim,
        calculateWeeklyShabbat
    } = await modulePromise;

    const daily = calculateDailyZmanim(
        '2026-12-19',
        mexico,
        policy
    );

    const weekly = calculateWeeklyShabbat(
        '2026-12-18',
        mexico,
        policy
    );

    assert.equal(
        weekly.havdalahRabenuTam72.getTime() -
        daily.shekia.getTime(),
        72 * 60000
    );
});

test('Nightfall angle is configurable', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    const a = calculateDailyZmanim(
        '2026-12-18',
        mexico,
        policy
    );

    const b = calculateDailyZmanim(
        '2026-12-18',
        mexico,
        { ...policy, nightfallDegrees: 16.1 }
    );

    assert.ok(b.tzaitHakochavim > a.tzaitHakochavim);
});

test('Invalid civil dates are rejected', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    for (const date of [
        '2026-02-30',
        '2026-13-01',
        'invalid'
    ]) {
        assert.throws(() =>
            calculateDailyZmanim(date, mexico, policy)
        );
    }
});

test('Invalid coordinates and timezone are rejected', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    for (const location of [
        { ...mexico, latitude: 91 },
        { ...mexico, longitude: -181 },
        { ...mexico, latitude: NaN },
        { ...mexico, tzid: 'Invalid/Timezone' }
    ]) {
        assert.throws(() =>
            calculateDailyZmanim(
                '2026-12-18',
                location,
                policy
            )
        );
    }
});

test('Invalid religious calculation policy is rejected', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    for (const invalid of [
        { ...policy, candleLightingMinutes: -1 },
        { ...policy, nightfallDegrees: 0 },
        { ...policy, nightfallDegrees: NaN }
    ]) {
        assert.throws(() =>
            calculateDailyZmanim(
                '2026-12-18',
                mexico,
                invalid
            )
        );
    }
});

test('Polar conditions do not invent sunset or nightfall', async () => {
    const { calculateDailyZmanim } = await modulePromise;

    const result = calculateDailyZmanim(
        '2026-06-21',
        {
            name: 'Tromso',
            latitude: 69.6492,
            longitude: 18.9553,
            tzid: 'Europe/Oslo'
        },
        policy
    );

    assert.equal(result.shekia, null);
    assert.equal(result.tzaitHakochavim, null);
});

test('Time formatting respects city timezone', async () => {
    const { formatLocalZman } = await modulePromise;

    const instant = new Date('2026-12-18T18:00:00Z');

    assert.equal(
        formatLocalZman(instant, mexico.tzid),
        '12:00'
    );

    assert.equal(
        formatLocalZman(instant, jerusalem.tzid),
        '20:00'
    );

    assert.equal(
        formatLocalZman(null, mexico.tzid),
        '--:--'
    );
});

test('Astronomical calculations do not use fetch', async () => {
    const { calculateWeeklyShabbat } = await modulePromise;

    for (let month = 1; month <= 12; month++) {
        calculateWeeklyShabbat(
            '2026-' + String(month).padStart(2, '0') + '-15',
            mexico,
            policy
        );
    }

    assert.equal(fetchAttempts, 0);
});