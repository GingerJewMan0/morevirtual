import { useTranslation } from 'react-i18next';
import { REST_PREVIEW_KEY } from '../utils/localRestPreview.ts';
import type { LocalRestPreview } from '../utils/localRestPreview.ts';

const messages = {
  "es": {
    "disabled": "Prueba de reposo inactiva. Horarios de Shabat no verificados.",
    "available": "Prueba local: fuera del intervalo calculado. Criterios provisionales.",
    "indeterminate": "Prueba local: horario o configuraci\u00f3n indeterminados. No se confirma la salida de Shabat.",
    "restricted": "Simulaci\u00f3n local de reposo de Shabat o Yom Tov",
    "exit": "Salir de la prueba local"
  },
  "en": {
    "disabled": "Rest preview inactive. Shabbat times not verified.",
    "available": "Local test: outside the calculated interval. Provisional settings.",
    "indeterminate": "Local test: time or configuration unknown. Shabbat ending is not confirmed.",
    "restricted": "Local Shabbat or Yom Tov rest simulation",
    "exit": "Exit local test"
  },
  "he": {
    "disabled": "\u05d1\u05d3\u05d9\u05e7\u05ea \u05d4\u05de\u05e0\u05d5\u05d7\u05d4 \u05d0\u05d9\u05e0\u05d4 \u05e4\u05e2\u05d9\u05dc\u05d4. \u05d6\u05de\u05e0\u05d9 \u05e9\u05d1\u05ea \u05dc\u05d0 \u05d0\u05d5\u05de\u05ea\u05d5.",
    "available": "\u05d1\u05d3\u05d9\u05e7\u05d4 \u05de\u05e7\u05d5\u05de\u05d9\u05ea: \u05de\u05d7\u05d5\u05e5 \u05dc\u05d8\u05d5\u05d5\u05d7 \u05d4\u05de\u05d7\u05d5\u05e9\u05d1. \u05d4\u05d2\u05d3\u05e8\u05d5\u05ea \u05d6\u05de\u05e0\u05d9\u05d5\u05ea.",
    "indeterminate": "\u05d1\u05d3\u05d9\u05e7\u05d4 \u05de\u05e7\u05d5\u05de\u05d9\u05ea: \u05d4\u05d6\u05de\u05df \u05d0\u05d5 \u05d4\u05d4\u05d2\u05d3\u05e8\u05d5\u05ea \u05d0\u05d9\u05e0\u05dd \u05d9\u05d3\u05d5\u05e2\u05d9\u05dd. \u05e6\u05d0\u05ea \u05d4\u05e9\u05d1\u05ea \u05dc\u05d0 \u05d0\u05d5\u05de\u05ea\u05d4.",
    "restricted": "\u05d4\u05d3\u05de\u05d9\u05d4 \u05de\u05e7\u05d5\u05de\u05d9\u05ea \u05e9\u05dc \u05de\u05e0\u05d5\u05d7\u05ea \u05e9\u05d1\u05ea \u05d0\u05d5 \u05d9\u05d5\u05dd \u05d8\u05d5\u05d1",
    "exit": "\u05d9\u05e6\u05d9\u05d0\u05d4 \u05de\u05d4\u05d1\u05d3\u05d9\u05e7\u05d4"
  },
  "fr": {
    "disabled": "Test de repos inactif. Horaires du Chabbat non v\u00e9rifi\u00e9s.",
    "available": "Test local : hors de la p\u00e9riode calcul\u00e9e. Param\u00e8tres provisoires.",
    "indeterminate": "Test local : horaires ou configuration ind\u00e9termin\u00e9s. Fin du Chabbat non confirm\u00e9e.",
    "restricted": "Simulation locale du repos de Chabbat ou Yom Tov",
    "exit": "Quitter le test local"
  },
  "pt": {
    "disabled": "Teste de repouso inativo. Hor\u00e1rios de Shabat n\u00e3o verificados.",
    "available": "Teste local: fora do intervalo calculado. Configura\u00e7\u00f5es provis\u00f3rias.",
    "indeterminate": "Teste local: hor\u00e1rio ou configura\u00e7\u00e3o indeterminados. Fim de Shabat n\u00e3o confirmado.",
    "restricted": "Simula\u00e7\u00e3o local de repouso de Shabat ou Yom Tov",
    "exit": "Sair do teste local"
  }
} as const;

export function LocalRestPreviewNotice({ state }: { state: LocalRestPreview }) {
    const { i18n } = useTranslation();
    const lang = (i18n.resolvedLanguage || i18n.language || 'es').toLowerCase().split('-')[0];
    const text = messages[lang as keyof typeof messages] || messages.es;
    const stop = () => {
        try { sessionStorage.removeItem(REST_PREVIEW_KEY); }
        catch { return; }
        window.dispatchEvent(new Event('rabvirtual:rest-preview-changed'));
    };
    if (state.status === 'restricted') {
        return (
            <div dir={lang === 'he' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-4 p-6 text-center">
                <h1 className="text-2xl font-bold text-amber-200">{text.restricted}</h1>
                <button type="button" onClick={stop} className="rounded-lg px-4 py-2 bg-slate-800 border border-slate-600">{text.exit}</button>
            </div>
        );
    }
    return (
        <div role="status" dir={lang === 'he' ? 'rtl' : 'ltr'} className="shrink-0 px-3 py-2 text-xs text-center bg-amber-50 text-amber-950 border-b border-amber-200">
            {text[state.status]}
            {state.status !== 'disabled' && <button type="button" onClick={stop} className="mx-2 underline">{text.exit}</button>}
        </div>
    );
}
