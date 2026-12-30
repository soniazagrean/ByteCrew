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
    isDemoSession(): boolean {
        return getAccessToken()?.startsWith('demo-') === true;
    },

    async exportMyData(): Promise<void> {
        const token = getAccessToken();

        if (!token || token.startsWith('demo-')) {
            throw new Error('Data export requires a server account.');
        }

        const response = await fetch(`${API_BASE_URL}/users/me/export`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
        });

        if (!response.ok) {
            throw new Error(
                extractApiError(await response.text(), 'Data export failed.')
            );
        }

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = 'bytecrew-data.json';
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    async deleteMyAccount(password: string): Promise<void> {
        const stored = getStoredUser();
        const token = getAccessToken();

        if (!token) {
            throw new Error('Authentication is required.');
        }

        if (!token.startsWith('demo-')) {
            const response = await fetch(`${API_BASE_URL}/users/me`, {
                method: 'DELETE',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ password }),
            });

            if (!response.ok) {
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
            localStorage.removeItem(APP_SETTINGS_STORAGE_KEY);
            applySettingsToDom(DEFAULT_APP_SETTINGS);
            window.dispatchEvent(new Event(APP_SETTINGS_EVENT));
            window.dispatchEvent(new Event('bytecrew-academic-preferences-changed'));
        } catch {
            // Ignoră erorile de storage
        }

        clearAuthSession();
    },
};