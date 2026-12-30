import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth';
import { AppLanguage, AppTheme, settingsApi } from '../api/settings.api';
import { useSettings } from '../hooks/useSettings';

const COPY = {
  ro: {
    badge: 'Preferințe & Confidențialitate',
    title: 'Setări Aplicație',
    subtitle: 'Controlează tema, limba, datele tale personale și politica de confidențialitate.',
    backProfile: 'Înapoi la Profil',
    appearanceTitle: 'Aspect & Temă',
    appearanceDesc: 'Alege modul vizual preferat pentru aplicație.',
    light: 'Luminos (Light)',
    dark: 'Întunecat (Dark)',
    languageTitle: 'Limbă',
    languageDesc: 'Selectează limba interfeței.',
    roLabel: 'Română',
    enLabel: 'English',
    privacyTitle: 'Politica de Confidențialitate',
    privacyDesc: 'Află cum colectăm, folosim și protejăm datele tale.',
    privacyBtn: 'Citește politica',
    exportTitle: 'Exportul datelor personale',
    exportDesc: 'Descarcă datele tale salvate pe server în format JSON.',
    exportBtn: 'Descarcă datele',
    exporting: 'Se descarcă...',
    passwordLabel: 'Parola actuală',
    exportError: 'Nu s-au putut exporta datele.',
    dangerTitle: 'Ștergere cont',
    dangerDesc:
        'Această acțiune este permanentă și va elimina contul tău împreună cu datele personale și preferințele salvate.',
    loginPrompt: 'Autentifică-te pentru a putea șterge contul asociat.',
    loginBtn: 'Autentificare',
    deleteBtn: 'Șterge contul meu',
    modalTitle: 'Confirmă ștergerea contului',
    modalDesc:
        'Scrie DELETE mai jos pentru a confirma că dorești să elimini definitiv contul și datele tale personale.',
    cancelBtn: 'Anulează',
    confirmDeleteBtn: 'Confirmă ștergerea',
    deleting: 'Se șterge...',
    savedToast: 'Preferințele au fost salvate.',
  },
  en: {
    badge: 'Preferences & Privacy',
    title: 'App Settings',
    subtitle: 'Control your theme, language, personal data, and privacy policy.',
    backProfile: 'Back to Profile',
    appearanceTitle: 'Appearance & Theme',
    appearanceDesc: 'Choose your preferred visual mode across the app.',
    light: 'Light',
    dark: 'Dark',
    languageTitle: 'Language',
    languageDesc: 'Select the interface language.',
    roLabel: 'Română',
    enLabel: 'English',
    privacyTitle: 'Privacy Policy',
    privacyDesc: 'Learn how we collect, use, and protect your data.',
    privacyBtn: 'Read policy',
    exportTitle: 'Personal data export',
    exportDesc: 'Download your personal data stored on the server as JSON.',
    exportBtn: 'Download data',
    exporting: 'Downloading...',
    passwordLabel: 'Current password',
    exportError: 'Data export failed.',
    dangerTitle: 'Delete my account',
    dangerDesc:
        'This action is permanent and will remove your account along with your personal data and saved preferences.',
    loginPrompt: 'Sign in to delete your associated account.',
    loginBtn: 'Sign in',
    deleteBtn: 'Delete my account',
    modalTitle: 'Confirm account deletion',
    modalDesc:
        'Type DELETE below to confirm that you want to permanently remove your account and personal data.',
    cancelBtn: 'Cancel',
    confirmDeleteBtn: 'Confirm deletion',
    deleting: 'Deleting...',
    savedToast: 'Preferences saved.',
  },
} as const;

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const {
    theme,
    language,
    setTheme,
    setLanguage,
    isDeleting,
    deleteError,
    clearDeleteError,
    deleteAccount,
  } = useSettings();

  const t = COPY[language];

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const isDemo = settingsApi.isDemoSession();
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const flashSaved = () => {
    setSavedMessage(t.savedToast);
    window.setTimeout(() => setSavedMessage(null), 2000);
  };

  const handleThemeChange = (nextTheme: AppTheme) => {
    setTheme(nextTheme);
    flashSaved();
  };

  const handleLanguageChange = (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    flashSaved();
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);

    try {
      await settingsApi.exportMyData();
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : t.exportError
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (confirmText.trim().toUpperCase() !== 'DELETE' || (!isDemo && !password)) return;
    try {
      await deleteAccount(password);
      setIsDeleteModalOpen(false);
      navigate('/login', { replace: true });
    } catch {
      // Eroarea este afișată în modal din deleteError
    }
  };

  return (
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
          <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {t.badge}
          </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.title}</h1>
            <p className="mt-1 text-sm text-slate-500">{t.subtitle}</p>
          </div>
          <Link
              to="/profile"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.backProfile}
          </Link>
        </div>

        {savedMessage && (
            <div
                role="status"
                className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
            >
              {savedMessage}
            </div>
        )}

        <div className="space-y-4">
          {/* Temă */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">{t.appearanceTitle}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.appearanceDesc}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                  type="button"
                  onClick={() => handleThemeChange('light')}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      theme === 'light'
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {t.light}
              </button>
              <button
                  type="button"
                  onClick={() => handleThemeChange('dark')}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      theme === 'dark'
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {t.dark}
              </button>
            </div>
          </section>

          {/* Limbă */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">{t.languageTitle}</h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.languageDesc}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                  type="button"
                  onClick={() => handleLanguageChange('ro')}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      language === 'ro'
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {t.roLabel}
              </button>
              <button
                  type="button"
                  onClick={() => handleLanguageChange('en')}
                  className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      language === 'en'
                          ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
              >
                {t.enLabel}
              </button>
            </div>
          </section>

          {isAuthenticated && !isDemo && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900">
                  {t.exportTitle}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t.exportDesc}
                </p>
                <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleExport()}
                    className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isExporting ? t.exporting : t.exportBtn}
                </button>
                {exportError && (
                    <p role="alert" className="mt-2 text-xs text-red-600">
                      {exportError}
                    </p>
                )}
              </section>
          )}

          {/* Privacy Policy */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{t.privacyTitle}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t.privacyDesc}</p>
            </div>
            <Link
                to="/settings/privacy"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              {t.privacyBtn}
            </Link>
          </section>

          {/* Zona de pericol: Ștergere cont */}
          <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5">
            <h2 className="text-sm font-bold text-red-800">{t.dangerTitle}</h2>
            <p className="mt-1 text-xs text-red-700/90">{t.dangerDesc}</p>

            {isAuthenticated && user ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-red-700">{user.email}</span>
                  <button
                      type="button"
                      onClick={() => {
                        setConfirmText('');
                        setPassword('');
                        clearDeleteError();
                        setIsDeleteModalOpen(true);
                      }}
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
                  >
                    {t.deleteBtn}
                  </button>
                </div>
            ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-600">{t.loginPrompt}</span>
                  <Link
                      to="/login"
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t.loginBtn}
                  </Link>
                </div>
            )}
          </section>
        </div>

        {/* Modal confirmare ștergere cont */}
        {isDeleteModalOpen && (
            <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-account-title"
            >
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
                <h3 id="delete-account-title" className="text-base font-bold text-slate-900">
                  {t.modalTitle}
                </h3>
                <p className="mt-2 text-xs text-slate-600">{t.modalDesc}</p>

                <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="mt-4 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />

                {!isDemo && (
                    <label className="mt-4 block text-xs font-medium text-slate-700">
                      {t.passwordLabel}
                      <input
                          type="password"
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          disabled={isDeleting}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </label>
                )}

                {deleteError && (
                    <p className="mt-2 text-xs font-medium text-red-600">{deleteError}</p>
                )}

                <div className="mt-5 flex justify-end gap-2">
                  <button
                      type="button"
                      onClick={() => setIsDeleteModalOpen(false)}
                      disabled={isDeleting}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                      type="button"
                      onClick={() => void handleConfirmDelete()}
                      disabled={confirmText.trim().toUpperCase() !== 'DELETE' || (!isDemo && !password) || isDeleting}
                      className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isDeleting ? t.deleting : t.confirmDeleteBtn}
                  </button>
                </div>
              </div>
            </div>
        )}
      </main>
  );
}