import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ALLOWED_EMAIL_DOMAIN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../api/auth.api';
import { useAuth } from '../hooks/useAuth';

const SPECIALIZATIONS = [
  'Informatică (Română)',
  'Informatică (Engleză)',
  'Informatică (Germană)',
  'Matematică Informatică (Română)',
  'Matematică Informatică (Engleză)',
  'Inteligență Artificială (Engleză)',
  'Ingineria Informației (Engleză)',
  'Matematică (Română)',
];

interface SignUpFieldErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignUpForm(
  email: string,
  password: string,
  confirmPassword: string
): SignUpFieldErrors {
  const errors: SignUpFieldErrors = {};
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedEmail) {
    errors.email = 'Adresa de email instituțională este obligatorie.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Introdu o adresă de email validă.';
  } else if (!trimmedEmail.endsWith(`@${ALLOWED_EMAIL_DOMAIN}`)) {
    errors.email = `Doar studenții UBB se pot înregistra (@${ALLOWED_EMAIL_DOMAIN}).`;
  }

  if (!password) {
    errors.password = 'Parola este obligatorie.';
  } else if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Parola trebuie să conțină cel puțin ${PASSWORD_MIN_LENGTH} caractere.`;
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Parola nu poate depăși ${PASSWORD_MAX_LENGTH} de caractere.`;
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirmă parola aleasă.';
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Parolele introduse nu coincid.';
  }

  return errors;
}

export function SignUpPage() {
  const navigate = useNavigate();
  const { register, isSubmitting, error: serverError, clearError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [studyYear, setStudyYear] = useState<string>('');
  const [specialization, setSpecialization] = useState<string>('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [touched, setTouched] = useState<{
    email: boolean;
    password: boolean;
    confirmPassword: boolean;
  }>({
    email: false,
    password: false,
    confirmPassword: false,
  });

  const [fieldErrors, setFieldErrors] = useState<SignUpFieldErrors>({});

  const updateField = (
    field: 'email' | 'password' | 'confirmPassword',
    value: string
  ) => {
    if (serverError) clearError();
    const nextEmail = field === 'email' ? value : email;
    const nextPassword = field === 'password' ? value : password;
    const nextConfirm = field === 'confirmPassword' ? value : confirmPassword;

    if (field === 'email') setEmail(value);
    if (field === 'password') setPassword(value);
    if (field === 'confirmPassword') setConfirmPassword(value);

    if (touched[field] || (field === 'password' && touched.confirmPassword)) {
      setFieldErrors(validateSignUpForm(nextEmail, nextPassword, nextConfirm));
    }
  };

  const handleBlur = (field: 'email' | 'password' | 'confirmPassword') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldErrors(validateSignUpForm(email, password, confirmPassword));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true, confirmPassword: true });

    const validationErrors = validateSignUpForm(email, password, confirmPassword);
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      await register({
        email,
        password,
        ...(studyYear ? { studyYear: Number(studyYear) } : {}),
        ...(specialization ? { specialization } : {}),
      });
      navigate('/documents');
    } catch {
      // Eroarea serverului este deja afișată prin useAuth
    }
  };

  const hasValidDomain = email.trim().toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`);
  const hasMinLength = password.length >= PASSWORD_MIN_LENGTH;

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Creează cont de student
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Înregistrează-te cu adresa ta <span className="font-medium">@{ALLOWED_EMAIL_DOMAIN}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <svg
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Email instituțional */}
            <div>
              <label
                htmlFor="signup-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Email instituțional *
              </label>
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  placeholder={`prenume.nume@${ALLOWED_EMAIL_DOMAIN}`}
                  value={email}
                  onChange={(e) => updateField('email', e.target.value)}
                  onBlur={() => handleBlur('email')}
                  aria-invalid={Boolean(touched.email && fieldErrors.email)}
                  className={`w-full rounded-xl border bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                    touched.email && fieldErrors.email
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                  }`}
                />
              </div>
              {touched.email && fieldErrors.email ? (
                <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.email}</p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <svg
                    className={`h-3.5 w-3.5 ${
                      hasValidDomain ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Domeniu acceptat: @{ALLOWED_EMAIL_DOMAIN}
                </p>
              )}
            </div>

            {/* Parolă */}
            <div>
              <label
                htmlFor="signup-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Parolă *
              </label>
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minim 8 caractere"
                  value={password}
                  onChange={(e) => updateField('password', e.target.value)}
                  onBlur={() => handleBlur('password')}
                  aria-invalid={Boolean(touched.password && fieldErrors.password)}
                  className={`w-full rounded-xl border bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                    touched.password && fieldErrors.password
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ascunde parola' : 'Arată parola'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {touched.password && fieldErrors.password ? (
                <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.password}</p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <svg
                    className={`h-3.5 w-3.5 ${
                      hasMinLength ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Minim {PASSWORD_MIN_LENGTH} caractere
                </p>
              )}
            </div>

            {/* Confirmare parolă */}
            <div>
              <label
                htmlFor="signup-confirm-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Confirmă parola *
              </label>
              <div className="relative">
                <svg
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="signup-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Reintrodu parola"
                  value={confirmPassword}
                  onChange={(e) => updateField('confirmPassword', e.target.value)}
                  onBlur={() => handleBlur('confirmPassword')}
                  aria-invalid={Boolean(touched.confirmPassword && fieldErrors.confirmPassword)}
                  className={`w-full rounded-xl border bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                    touched.confirmPassword && fieldErrors.confirmPassword
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Ascunde parola' : 'Arată parola'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPassword ? (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {touched.confirmPassword && fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            {/* Profil academic opțional */}
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="signup-year"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  An studiu
                </label>
                <select
                  id="signup-year"
                  value={studyYear}
                  onChange={(e) => setStudyYear(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Opțional</option>
                  <option value="1">Anul 1</option>
                  <option value="2">Anul 2</option>
                  <option value="3">Anul 3</option>
                  <option value="4">Master 1</option>
                  <option value="5">Master 2</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="signup-specialization"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Specializare
                </label>
                <select
                  id="signup-specialization"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Selectează (opțional)</option>
                  {SPECIALIZATIONS.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
              {isSubmitting ? 'Se creează contul...' : 'Creează cont'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            Ai deja un cont activ?{' '}
            <Link
              to="/login"
              className="font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              Autentifică-te
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}