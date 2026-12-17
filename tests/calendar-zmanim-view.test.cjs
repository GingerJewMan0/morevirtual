const test = require('node:test');
const assert = require('node:assert/strict');
let attempts = 0;
globalThis.fetch = async () => {
  attempts++;
  throw new Error('External fetch forbidden');
};
const view = import('../src/utils/calendarZmanimView.ts');
const cities = import('../src/data/citiesZmanim.ts');
const mexico = {name:'Mexico City', latitude:19.4326, longitude:-99.1332, tzid:'America/Mexico_City'};

test('Calendar uses city date instead of UTC', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const instant = new Date('2026-12-18T02:00:00Z');
  const jerusalem = {name:'Jerusalem',latitude:31.7683,longitude:35.2137,tzid:'Asia/Jerusalem'};
  assert.equal(build(instant,mexico).civilDate,'2026-12-17');
  assert.equal(build(instant,jerusalem).civilDate,'2026-12-18');
});

test('Calendar reproduces inspected Mexico reference', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const result = build(new Date('2026-12-18T18:00:00Z'),mexico);
  assert.equal(result.shabbatData.fridayDate,'2026-12-18');
  assert.equal(result.shabbatData.saturdayDate,'2026-12-19');
  assert.equal(result.zmanimDaily.netzHaChama,'07:04');
  assert.equal(result.zmanimDaily.shekia,'18:02');
  assert.equal(result.shabbatData.candleLighting,'17:44');
  assert.equal(result.shabbatData.havdalah,'18:37');
  assert.equal(result.unavailable,false);
});

test('Calendar changes day and week at local midnight', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const a = build(new Date('2026-12-20T05:59:59Z'),mexico);
  const b = build(new Date('2026-12-20T06:00:00Z'),mexico);
  assert.equal(a.civilDate,'2026-12-19');
  assert.equal(b.civilDate,'2026-12-20');
  assert.equal(a.shabbatData.saturdayDate,'2026-12-19');
  assert.equal(b.shabbatData.saturdayDate,'2026-12-26');
});

test('Calendar supports all configured cities without fetch', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const {CITIES_DATABASE} = await cities;
  assert.equal(CITIES_DATABASE.length,19);
  for (const city of CITIES_DATABASE) {
    for (const date of ['2026-03-08','2026-06-21','2026-11-01','2026-12-18']) {
      const result = build(new Date(date+'T12:00:00Z'),city);
      assert.match(result.civilDate,/^\d{4}-\d{2}-\d{2}$/);
      assert.equal(Object.keys(result.zmanimDaily).length,9);
      for (const time of Object.values(result.zmanimDaily)) {
        assert.match(time,/^(?:\d{2}:\d{2}|--:--)$/);
      }
    }
  }
  assert.equal(attempts,0);
});

test('Unavailable solar events remain unavailable', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const result = build(new Date('2026-06-21T12:00:00Z'),
    {name:'Tromso',latitude:69.6492,longitude:18.9553,tzid:'Europe/Oslo'});
  assert.equal(result.zmanimDaily.shekia,'--:--');
  assert.equal(result.zmanimDaily.tzaitHakochavim,'--:--');
  assert.equal(result.unavailable,true);
});

test('Invalid location cannot return previous city times', async () => {
  const {buildCalendarZmanimView: build} = await view;
  const now = new Date('2026-12-18T18:00:00Z');
  assert.equal(build(now,mexico).unavailable,false);
  assert.throws(() => build(now,{...mexico,tzid:'Invalid/Timezone'}));
});
