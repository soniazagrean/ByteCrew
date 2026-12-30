import React from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../hooks/useSettings';

const PRIVACY_COPY = {
  ro: {
    back: '← Înapoi la Setări',
    badge: 'ByteCrew Academic Hub • GDPR & Date',
    title: 'Politica de Confidențialitate',
    updated: 'Ultima actualizare: 2026',
    sections: [
      {
        heading: '1. Ce date colectăm',
        body: 'Platforma stochează datele contului, informațiile academice, preferințele și datele generate prin utilizarea funcționalităților, inclusiv bugete, calcule GPA, conversații, materiale partajate și interacțiuni.',
      },
      {
        heading: '2. Cum folosim datele',
        body: 'Datele sunt utilizate pentru furnizarea funcționalităților platformei și personalizarea experienței. Poți descărca datele personale stocate pe server în format JSON din pagina de Setări.',
      },
      {
        heading: '3. Stocare locală (localStorage)',
        body: 'Aplicația salvează local în browser sesiunea de autentificare, preferințele academice implicite, tema (light/dark) și limba selectată.',
      },
      {
        heading: '4. Ștergerea contului și a datelor',
        body: 'Poți șterge contul din pagina de Setări prin confirmarea parolei. Datele personale asociate sunt eliminate, însă documentele academice partajate și evenimentele aprobate pot fi păstrate fără asocierea cu profilul tău. Ștergerea videoclipurilor din stocarea cloud poate fi procesată ulterior.',
      },
    ],
  },
  en: {
    back: '← Back to Settings',
    badge: 'ByteCrew Academic Hub • GDPR & Data',
    title: 'Privacy Policy',
    updated: 'Last updated: 2026',
    sections: [
      {
        heading: '1. What data we collect',
        body: 'The platform stores account information, academic details, preferences and data generated through its features, including budgets, GPA calculations, conversations, shared materials and interactions.',
      },
      {
        heading: '2. How we use your data',
        body: 'Data is used to provide platform features and personalize the experience. You can download your personal data stored on the server as JSON from the Settings page.',
      },
      {
        heading: '3. Local storage',
        body: 'The app stores your authentication session, default academic preferences, theme (light/dark), and selected language locally in your browser.',
      },
      {
        heading: '4. Account and data deletion',
        body: 'You can delete your account from the Settings page by confirming your password. Associated personal records are removed, while shared academic documents and approved events may be retained without a link to your profile. Cloud video deletion may be processed asynchronously.',
      },
    ],
  },
} as const;

export function PrivacyPage() {
  const { language } = useSettings();
  const t = PRIVACY_COPY[language];

  return (
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
              to="/settings"
              className="inline-flex items-center text-xs font-semibold text-indigo-600 hover:underline"
          >
            {t.back}
          </Link>
          <div className="mt-3">
          <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {t.badge}
          </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t.title}</h1>
            <p className="mt-1 text-xs text-slate-500">{t.updated}</p>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          {t.sections.map((section) => (
              <section key={section.heading} className="space-y-1.5 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0">
                <h2 className="text-sm font-bold text-slate-900">{section.heading}</h2>
                <p className="text-sm leading-relaxed text-slate-600">{section.body}</p>
              </section>
          ))}
        </div>
      </main>
  );
}