import { getCityCivilDate } from './localZmanim.ts';
import type { ZmanimLocation } from './localZmanim.ts';
import { buildReligiousReminderPlan } from './religiousReminderPlan.ts';
import type { ReligiousReminder, ReminderPolicy } from './religiousReminderPlan.ts';

const DAY_MS = 86400000;

export interface ReminderPreview {
    from: Date;
    until: Date;
    tzid: string;
    candidates: ReligiousReminder[];
    suppressed: ReligiousReminder[];
    unavailable: ReligiousReminder[];
}

function previewWindow(now: Date, days: number, tzid: string) {
    if (!(now instanceof Date) || !Number.isFinite(now.getTime()) ||
        !Number.isInteger(days) || days < 1 || days > 90) {
        throw new Error('Invalid preview window');
    }
    const from = new Date(now.getTime());
    // Rolling elapsed 24-hour periods, not a count of civil midnights.
    const until = new Date(from.getTime() + days * DAY_MS);
    const firstDate = getCityCivilDate(from, tzid);
    const lastDate = getCityCivilDate(new Date(until.getTime() - 1), tzid);
    return { from, until, firstDate, lastDate };
}

export function selectReminderPreview(
    entries: readonly ReligiousReminder[], now: Date, days: number, tzid: string
): ReminderPreview {
    const {from, until, firstDate, lastDate} = previewWindow(now, days, tzid);
    const result: ReminderPreview = {
        from, until, tzid, candidates: [], suppressed: [], unavailable: []
    };
    const seen = new Set<string>();
    for (const entry of entries) {
        if (seen.has(entry.id)) throw new Error('Duplicate reminder ID');
        seen.add(entry.id);
        if (!['candidate','suppressed-rest','unavailable'].includes(entry.status)) {
            throw new Error('Invalid reminder status');
        }
        if (entry.at === null) {
            if (entry.status !== 'unavailable') throw new Error('Missing reminder time');
            // Date-only entries have no confirmed instant. Keep separate;
            // the current/final civil day may only partially overlap the window.
            if (entry.civilDate >= firstDate && entry.civilDate <= lastDate) {
                result.unavailable.push(entry);
            }
            continue;
        }
        const time = entry.at.getTime();
        if (!Number.isFinite(time)) throw new Error('Invalid reminder time');
        // Strictly future; do not revive an alert at the current instant.
        if (time <= from.getTime() || time >= until.getTime()) continue;
        if (entry.status === 'candidate') result.candidates.push(entry);
        else if (entry.status === 'suppressed-rest') result.suppressed.push(entry);
        else result.unavailable.push(entry);
    }
    const byId = (a: ReligiousReminder,b: ReligiousReminder) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    const byTime = (a: ReligiousReminder,b: ReligiousReminder) =>
        a.at!.getTime() - b.at!.getTime() || byId(a,b);
    result.candidates.sort(byTime);
    result.suppressed.sort(byTime);
    result.unavailable.sort((a,b) => {
        if (a.civilDate !== b.civilDate) return a.civilDate < b.civilDate ? -1 : 1;
        if (a.at && b.at) return byTime(a,b);
        if (a.at) return -1;
        if (b.at) return 1;
        return byId(a,b);
    });
    return result;
}

export function buildReligiousReminderPreview(
    now: Date, days: number, location: ZmanimLocation, israel: boolean, policy: ReminderPolicy
): ReminderPreview {
    const {from, until} = previewWindow(now, days, location.tzid);
    // Include neighbouring civil days: an evening event can have an instant
    // on a different civil date. The planner indexes by the event evening.
    const firstYear = Number(getCityCivilDate(new Date(from.getTime()-2*DAY_MS),location.tzid).slice(0,4));
    const lastYear = Number(getCityCivilDate(new Date(until.getTime()+2*DAY_MS),location.tzid).slice(0,4));
    if (!Number.isInteger(firstYear) || !Number.isInteger(lastYear) || firstYear < 1900 || lastYear > 2100 || lastYear < firstYear) {
        throw new Error('Preview outside supported calendar years');
    }
    const entries: ReligiousReminder[] = [];
    for (let year = firstYear; year <= lastYear; year++) {
        entries.push(...buildReligiousReminderPlan(year,location,israel,policy));
    }
    return selectReminderPreview(entries,from,days,location.tzid);
}
