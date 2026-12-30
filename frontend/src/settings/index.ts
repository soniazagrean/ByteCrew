export { SettingsPage } from './pages/SettingsPage';
export { PrivacyPage } from './pages/PrivacyPage';
export { useSettings } from './hooks/useSettings';
export {
    APP_SETTINGS_STORAGE_KEY,
    DEFAULT_APP_SETTINGS,
    readStoredSettings,
    writeStoredSettings,
    applySettingsToDom,
    settingsApi,
} from './api/settings.api';
export type { AppSettings, AppTheme, AppLanguage } from './api/settings.api';