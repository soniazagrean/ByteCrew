import {
    AUTH_STORAGE_KEYS,
    clearAuthSession,
    getStoredUser,
} from '../../auth/api/auth.api';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const APP_SETTINGS_STORAGE_KEY = 'bytecrew_app_settings_v1';
export const APP_SETTINGS_EVENT = 'bytecrew-app-settings-changed';

export type AppTheme = 'light' | 'dark';
export type AppLanguage = 'ro' | 'en';

export interface AppSettings {
    theme: AppTheme;
    language: AppLanguage;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
    theme: 'light',
    language: 'ro',
};

export function readStoredSettings(): AppSettings {
    try {
        const raw = localStorage.getItem(APP_SETTINGS_STORAGE_KEY);
        if (!raw) return DEFAULT_APP_SETTINGS;
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        return {
            theme: parsed.theme === 'dark' ? 'dark' : 'light',
            language: parsed.language === 'en' ? 'en' : 'ro',
        };
    } catch {
        return DEFAULT_APP_SETTINGS;
    }
}

export function applySettingsToDom(settings: AppSettings): void {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = settings.language;
}

export function writeStoredSettings(settings: AppSettings): void {
    try {
        localStorage.setItem(APP_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
        applySettingsToDom(settings);
        window.dispatchEvent(new Event(APP_SETTINGS_EVENT));
    } catch {
        applySettingsToDom(settings);
    }
}

function getAccessToken(): string | null {
    try {
        return (
            localStorage.getItem(AUTH_STORAGE_KEYS.accessToken) ||
            localStorage.getItem('token') ||
            null
        );
    } catch {
        return null;
    }
}

function extractApiError(bodyText: string, fallback: string): string {
    try {
        const parsed = JSON.parse(bodyText);
        if (Array.isArray(parsed.message)) return parsed.message.join(' ');
        if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message;
    } catch {
        // Non-JSON response
    }
    return fallback;
}

export const settingsApi = {
    async deleteMyAccount(): Promise<void> {
        const stored = getStoredUser();
        const token = getAccessToken();

        if (token && !token.startsWith('demo-')) {
            const response = await fetch(`${API_BASE_URL}/users/me`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.ok && response.status !== 404) {
                const text = await response.text();
                throw new Error(
                    extractApiError(text, 'Nu s-a putut șterge contul. Încearcă din nou.')
                );
            }
        }

        // Ștergem și contul demo din localStorage, dacă există
        if (stored) {
            try {
                const raw = localStorage.getItem(AUTH_STORAGE_KEYS.demoAccounts);
                if (raw) {
                    const accounts = JSON.parse(raw) as Array<{ user?: { email?: string } }>;
                    if (Array.isArray(accounts)) {
                        const filtered = accounts.filter((acc) => acc.user?.email !== stored.email);
                        localStorage.setItem(AUTH_STORAGE_KEYS.demoAccounts, JSON.stringify(filtered));
                    }
                }
            } catch {
                // Ignoră erorile de storage
            }
        }

        // Ștergem preferințele academice locale
        try {
            localStorage.removeItem('bytecrew_academic_preferences');
            window.dispatchEvent(new Event('bytecrew-academic-preferences-changed'));
        } catch {
            // Ignoră erorile de storage
        }

        clearAuthSession();
    },
};