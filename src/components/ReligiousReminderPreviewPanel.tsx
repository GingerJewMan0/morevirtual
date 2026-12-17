import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Capacitor } from '@capacitor/core';
import { readSavedCalendarCity, CITY_PREFERENCE_EVENT } from '../utils/calendarCityPreference';
import { isLocalRestPreviewHost } from '../utils/localRestPreview';
import { createReminderPreview, filterReminderGroups, formatReminderInstant, reminderPreviewLabels, reminderPreviewLanguage } from '../utils/religiousReminderPreviewView';
import type { ReminderCategory } from '../utils/religiousReminderPreviewView';
import type { ReminderPreview } from '../utils/religiousReminderPreview';
import { reminderLabel } from '../utils/religiousReminderPlan';
import type { ReligiousReminder } from '../utils/religiousReminderPlan';

function readCity() {
    return readSavedCalendarCity(() => window.localStorage.getItem('user_city'));
}

export function ReligiousReminderPreviewPanel() {
    if (typeof window === 'undefined' || !isLocalRestPreviewHost(window.location.hostname, Capacitor.isNativePlatform())) return null;
    return <LocalPanel />;
}

function LocalPanel() {
    const {i18n} = useTranslation();
    const lang = reminderPreviewLanguage(i18n.resolvedLanguage || i18n.language || 'es');
    const t = reminderPreviewLabels(lang);
    const [city,setCity] = useState(readCity);
    const [region,setRegion] = useState('');
    const [days,setDays] = useState(30);
    const [category,setCategory] = useState<ReminderCategory>('all');
    const [result,setResult] = useState<ReminderPreview | null>(null);
    const [error,setError] = useState(false);
    const clear = () => {setResult(null);setError(false);};
    useEffect(() => {
        const sync = () => {setCity(readCity());setResult(null);setError(false);};
        const storage = (event: StorageEvent) => {if (event.key === 'user_city' || event.key === null) sync();};
        window.addEventListener(CITY_PREFERENCE_EVENT,sync);
        window.addEventListener('storage',storage);
        return () => {window.removeEventListener(CITY_PREFERENCE_EVENT,sync);window.removeEventListener('storage',storage);};
    },[]);
    const calculate = () => {
        clear();
        const saved = readCity();
        if (!saved || saved.id !== city?.id) {setCity(saved);return;}
        try {setResult(createReminderPreview(new Date(),days,saved.id,region));}
        catch {setError(true);}
    };
    const groups = result ? filterReminderGroups(result,category) : null;
    const field = 'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-sm';
    const renderGroup = (heading: string, entries: ReligiousReminder[]) => (
        <section className="space-y-2">
            <h4 className="font-semibold text-sm">{heading} ({entries.length})</h4>
            {entries.length === 0 ? <p className="text-xs opacity-70">{t.empty}</p> : <ul className="space-y-1">{entries.map(item => (
                <li key={item.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-sm">
                    <div>{reminderLabel(item,lang)}</div>
                    <div className="text-xs opacity-80" dir="auto">{item.at && result ? formatReminderInstant(item.at,result.tzid,lang) : `${t.unknownTime}: ${item.civilDate}`}</div>
                </li>
            ))}</ul>}
        </section>
    );
    return (
        <section dir={lang === 'he' ? 'rtl' : 'ltr'} className="space-y-3 rounded-xl border border-slate-300 dark:border-slate-700 p-3">
            <h3 className="font-semibold">{t.title}</h3>
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">{t.notice}</p>
            <p className="text-xs">{t.policy}</p>
            <p className="text-sm font-medium" dir="auto">{city ? `${city.name} (${city.country}) · ${city.tzid}` : t.missingCity}</p>
            <label className="block space-y-1 text-xs">{t.calendar}<select className={field} value={region} onChange={e=>{setRegion(e.target.value);clear();}}><option value="">{t.choose}</option><option value="israel">{t.israel}</option><option value="diaspora">{t.diaspora}</option></select></label>
            <label className="block space-y-1 text-xs">{t.period}<select className={field} value={days} onChange={e=>{setDays(Number(e.target.value));clear();}}>{[7,30,90].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
            <label className="block space-y-1 text-xs">{t.kind}<select className={field} value={category} onChange={e=>setCategory(e.target.value as ReminderCategory)}><option value="all">{t.all}</option><option value="rest">{t.rest}</option><option value="omer">{t.omer}</option><option value="chanukah">{t.chanukah}</option></select></label>
            <button type="button" disabled={!city || !region} onClick={calculate} className="w-full rounded-lg p-2 bg-slate-800 text-white disabled:opacity-40 text-sm">{t.calculate}</button>
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{t.error}</p>}
            {result && groups && <div className="space-y-3" aria-live="polite">
                <p className="text-xs">{t.calculated}: {formatReminderInstant(result.from,result.tzid,lang)}</p>
                {renderGroup(t.candidates,groups.candidates)}
                {renderGroup(t.suppressed,groups.suppressed)}
                {renderGroup(t.unavailable,groups.unavailable)}
            </div>}
        </section>
    );
}
