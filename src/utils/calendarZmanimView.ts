import {
  calculateDailyZmanim,
  calculateWeeklyShabbat,
  formatLocalZman,
  getCityCivilDate,
} from './localZmanim.ts';
import type { ZmanimLocation } from './localZmanim.ts';

// Provisional display policy only. Do not use this to enforce rest periods.
export const CALENDAR_DISPLAY_POLICY = Object.freeze({
  candleLightingMinutes: 18,
  nightfallDegrees: 8.5,
});

export function buildCalendarZmanimView(instant: Date, city: ZmanimLocation) {
  const civilDate = getCityCivilDate(instant, city.tzid);
  const daily = calculateDailyZmanim(civilDate, city, CALENDAR_DISPLAY_POLICY);
  const weekly = calculateWeeklyShabbat(civilDate, city, CALENDAR_DISPLAY_POLICY);
  const format = (value: Date | null) => formatLocalZman(value, city.tzid);
  const zmanimDaily = {
    alotHaShajar: format(daily.alotHaShajar),
    netzHaChama: format(daily.netzHaChama),
    sofZmanShemaGra: format(daily.sofZmanShemaGra),
    sofZmanTefilah: format(daily.sofZmanTefilah),
    chatzot: format(daily.chatzot),
    minchaGedolah: format(daily.minchaGedolah),
    plagHaMincha: format(daily.plagHaMincha),
    shekia: format(daily.shekia),
    tzaitHakochavim: format(daily.tzaitHakochavim),
  };
  const shabbatData = {
    fridayDate: weekly.fridayDate,
    saturdayDate: weekly.saturdayDate,
    candleLighting: format(weekly.candleLighting),
    havdalah: format(weekly.havdalah),
    havdalahRabenuTam: format(weekly.havdalahRabenuTam72),
  };
  return {
    civilDate, zmanimDaily, shabbatData,
    unavailable: [...Object.values(zmanimDaily),
      shabbatData.candleLighting, shabbatData.havdalah,
      shabbatData.havdalahRabenuTam].includes('--:--'),
  };
}
