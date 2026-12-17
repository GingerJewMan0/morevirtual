import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Capacitor } from '@capacitor/core';
import { isLocalRestPreviewHost } from '../utils/localRestPreview';
import { readLocalAiMode, localAiModeMessage } from '../utils/localAiMode';
import type { LocalAiMode } from '../utils/localAiMode';

export function LocalAiModeNotice() {
    if (typeof window === 'undefined' || !isLocalRestPreviewHost(window.location.hostname, Capacitor.isNativePlatform())) return null;
    return <LocalNotice />;
}

function LocalNotice() {
    const { i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'es';
    const [mode, setMode] = useState<LocalAiMode>('unverified');
    useEffect(() => {
        let active = true;
        let current: AbortController | null = null;
        let timeout: number | undefined;
        const refresh = () => {
            if (!active || current) return;
            const controller = new AbortController();
            current = controller;
            timeout = window.setTimeout(() => {
                controller.abort();
                if (active && current === controller) {
                    current = null;
                    setMode('unverified');
                }
            }, 5000);
            void readLocalAiMode(controller.signal).then(value => {
                if (!active || current !== controller) return;
                window.clearTimeout(timeout);
                current = null;
                setMode(value);
            });
        };
        refresh();
        const interval = window.setInterval(refresh, 30000);
        window.addEventListener('focus', refresh);
        const visible = () => { if (document.visibilityState === 'visible') refresh(); };
        document.addEventListener('visibilitychange', visible);
        return () => {
            active = false;
            current?.abort();
            window.clearTimeout(timeout);
            window.clearInterval(interval);
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', visible);
        };
    }, []);
    return <div role="status" dir={language.toLowerCase().split(/[-_]/)[0] === 'he' ? 'rtl' : 'ltr'}
        className="shrink-0 px-3 py-2 text-xs font-medium text-center bg-slate-800 text-white border-b border-slate-600">
        {localAiModeMessage(mode, language)}
    </div>;
}
