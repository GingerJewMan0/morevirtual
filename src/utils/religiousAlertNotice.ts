export const religiousAlertLabels = {
    "es": "Consultar estado de alertas religiosas",
    "en": "Check religious alert status",
    "he": "בדיקת מצב ההתראות",
    "fr": "Consulter le statut des alertes religieuses",
    "pt": "Consultar o estado dos alertas religiosos"
} as const;

const notices = {
    "es": "Las alertas de Shabat, Yom Tov, Omer y Janucá todavía no están disponibles. No se ha programado ninguna alerta nueva.",
    "en": "Shabbat, Yom Tov, Omer and Chanukah alerts are not available yet. No new alerts have been scheduled.",
    "he": "התראות שבת, יום טוב, עומר וחנוכה אינן זמינות עדיין. לא תוזמנו התראות חדשות.",
    "fr": "Les alertes de Chabbat, Yom Tov, Omer et Hanoucca ne sont pas encore disponibles. Aucune nouvelle alerte n’a été programmée.",
    "pt": "Os alertas de Shabat, Yom Tov, Omer e Chanucá ainda não estão disponíveis. Nenhum novo alerta foi agendado."
} as const;

export function getReligiousAlertNotice(language?: string): string {
    const lang = (language || 'es')
        .toLowerCase()
        .split(/[-_]/)[0];

    if (Object.prototype.hasOwnProperty.call(notices, lang)) {
        return notices[lang as keyof typeof notices];
    }

    return notices.es;
}
