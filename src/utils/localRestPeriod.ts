import { HDate, HebrewCalendar, flags } from '@hebcal/core';
import { calculateDailyZmanim, getCityCivilDate } from './localZmanim.ts';
import type { ZmanimLocation, ZmanimPolicy } from './localZmanim.ts';

export interface RestPeriod {
    eveDate: string;
    firstRestDate: string;
    lastRestDate: string;
    start: Date;
    end: Date;
}

export type RestEvaluation =
    | { status: 'available' | 'restricted'; period: RestPeriod | null }
    | { status: 'indeterminate'; reason: 'invalid-input' | 'unavailable-times' | 'calculation-error' };

function civilString(day: HDate): string {
    const d = day.greg();
    return [
        String(d.getFullYear()).padStart(4, '0'),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-');
}

// Explicit policy and Israel/Diaspora selection; no implied default.
// This is an independent candidate engine, not an active application lock.
export function evaluateRestPeriod(
    instant: Date,
    location: ZmanimLocation,
    israel: boolean,
    policy: ZmanimPolicy
): RestEvaluation {
    if (
        !(instant instanceof Date) ||
        !Number.isFinite(instant.getTime()) ||
        !location ||
        !Number.isFinite(location.latitude) ||
        Math.abs(location.latitude) > 90 ||
        !Number.isFinite(location.longitude) ||
        Math.abs(location.longitude) > 180 ||
        typeof location.tzid !== 'string' ||
        !location.tzid.trim() ||
        typeof israel !== 'boolean' ||
        !policy ||
        !Number.isFinite(policy.candleLightingMinutes) ||
        policy.candleLightingMinutes < 0 ||
        policy.candleLightingMinutes > 120 ||
        !Number.isFinite(policy.nightfallDegrees) ||
        policy.nightfallDegrees <= 0 ||
        policy.nightfallDegrees > 30
    ) {
        return { status: 'indeterminate', reason: 'invalid-input' };
    }

    let today: HDate;
    try {
        const [y, m, d] = getCityCivilDate(instant, location.tzid).split('-').map(Number);
        if (!Number.isInteger(y) || y < 1000 || y > 9999) {
            return { status: 'indeterminate', reason: 'invalid-input' };
        }
        const civil = new Date(y, m - 1, d, 12);
        if (civil.getFullYear() !== y || civil.getMonth() !== m - 1 ||
            civil.getDate() !== d) {
            return { status: 'indeterminate', reason: 'invalid-input' };
        }
        today = new HDate(civil);
    } catch {
        return { status: 'indeterminate', reason: 'invalid-input' };
    }

    try {
        const days: HDate[] = [];
        let day = today;
        for (let i = 0; i < 7; i++) day = day.prev();
        for (let i = 0; i < 15; i++) {
            days.push(day);
            day = day.next();
        }

        const events = HebrewCalendar.calendar({
            start: days[0],
            end: days[days.length - 1],
            il: israel,
            sedrot: false,
            noHolidays: false
        });

        const holidays = new Set(
            events.filter(event => (event.getFlags() & flags.CHAG) !== 0)
                .map(event => event.getDate().abs())
        );
        const restricted = days.map(d => d.getDay() === 6 || holidays.has(d.abs()));
        const todayAbs = today.abs();

        // Merge consecutive rest dates before computing astronomical boundaries.
        for (let i = 0; i < days.length; i++) {
            if (!restricted[i]) continue;
            const first = i;
            while (i + 1 < days.length && restricted[i + 1]) i++;
            const last = i;

            if (todayAbs < days[first].abs() - 1 ||
                todayAbs > days[last].abs() + 1) continue;

            if (first === 0 || last === days.length - 1) {
                return { status: 'indeterminate', reason: 'calculation-error' };
            }

            const eveDate = civilString(days[first].prev());
            const firstRestDate = civilString(days[first]);
            const lastRestDate = civilString(days[last]);
            const eve = calculateDailyZmanim(eveDate, location, policy);
            const finish = calculateDailyZmanim(lastRestDate, location, policy);
            if (!eve.shekia || !finish.tzaitHakochavim) {
                return { status: 'indeterminate', reason: 'unavailable-times' };
            }

            const start = new Date(
                eve.shekia.getTime() - policy.candleLightingMinutes * 60000
            );
            const end = finish.tzaitHakochavim;
            if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
                end <= start) {
                return { status: 'indeterminate', reason: 'unavailable-times' };
            }
            const period = { eveDate, firstRestDate, lastRestDate, start, end };
            // If two nonconsecutive groups share a civil boundary day,
            // only a group containing this instant may assert restriction.
            if (instant >= start && instant < end) {
                return { status: 'restricted', period };
            }
        }

        return { status: 'available', period: null };
    } catch {
        return { status: 'indeterminate', reason: 'calculation-error' };
    }
}
