import { CITIES_DATABASE } from '../data/citiesZmanim.ts';
import { buildReligiousReminderPreview } from './religiousReminderPreview.ts';
import type { ReminderPreview } from './religiousReminderPreview.ts';
import type { ReligiousReminder } from './religiousReminderPlan.ts';

export const PREVIEW_REMINDER_POLICY = Object.freeze({
    candleLightingMinutes: 18, nightfallDegrees: 8.5,
    restLeadMinutes: 120, fridayChanukahLeadMinutes: 15, nightfallDelayMinutes: 1
});

const labels = {
  "es": {
    "title": "Previsualización de recordatorios",
    "notice": "Prueba local. Ninguna notificación programada.",
    "policy": "Criterios provisionales: velas 18 min antes del ocaso, anochecer 8.5°, aviso de reposo 120 min antes de las velas; Janucá del viernes 15 min antes de las velas de Shabat; otras noches 1 min después del anochecer.",
    "missingCity": "Guarda una ciudad en Configuración primero.",
    "calendar": "Calendario",
    "choose": "Selecciona Israel o diáspora",
    "israel": "Israel",
    "diaspora": "Diáspora",
    "period": "Periodo (días de 24 h)",
    "kind": "Tipo de recordatorio",
    "all": "Todos",
    "rest": "Shabat y Yom Tov",
    "omer": "Ómer",
    "chanukah": "Janucá",
    "calculate": "Calcular / actualizar",
    "candidates": "Candidatos (no programados)",
    "suppressed": "Suspendidos por reposo",
    "unavailable": "Horarios indeterminados",
    "empty": "Sin resultados",
    "unknownTime": "Hora indeterminada; fecha del evento",
    "error": "No se pudo calcular. Revisa la configuración.",
    "calculated": "Calculado en"
  },
  "en": {
    "title": "Reminder preview",
    "notice": "Local test. No notifications scheduled.",
    "policy": "Provisional settings: candles 18 min before sunset, nightfall 8.5°, rest reminder 120 min before candles; Friday Chanukah 15 min before Shabbat candles; other nights 1 min after nightfall.",
    "missingCity": "Save a city in Settings first.",
    "calendar": "Calendar",
    "choose": "Select Israel or Diaspora",
    "israel": "Israel",
    "diaspora": "Diaspora",
    "period": "Period (24-hour days)",
    "kind": "Reminder type",
    "all": "All",
    "rest": "Shabbat and Yom Tov",
    "omer": "Omer",
    "chanukah": "Chanukah",
    "calculate": "Calculate / refresh",
    "candidates": "Candidates (not scheduled)",
    "suppressed": "Suppressed during rest",
    "unavailable": "Unknown times",
    "empty": "No results",
    "unknownTime": "Unknown time; event date",
    "error": "Calculation failed. Check settings.",
    "calculated": "Calculated at"
  },
  "he": {
    "title": "תצוגה מקדימה של תזכורות",
    "notice": "בדיקה מקומית. לא תוזמנו התראות.",
    "policy": "הגדרות זמניות: נרות 18 דקות לפני השקיעה, צאת הכוכבים 8.5°, תזכורת מנוחה 120 דקות לפני הנרות; חנוכה ביום שישי 15 דקות לפני נרות שבת; בשאר הלילות דקה לאחר צאת הכוכבים.",
    "missingCity": "יש לשמור עיר בהגדרות תחילה.",
    "calendar": "לוח שנה",
    "choose": "יש לבחור ישראל או חוץ לארץ",
    "israel": "ישראל",
    "diaspora": "חוץ לארץ",
    "period": "תקופה (יממות של 24 שעות)",
    "kind": "סוג תזכורת",
    "all": "הכול",
    "rest": "שבת ויום טוב",
    "omer": "עומר",
    "chanukah": "חנוכה",
    "calculate": "חישוב / רענון",
    "candidates": "מועמדים (לא תוזמנו)",
    "suppressed": "מושהים בזמן מנוחה",
    "unavailable": "זמנים לא ידועים",
    "empty": "אין תוצאות",
    "unknownTime": "זמן לא ידוע; תאריך האירוע",
    "error": "החישוב נכשל. יש לבדוק את ההגדרות.",
    "calculated": "חושב בשעה"
  },
  "fr": {
    "title": "Aperçu des rappels",
    "notice": "Test local. Aucune notification programmée.",
    "policy": "Paramètres provisoires : bougies 18 min avant le coucher du soleil, nuit à 8,5°, rappel de repos 120 min avant les bougies ; Hanoucca le vendredi 15 min avant les bougies de Chabbat ; autres nuits 1 min après la nuit.",
    "missingCity": "Enregistrez d’abord une ville dans les paramètres.",
    "calendar": "Calendrier",
    "choose": "Choisissez Israël ou diaspora",
    "israel": "Israël",
    "diaspora": "Diaspora",
    "period": "Période (jours de 24 h)",
    "kind": "Type de rappel",
    "all": "Tous",
    "rest": "Chabbat et Yom Tov",
    "omer": "Omer",
    "chanukah": "Hanoucca",
    "calculate": "Calculer / actualiser",
    "candidates": "Candidats (non programmés)",
    "suppressed": "Suspendus pendant le repos",
    "unavailable": "Horaires inconnus",
    "empty": "Aucun résultat",
    "unknownTime": "Heure inconnue ; date de l’événement",
    "error": "Échec du calcul. Vérifiez les paramètres.",
    "calculated": "Calculé à"
  },
  "pt": {
    "title": "Prévia de lembretes",
    "notice": "Teste local. Nenhuma notificação agendada.",
    "policy": "Parâmetros provisórios: velas 18 min antes do pôr do sol, anoitecer 8,5°, lembrete de repouso 120 min antes das velas; Chanucá na sexta 15 min antes das velas de Shabat; outras noites 1 min após o anoitecer.",
    "missingCity": "Salve primeiro uma cidade nas configurações.",
    "calendar": "Calendário",
    "choose": "Selecione Israel ou diáspora",
    "israel": "Israel",
    "diaspora": "Diáspora",
    "period": "Período (dias de 24 h)",
    "kind": "Tipo de lembrete",
    "all": "Todos",
    "rest": "Shabat e Yom Tov",
    "omer": "Ômer",
    "chanukah": "Chanucá",
    "calculate": "Calcular / atualizar",
    "candidates": "Candidatos (não agendados)",
    "suppressed": "Suspensos durante o repouso",
    "unavailable": "Horários desconhecidos",
    "empty": "Sem resultados",
    "unknownTime": "Horário desconhecido; data do evento",
    "error": "Falha no cálculo. Verifique as configurações.",
    "calculated": "Calculado às"
  }
} as const;
export type ReminderCategory = 'all' | ReligiousReminder['kind'];
export function reminderPreviewLanguage(language: string) {
    const base = (language || 'es').toLowerCase().split(/[-_]/)[0];
    return Object.prototype.hasOwnProperty.call(labels,base) ? base as keyof typeof labels : 'es';
}
export function reminderPreviewLabels(language: string) {
    return labels[reminderPreviewLanguage(language)];
}
export function createReminderPreview(now: Date, days: number, cityId: string | null, region: string): ReminderPreview {
    const city = CITIES_DATABASE.find(c => c.id === cityId);
    if (!city || (region !== 'israel' && region !== 'diaspora')) throw new Error('Explicit preview configuration required');
    return buildReligiousReminderPreview(now, days, city, region === 'israel', PREVIEW_REMINDER_POLICY);
}
export function filterReminderGroups(preview: ReminderPreview, category: ReminderCategory) {
    const matches = (entry: ReligiousReminder) => category === 'all' || entry.kind === category;
    return {candidates: preview.candidates.filter(matches), suppressed: preview.suppressed.filter(matches), unavailable: preview.unavailable.filter(matches)};
}
export function formatReminderInstant(at: Date, tzid: string, language: string): string {
    const locales = {es:'es-MX',en:'en-GB',he:'he-IL',fr:'fr-FR',pt:'pt-BR'};
    return new Intl.DateTimeFormat(locales[reminderPreviewLanguage(language)], {
        timeZone: tzid, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
    }).format(at);
}
