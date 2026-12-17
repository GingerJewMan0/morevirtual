const test = require('node:test');
const assert = require('node:assert/strict');

let requests = 0;
globalThis.fetch = async () => {
    requests++;
    throw new Error('External fetch forbidden');
};
const engine = import('../src/utils/localRestPeriod.ts');
const zmanim = import('../src/utils/localZmanim.ts');
const mexico = {
    name: 'Mexico City', latitude: 19.4326, longitude: -99.1332,
    tzid: 'America/Mexico_City'
};
const israelCity = {
    name: 'Jerusalem', latitude: 31.7683, longitude: 35.2137,
    tzid: 'Asia/Jerusalem'
};
const policy = { candleLightingMinutes: 18, nightfallDegrees: 8.5 };

async function evaluate(iso, city = mexico, israel = false, settings = policy) {
    return (await engine).evaluateRestPeriod(new Date(iso), city, israel, settings);
}
function checkPeriod(result, first, last) {
    assert.equal(result.status, 'restricted');
    assert.ok(result.period);
    assert.equal(result.period.firstRestDate, first);
    assert.equal(result.period.lastRestDate, last);
    assert.ok(result.period.end > result.period.start);
}

test('Ordinary weekday is available', async () => {
    assert.equal((await evaluate('2026-12-17T18:00:00Z')).status, 'available');
});

test('Shabbat begins at the supplied candle policy and ends at nightfall', async () => {
    const { calculateWeeklyShabbat } = await zmanim;
    const { evaluateRestPeriod } = await engine;
    const weekly = calculateWeeklyShabbat('2026-12-18', mexico, policy);
    const start = weekly.candleLighting.getTime();
    const end = weekly.havdalah.getTime();
    const at = ms => evaluateRestPeriod(new Date(ms), mexico, false, policy);
    assert.equal(at(start - 1).status, 'available');
    checkPeriod(at(start), '2026-12-19', '2026-12-19');
    assert.equal(at(start).period.start.getTime(), start);
    assert.equal(at(end - 1).status, 'restricted');
    assert.equal(at(end - 1).period.end.getTime(), end);
    assert.equal(at(end).status, 'available');
});

test('Pesach and adjacent Shabbat form one continuous Diaspora period', async () => {
    for (const iso of ['2026-04-02T18:00:00Z', '2026-04-03T18:00:00Z',
        '2026-04-04T04:00:00Z', '2026-04-04T18:00:00Z']) {
        const result = await evaluate(iso);
        checkPeriod(result, '2026-04-02', '2026-04-04');
        assert.equal(result.period.eveDate, '2026-04-01');
    }
});

test('Israel and Diaspora distinguish second day of Pesach', async () => {
    const iso = '2026-04-03T10:00:00Z';
    assert.equal((await evaluate(iso, israelCity, true)).status, 'available');
    checkPeriod(await evaluate(iso, israelCity, false), '2026-04-02', '2026-04-04');
});

test('Two final days of Pesach are consecutive in Diaspora', async () => {
    checkPeriod(await evaluate('2026-04-09T18:00:00Z'), '2026-04-08', '2026-04-09');
});

test('Rosh Hashana remains continuous in both calendars', async () => {
    for (const israel of [true, false]) {
        checkPeriod(await evaluate('2026-09-13T10:00:00Z', israelCity, israel),
            '2026-09-12', '2026-09-13');
    }
});

test('Yom Kippur is a rest day', async () => {
    checkPeriod(await evaluate('2026-09-21T18:00:00Z'), '2026-09-21', '2026-09-21');
});

test('Ordinary Chol HaMoed does not trigger rest', async () => {
    assert.equal((await evaluate('2026-04-06T18:00:00Z')).status, 'available');
    assert.equal((await evaluate('2026-09-29T18:00:00Z')).status, 'available');
});

test('Shabbat within Chol HaMoed remains restricted in Israel', async () => {
    checkPeriod(await evaluate('2026-04-04T10:00:00Z', israelCity, true),
        '2026-04-04', '2026-04-04');
});

test('Shemini Atzeret and Simchat Torah differ by calendar', async () => {
    const iso = '2026-10-04T10:00:00Z';
    checkPeriod(await evaluate(iso, israelCity, false), '2026-10-03', '2026-10-04');
    assert.equal((await evaluate(iso, israelCity, true)).status, 'available');
});

test('Unavailable solar times are indeterminate, not available', async () => {
    const tromso = { name: 'Tromso', latitude: 69.6492, longitude: 18.9553,
        tzid: 'Europe/Oslo' };
    const result = await evaluate('2026-06-20T12:00:00Z', tromso);
    assert.deepEqual(result, { status: 'indeterminate', reason: 'unavailable-times' });
});

test('Invalid inputs are indeterminate even on an ordinary weekday', async () => {
    const { evaluateRestPeriod } = await engine;
    const now = new Date('2026-12-17T18:00:00Z');
    for (const result of [
        evaluateRestPeriod(new Date(NaN), mexico, false, policy),
        evaluateRestPeriod(now, {...mexico, latitude: 91}, false, policy),
        evaluateRestPeriod(now, {...mexico, tzid: 'Invalid/Timezone'}, false, policy),
        evaluateRestPeriod(now, mexico, false, {...policy, nightfallDegrees: 0}),
        evaluateRestPeriod(now, mexico, undefined, policy)
    ]) {
        assert.equal(result.status, 'indeterminate');
    }
});

test('Rest calculations make no fetch requests', async () => {
    for (let month = 1; month <= 12; month++) {
        const result = await evaluate(
            '2026-' + String(month).padStart(2, '0') + '-15T18:00:00Z'
        );
        assert.notEqual(result.status, 'indeterminate');
    }
    assert.equal(requests, 0);
});
