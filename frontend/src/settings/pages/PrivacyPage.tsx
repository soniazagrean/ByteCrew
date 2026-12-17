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
        body: 'Colectăm exclusiv datele necesare funcționării platformei: adresa instituțională @stud.ubbcluj.ro, facultatea, specializarea și anul de studiu configurate de tine în profil.',
      },
      {
        heading: '2. Cum folosim datele',
        body: 'Informațiile academice sunt folosite pentru a personaliza resursele, anunțurile și evenimentele relevante profilului tău. Preferințele de temă și limbă sunt salvate local în browser.',
      },
      {
        heading: '3. Stocare locală (localStorage)',
        body: 'Aplicația salvează local în browser sesiunea de autentificare, preferințele academice implicite, tema (light/dark) și limba selectată.',
      },
      {
        heading: '4. Ștergerea contului și a datelor',
        body: 'Poți solicita oricând ștergerea definitivă a contului din pagina de Setări. Această acțiune elimină datele personale și preferințele locale asociate contului tău.',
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
        body: 'We only collect data required for the platform to function: your @stud.ubbcluj.ro institutional email, faculty, specialization, and study year set in your profile.',
      },
      {
        heading: '2. How we use your data',
        body: 'Academic details are used to personalize resources, announcements, and events relevant to your profile. Theme and language preferences are stored locally in your browser.',
      },
      {
        heading: '3. Local storage',
        body: 'The app stores your authentication session, default academic preferences, theme (light/dark), and selected language locally in your browser.',
      },
      {
        heading: '4. Account and data deletion',
        body: 'You can permanently delete your account at any time from the Settings page. This action removes your personal data and local preferences associated with your account.',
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