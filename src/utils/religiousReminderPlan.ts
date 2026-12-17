import { HDate, HebrewCalendar, flags } from '@hebcal/core';
import { calculateDailyZmanim, getCityCivilDate } from './localZmanim.ts';
import type { ZmanimLocation, ZmanimPolicy } from './localZmanim.ts';
import { evaluateRestPeriod } from './localRestPeriod.ts';

// Candidate generation only. No OS notifications or permission requests.
export interface ReminderPolicy extends ZmanimPolicy {
    restLeadMinutes: number;
    fridayChanukahLeadMinutes: number;
    nightfallDelayMinutes: number;
}
export interface ReligiousReminder {
    id: string;
    kind: 'rest' | 'omer' | 'chanukah';
    civilDate: string;
    at: Date | null;
    status: 'candidate' | 'suppressed-rest' | 'unavailable';
    dayNumber?: number;
    firstRestDate?: string;
    lastRestDate?: string;
    includesShabbat?: boolean;
    includesYomTov?: boolean;
}
function civil(day: HDate): string {
    const d = day.greg();
    return [String(d.getFullYear()).padStart(4,'0'),
        String(d.getMonth()+1).padStart(2,'0'),
        String(d.getDate()).padStart(2,'0')].join('-');
}
function shift(time: Date | null, minutes: number): Date | null {
    if (!time) return null;
    const result = new Date(time.getTime() + minutes * 60000);
    return Number.isFinite(result.getTime()) ? result : null;
}
function bounded(value: number, min: number, max: number): boolean {
    return Number.isFinite(value) && value >= min && value <= max;
}

export function buildReligiousReminderPlan(
    year: number, location: ZmanimLocation, israel: boolean, policy: ReminderPolicy
): ReligiousReminder[] {
    if (!Number.isInteger(year) || year < 1900 || year > 2100 ||
        !location || !bounded(location.latitude,-90,90) ||
        !bounded(location.longitude,-180,180) ||
        typeof location.tzid !== 'string' || !location.tzid.trim() ||
        typeof israel !== 'boolean' || !policy ||
        !bounded(policy.candleLightingMinutes,0,120) ||
        !bounded(policy.nightfallDegrees,0.01,30) ||
        !Number.isInteger(policy.restLeadMinutes) || !bounded(policy.restLeadMinutes,1,720) ||
        !Number.isInteger(policy.fridayChanukahLeadMinutes) || !bounded(policy.fridayChanukahLeadMinutes,1,120) ||
        !Number.isInteger(policy.nightfallDelayMinutes) || !bounded(policy.nightfallDelayMinutes,1,120)) {
        throw new Error('Invalid reminder configuration');
    }
    getCityCivilDate(new Date(Date.UTC(year,0,1)), location.tzid);
    const first = new HDate(new Date(year,0,1,12));
    const last = new HDate(new Date(year,11,31,12));
    let buffer = last;
    for (let n=0;n<8;n++) buffer=buffer.next();
    const holidays = new Set(HebrewCalendar.calendar({
        start:first,end:buffer,il:israel,sedrot:false,noHolidays:false,
    }).filter(e => (e.getFlags() & flags.CHAG) !== 0).map(e=>e.getDate().abs()));
    const isHoliday = (d:HDate) => holidays.has(d.abs());
    const isRest = (d:HDate) => d.getDay()===6 || isHoliday(d);
    const result: ReligiousReminder[] = [];
    const cache = new Map<string,ReturnType<typeof calculateDailyZmanim>>();
    function solar(date:string) {
        let times=cache.get(date);
        if (!times) {
            times=calculateDailyZmanim(date,location,policy);
            cache.set(date,times);
        }
        return times;
    }
    function add(entry: Omit<ReligiousReminder,'status'>) {
        let status: ReligiousReminder['status']='unavailable';
        if (entry.at) {
            const evaluation=evaluateRestPeriod(entry.at,location,israel,policy);
            if (evaluation.status==='available') status='candidate';
            else if (evaluation.status==='restricted') status='suppressed-rest';
        }
        result.push({...entry,status});
    }
    // One advance reminder per continuous period. No reminder between rest days.
    for(let eve=first;eve.abs()<=last.abs();eve=eve.next()) {
        const next=eve.next();
        if (isRest(eve) || !isRest(next)) continue;
        let end=next;
        let shabbat=false, yomTov=false;
        while (isRest(end)) {
            shabbat ||= end.getDay()===6;
            yomTov ||= isHoliday(end);
            if (end.abs()>=buffer.abs()) throw new Error('Incomplete calendar range');
            if (!isRest(end.next())) break;
            end=end.next();
        }
        const date=civil(eve);
        add({id:'rest:'+date,kind:'rest',civilDate:date,
            firstRestDate:civil(next),lastRestDate:civil(end),
            includesShabbat:shabbat,includesYomTov:yomTov,
            at:shift(solar(date).shekia,-policy.candleLightingMinutes-policy.restLeadMinutes)});
    }
    // Hebrew days start on the preceding civil evening. Nisan=1, Kislev=9.
    // Enumerate surrounding Hebrew years to handle Gregorian year boundaries.
    for(let hy=first.getFullYear()-1;hy<=last.getFullYear()+1;hy++) {
        for(const cycle of [
            {kind:'omer' as const,start:new HDate(16,1,hy),length:49},
            {kind:'chanukah' as const,start:new HDate(25,9,hy),length:8},
        ]) {
            let eve=cycle.start.prev();
            for(let n=1;n<=cycle.length;n++,eve=eve.next()) {
                if(eve.abs()<first.abs() || eve.abs()>last.abs()) continue;
                const date=civil(eve), times=solar(date);
                // Friday Chanukah candidate before Shabbat candles; other
                // nights use provisional nightfall plus explicit buffer.
                const at=cycle.kind==='chanukah' && eve.getDay()===5
                    ? shift(times.shekia,-policy.candleLightingMinutes-policy.fridayChanukahLeadMinutes)
                    : shift(times.tzaitHakochavim,policy.nightfallDelayMinutes);
                add({id:cycle.kind+':'+date,kind:cycle.kind,civilDate:date,dayNumber:n,at});
            }
        }
    }
    return result.sort((a,b)=>a.civilDate<b.civilDate?-1:a.civilDate>b.civilDate?1:
        a.id<b.id?-1:a.id>b.id?1:0);
}

const labels = {
    es: {rest:'Aviso previo al reposo',omer:'Recordatorio del Omer',chanukah:'Recordatorio de Janucá'},
    en: {rest:'Upcoming rest reminder',omer:'Omer reminder',chanukah:'Chanukah reminder'},
    he: {rest:'תזכורת לפני מנוחה',omer:'תזכורת ספירת העומר',chanukah:'תזכורת חנוכה'},
    fr: {rest:'Rappel avant le repos',omer:'Rappel du Omer',chanukah:'Rappel de Hanoucca'},
    pt: {rest:'Lembrete antes do repouso',omer:'Lembrete do Omer',chanukah:'Lembrete de Chanucá'},
} as const;
export function reminderLabel(entry: ReligiousReminder, language: string): string {
    const base=(language||'es').toLowerCase().split(/[-_]/)[0];
    const text=Object.prototype.hasOwnProperty.call(labels,base)
        ? labels[base as keyof typeof labels] : labels.es;
    return text[entry.kind]+(entry.dayNumber===undefined?'':` ${entry.dayNumber}`);
}
