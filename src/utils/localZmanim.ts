import { GeoLocation, HDate, Zmanim } from '@hebcal/core';

export interface ZmanimLocation {
    name: string;
    latitude: number;
    longitude: number;
    tzid: string;
}

export interface ZmanimPolicy {
    candleLightingMinutes: number;
    nightfallDegrees: number;
}

function validateLocation(location: ZmanimLocation): void {
    if (
        !Number.isFinite(location.latitude) ||
        Math.abs(location.latitude) > 90 ||
        !Number.isFinite(location.longitude) ||
        Math.abs(location.longitude) > 180
    ) {
        throw new Error('Invalid geographic coordinates');
    }

    new Intl.DateTimeFormat('en-US', {
        timeZone: location.tzid
    });
}

function validatePolicy(policy: ZmanimPolicy): void {
    if (
        !Number.isFinite(policy.candleLightingMinutes) ||
        policy.candleLightingMinutes < 0 ||
        policy.candleLightingMinutes > 120 ||
        !Number.isFinite(policy.nightfallDegrees) ||
        policy.nightfallDegrees <= 0 ||
        policy.nightfallDegrees > 30
    ) {
        throw new Error('Invalid zmanim policy');
    }
}

function parseCivilDate(value: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('Invalid civil date');
    }

    const [year, month, day] = value.split('-').map(Number);

    if (year < 1000 || year > 9999) {
        throw new Error('Invalid civil year');
    }

    const date = new Date(year, month - 1, day, 12);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        throw new Error('Invalid civil date');
    }

    return date;
}

function civilDateString(date: Date): string {
    return [
        String(date.getFullYear()).padStart(4, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
}

export function getCityCivilDate(
    instant: Date,
    tzid: string
): string {
    if (!Number.isFinite(instant.getTime())) {
        throw new Error('Invalid instant');
    }

    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: tzid,
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });

    const parts = formatter.formatToParts(instant);

    const part = (type: string) =>
        parts.find(item => item.type === type)?.value;

    return [
        part('year'),
        part('month'),
        part('day')
    ].join('-');
}

function validTime(value: Date): Date | null {
    return value instanceof Date &&
        Number.isFinite(value.getTime())
        ? value
        : null;
}

function offsetMinutes(
    value: Date | null,
    minutes: number
): Date | null {
    if (!value) return null;

    return validTime(
        new Date(value.getTime() + minutes * 60000)
    );
}

function createZmanim(
    civilDate: string,
    location: ZmanimLocation
): Zmanim {
    validateLocation(location);

    const date = new HDate(parseCivilDate(civilDate));

    const geo = new GeoLocation(
        location.name,
        location.latitude,
        location.longitude,
        0,
        location.tzid
    );

    // Sea-level calculations. Elevation is not assumed.
    return new Zmanim(geo, date, false);
}

export function calculateDailyZmanim(
    civilDate: string,
    location: ZmanimLocation,
    policy: ZmanimPolicy
) {
    validatePolicy(policy);

    const zmanim = createZmanim(civilDate, location);

    return {
        civilDate,
        tzid: location.tzid,
        alotHaShajar: validTime(zmanim.alotHaShachar()),
        netzHaChama: validTime(zmanim.sunrise()),
        sofZmanShemaGra: validTime(zmanim.sofZmanShma()),
        sofZmanTefilah: validTime(zmanim.sofZmanTfilla()),
        chatzot: validTime(zmanim.chatzot()),
        minchaGedolah: validTime(zmanim.minchaGedola()),
        minchaKetanah: validTime(zmanim.minchaKetana()),
        plagHaMincha: validTime(zmanim.plagHaMincha()),
        shekia: validTime(zmanim.sunset()),
        tzaitHakochavim: validTime(
            zmanim.tzeit(policy.nightfallDegrees)
        )
    };
}

export function calculateWeeklyShabbat(
    civilDate: string,
    location: ZmanimLocation,
    policy: ZmanimPolicy
) {
    validatePolicy(policy);

    const saturday = parseCivilDate(civilDate);

    saturday.setDate(
        saturday.getDate() +
        (6 - saturday.getDay() + 7) % 7
    );

    const friday = new Date(saturday.getTime());
    friday.setDate(friday.getDate() - 1);

    const fridayDate = civilDateString(friday);
    const saturdayDate = civilDateString(saturday);

    const fridayTimes = calculateDailyZmanim(
        fridayDate,
        location,
        policy
    );

    const saturdayTimes = calculateDailyZmanim(
        saturdayDate,
        location,
        policy
    );

    return {
        fridayDate,
        saturdayDate,
        tzid: location.tzid,
        candleLighting: offsetMinutes(
            fridayTimes.shekia,
            -policy.candleLightingMinutes
        ),
        havdalah: saturdayTimes.tzaitHakochavim,
        havdalahRabenuTam72: offsetMinutes(
            saturdayTimes.shekia,
            72
        )
    };
}

export function formatLocalZman(
    value: Date | null,
    tzid: string
): string {
    if (!value || !Number.isFinite(value.getTime())) {
        return '--:--';
    }

    return new Intl.DateTimeFormat('en-GB', {
        timeZone: tzid,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).format(value);
}