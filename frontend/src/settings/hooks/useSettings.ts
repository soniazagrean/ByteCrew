import { useCallback, useEffect, useState } from 'react';
import {
    APP_SETTINGS_EVENT,
    AppLanguage,
    AppSettings,
    AppTheme,
    applySettingsToDom,
    readStoredSettings,
    settingsApi,
    writeStoredSettings,
} from '../api/settings.api';

export function useSettings() {
    const [settings, setSettings] = useState<AppSettings>(() => readStoredSettings());
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    useEffect(() => {
        applySettingsToDom(settings);
    }, [settings]);

    useEffect(() => {
        const sync = () => {
            const next = readStoredSettings();
            setSettings(next);
            applySettingsToDom(next);
        };
        window.addEventListener(APP_SETTINGS_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(APP_SETTINGS_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const setTheme = useCallback((theme: AppTheme) => {
        setSettings((prev) => {
            const next: AppSettings = { ...prev, theme };
            writeStoredSettings(next);
            return next;
        });
    }, []);

    const setLanguage = useCallback((language: AppLanguage) => {
        setSettings((prev) => {
            const next: AppSettings = { ...prev, language };
            writeStoredSettings(next);
            return next;
        });
    }, []);

    const deleteAccount = useCallback(async (password: string) => {
        setIsDeleting(true);
        setDeleteError(null);
        try {
            await settingsApi.deleteMyAccount(password);
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Nu s-a putut șterge contul. Încearcă din nou.';
            setDeleteError(message);
            throw err;
        } finally {
            setIsDeleting(false);
        }
    }, []);

    const clearDeleteError = useCallback(() => setDeleteError(null), []);

    return {
        settings,
        theme: settings.theme,
        language: settings.language,
        setTheme,
        setLanguage,
        isDeleting,
        deleteError,
        clearDeleteError,
        deleteAccount,
    };
}