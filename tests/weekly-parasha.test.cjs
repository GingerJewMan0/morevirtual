const test = require('node:test');
const assert = require('node:assert/strict');

let fetchAttempts = 0;

globalThis.fetch = async () => {
    fetchAttempts++;
    throw new Error('External requests are forbidden');
};

const modulePromise = import('../src/data/parashot.ts');

const date = (year, month, day) =>
    new Date(year, month - 1, day, 12);

test('Local catalog contains 54 unique parashot', async () => {
    const { PARASHOT_DATA } = await modulePromise;

    assert.equal(PARASHOT_DATA.length, 54);
    assert.equal(
        new Set(PARASHOT_DATA.map(p => p.id)).size,
        54
    );
});

test('Single reading with hyphenated name', async () => {
    const { fetchWeeklyParasha, matchHebcalParashot } =
        await modulePromise;

    const result = await fetchWeeklyParasha(
        date(2024, 11, 9)
    );

    assert.ok(result);
    assert.equal(result.date, '2024-11-09');
    assert.equal(result.title, 'Parashat Lech-Lecha');
    assert.equal(result.ids.length, 1);

    assert.deepEqual(
        result.ids,
        matchHebcalParashot('Lech-Lecha')
    );
});

test('Combined weekly reading', async () => {
    const { fetchWeeklyParasha, matchHebcalParashot } =
        await modulePromise;

    const result = await fetchWeeklyParasha(
        date(2023, 7, 15)
    );

    assert.ok(result);
    assert.equal(result.title, 'Parashat Matot-Masei');
    assert.equal(result.ids.length, 2);
    assert.notEqual(result.ids[0], result.ids[1]);

    assert.deepEqual(
        result.ids,
        matchHebcalParashot('Matot-Masei')
    );
});

test('Next Saturday is selected from a weekday', async () => {
    const { fetchWeeklyParasha } = await modulePromise;

    const result = await fetchWeeklyParasha(
        date(2024, 11, 4)
    );

    assert.ok(result);
    assert.equal(result.date, '2024-11-09');
    assert.equal(result.title, 'Parashat Lech-Lecha');
});

test('Festival reading is not replaced with a fictitious parasha', async () => {
    const { fetchWeeklyParasha } = await modulePromise;

    const result = await fetchWeeklyParasha(
        date(2022, 4, 23),
        false
    );

    assert.equal(result, null);
});

test('Israel and Diaspora schedules differ correctly', async () => {
    const { fetchWeeklyParasha } = await modulePromise;

    const day = date(2022, 4, 23);

    const israel = await fetchWeeklyParasha(day, true);
    const diaspora = await fetchWeeklyParasha(day, false);

    assert.ok(israel);
    assert.equal(israel.title, 'Parashat Achrei Mot');
    assert.equal(diaspora, null);
});

test('Invalid dates do not produce invented readings', async () => {
    const { fetchWeeklyParasha } = await modulePromise;

    assert.equal(
        await fetchWeeklyParasha(new Date(NaN)),
        null
    );
});

test('Calendar does not use fetch', async () => {
    const { fetchWeeklyParasha } = await modulePromise;

    for (let month = 1; month <= 12; month++) {
        await fetchWeeklyParasha(date(2026, month, 15));
    }

    assert.equal(fetchAttempts, 0);
});