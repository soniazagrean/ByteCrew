import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useAcademicPreferences } from '../../preferences';

interface SpecializationOption {
  name: string;
  cycle: 'Licență' | 'Master';
  years: number[];
}

interface FacultyCatalogEntry {
  faculty: string;
  shortName: string;
  specializations: SpecializationOption[];
}

const UBB_ACADEMIC_CATALOG: FacultyCatalogEntry[] = [
  {
    faculty: 'Facultatea de Matematică și Informatică',
    shortName: 'FMI',
    specializations: [
      { name: 'Informatică (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Informatică (Engleză)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Informatică (Germană)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Matematică-Informatică (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Matematică-Informatică (Engleză)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Inteligență Artificială (Engleză)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Ingineria Informației (Engleză)', cycle: 'Licență', years: [1, 2, 3, 4] },
      { name: 'Matematică (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Inginerie Software (Master)', cycle: 'Master', years: [1, 2] },
      { name: 'Sisteme Distribuite în Internet (Master)', cycle: 'Master', years: [1, 2] },
      { name: 'Securitate Cibernetică (Master)', cycle: 'Master', years: [1, 2] },
    ],
  },
  {
    faculty: 'Facultatea de Științe Economice și Gestiunea Afacerilor',
    shortName: 'FSEGA',
    specializations: [
      { name: 'Informatică Economică (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Informatică Economică (Engleză)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Finanțe și Bănci (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Management (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Marketing (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Sisteme Informaționale pentru Afaceri (Master)', cycle: 'Master', years: [1, 2] },
    ],
  },
  {
    faculty: 'Facultatea de Științe Politice, Administrative și ale Comunicării',
    shortName: 'FSPAC',
    specializations: [
      { name: 'Comunicare și Relații Publice', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Media Digitală', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Jurnalism', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Administrație Publică', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Publicitate', cycle: 'Licență', years: [1, 2, 3] },
    ],
  },
  {
    faculty: 'Facultatea de Litere',
    shortName: 'Litere',
    specializations: [
      { name: 'Limba și Literatura Română - Limba Engleză', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Limbi Moderne Aplicate (Engleză-Germană)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Studii Culturale', cycle: 'Licență', years: [1, 2, 3] },
    ],
  },
  {
    faculty: 'Facultatea de Psihologie și Științe ale Educației',
    shortName: 'FPSE',
    specializations: [
      { name: 'Psihologie (Română)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Psihologie (Engleză)', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Pedagogia Învățământului Primar și Preșcolar', cycle: 'Licență', years: [1, 2, 3] },
      { name: 'Psihologie Clinică și Psihoterapie (Master)', cycle: 'Master', years: [1, 2] },
    ],
  },
  {
    faculty: 'Facultatea de Drept',
    shortName: 'Drept',
    specializations: [
      { name: 'Drept (Română)', cycle: 'Licență', years: [1, 2, 3, 4] },
      { name: 'Științe Penale și Criminalistică (Master)', cycle: 'Master', years: [1] },
    ],
  },
];

function findFacultyBySpecialization(specialization: string | null): string {
  if (!specialization) return '';
  const normalized = specialization.trim().toLowerCase();
  const match = UBB_ACADEMIC_CATALOG.find((entry) =>
      entry.specializations.some(
          (spec) => spec.name.toLowerCase() === normalized || spec.name.replace('-', ' ').toLowerCase() === normalized.replace('-', ' ')
      )
  );
  return match?.faculty ?? '';
}

export function ProfilePage() {
  const { user, isAuthenticated, isSubmitting, error, clearError, refreshProfile, updateProfile } =
      useAuth();
  const { savePreferences } = useAcademicPreferences();

  const [selectedFaculty, setSelectedFaculty] = useState<string>(
      () => user?.faculty || findFacultyBySpecialization(user?.specialization ?? null)
  );
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>(
      () => user?.specialization || ''
  );
  const [selectedYear, setSelectedYear] = useState<string>(() =>
      user?.studyYear ? String(user.studyYear) : ''
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    refreshProfile().catch(() => {
      // Folosim datele locale dacă endpoint-ul nu este disponibil
    });
  }, [refreshProfile]);

  useEffect(() => {
    if (!user) return;
    const resolvedFaculty = user.faculty || findFacultyBySpecialization(user.specialization);
    setSelectedFaculty(resolvedFaculty);
    setSelectedSpecialization(user.specialization || '');
    setSelectedYear(user.studyYear ? String(user.studyYear) : '');
  }, [user]);

  const availableSpecializations = useMemo(() => {
    const entry = UBB_ACADEMIC_CATALOG.find((f) => f.faculty === selectedFaculty);
    return entry ? entry.specializations : [];
  }, [selectedFaculty]);

  const currentSpecializationMeta = useMemo(() => {
    return (
        availableSpecializations.find((s) => s.name === selectedSpecialization) ?? null
    );
  }, [availableSpecializations, selectedSpecialization]);

  const availableYears = useMemo(() => {
    if (!currentSpecializationMeta) return [];
    return currentSpecializationMeta.years;
  }, [currentSpecializationMeta]);

  const handleFacultyChange = (nextFaculty: string) => {
    setSelectedFaculty(nextFaculty);
    // Resetăm dropdown-urile dependente la schimbarea facultății
    setSelectedSpecialization('');
    setSelectedYear('');
    setValidationError(null);
    setSavedBanner(null);
    if (error) clearError();
  };

  const handleSpecializationChange = (nextSpecialization: string) => {
    setSelectedSpecialization(nextSpecialization);
    // Verificăm dacă anul selectat anterior mai este valid pentru noua specializare
    const specMeta = availableSpecializations.find((s) => s.name === nextSpecialization);
    if (!specMeta || (selectedYear && !specMeta.years.includes(Number(selectedYear)))) {
      setSelectedYear('');
    }
    setValidationError(null);
    setSavedBanner(null);
    if (error) clearError();
  };

  const handleYearChange = (nextYear: string) => {
    setSelectedYear(nextYear);
    setValidationError(null);
    setSavedBanner(null);
    if (error) clearError();
  };

  const handleReset = () => {
    if (!user) return;
    const resolvedFaculty = user.faculty || findFacultyBySpecialization(user.specialization);
    setSelectedFaculty(resolvedFaculty);
    setSelectedSpecialization(user.specialization || '');
    setSelectedYear(user.studyYear ? String(user.studyYear) : '');
    setValidationError(null);
    setSavedBanner(null);
    if (error) clearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedBanner(null);

    if (!selectedFaculty) {
      setValidationError('Selectează mai întâi facultatea la care studiezi.');
      return;
    }
    if (!selectedSpecialization) {
      setValidationError('Selectează specializarea corespunzătoare facultății alese.');
      return;
    }
    if (!selectedYear) {
      setValidationError('Selectează anul de studiu.');
      return;
    }

    setValidationError(null);
    try {
      await updateProfile({
        faculty: selectedFaculty,
        specialization: selectedSpecialization,
        studyYear: Number(selectedYear),
      });
      savePreferences({
        faculty: selectedFaculty,
        specialization: selectedSpecialization,
        studyYear: Number(selectedYear),
      });
      setSavedBanner('Profilul academic a fost salvat cu succes!');
    } catch {
      // Eroarea serverului este gestionată în hook-ul useAuth
    }
  };

  if (!isAuthenticated || !user) {
    return (
        <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-lg items-center justify-center px-4 py-12">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M20 21a8 8 0 0 0-16 0" />
              </svg>
            </div>
            <h1 className="text-xl font-bold text-slate-900">Configurare Profil Student</h1>
            <p className="mt-2 text-sm text-slate-600">
              Autentifică-te cu adresa ta <span className="font-medium">@stud.ubbcluj.ro</span> pentru
              a-ți configura facultatea, specializarea și anul de studiu.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Autentificare
              </Link>
              <Link
                  to="/signup"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Creează cont nou
              </Link>
            </div>
          </div>
        </div>
    );
  }

  const completionCount = [selectedFaculty, selectedSpecialization, selectedYear].filter(
      Boolean
  ).length;
  const completionPercent = Math.round((completionCount / 3) * 100);

  return (
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Configurare Profil Academic
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Personalizează-ți contul pentru a primi resurse, orare și reduceri relevante
              specializării tale.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Profil completat: <span className="font-bold text-indigo-600">{completionPercent}%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Card stânga: Identitate & Rezumat cont */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-base font-bold text-white uppercase">
                  {user.email.slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {user.email.split('@')[0]}
                  </p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-4">
              <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 capitalize">
                Rol: {user.role === 'student' ? 'Student UBB' : user.role}
              </span>
                <span className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                Email verificat
              </span>
              </div>

              <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <dt className="text-slate-400">Facultate curentă</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {user.faculty || 'Neselectată'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Specializare</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {user.specialization || 'Neselectată'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">An de studiu</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {user.studyYear ? `Anul ${user.studyYear}` : 'Neselectat'}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          {/* Card dreapta: Formular cu dropdown-uri dependente */}
          <section className="lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs sm:p-7">
              <h2 className="text-base font-bold text-slate-900">Date academice UBB</h2>
              <p className="mt-1 text-xs text-slate-500">
                Alege facultatea pentru a încărca specializările disponibile și anii de studiu
                aferenți ciclului.
              </p>

              {(validationError || error) && (
                  <div
                      role="alert"
                      className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700"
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
                    <span>{validationError || error}</span>
                  </div>
              )}

              {savedBanner && (
                  <div
                      role="status"
                      className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800"
                  >
                    <svg
                        className="h-4 w-4 shrink-0 text-emerald-600"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>{savedBanner}</span>
                  </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                {/* Pasul 1: Facultate */}
                <div>
                  <label
                      htmlFor="profile-faculty"
                      className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
                  >
                    <span>1. Facultate *</span>
                    <span className="font-normal text-slate-400">Universitatea Babeș-Bolyai</span>
                  </label>
                  <select
                      id="profile-faculty"
                      value={selectedFaculty}
                      onChange={(e) => handleFacultyChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="">— Selectează facultatea —</option>
                    {UBB_ACADEMIC_CATALOG.map((item) => (
                        <option key={item.faculty} value={item.faculty}>
                          {item.faculty} ({item.shortName})
                        </option>
                    ))}
                  </select>
                </div>

                {/* Pasul 2: Specializare (dependentă de Facultate) */}
                <div>
                  <label
                      htmlFor="profile-specialization"
                      className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
                  >
                    <span>2. Specializare / Program de studiu *</span>
                    {currentSpecializationMeta && (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                      Ciclu: {currentSpecializationMeta.cycle}
                    </span>
                    )}
                  </label>
                  <select
                      id="profile-specialization"
                      value={selectedSpecialization}
                      disabled={!selectedFaculty}
                      onChange={(e) => handleSpecializationChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">
                      {selectedFaculty
                          ? '— Selectează specializarea —'
                          : 'Selectează mai întâi o facultate'}
                    </option>
                    {availableSpecializations.map((spec) => (
                        <option key={spec.name} value={spec.name}>
                          {spec.name}
                        </option>
                    ))}
                  </select>
                </div>

                {/* Pasul 3: An de studiu (dependent de Specializare / Ciclu) */}
                <div>
                  <label
                      htmlFor="profile-study-year"
                      className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"
                  >
                    <span>3. An de studiu *</span>
                    {availableYears.length > 0 && (
                        <span className="font-normal text-slate-400">
                      Durată program: {availableYears.length}{' '}
                          {availableYears.length === 1 ? 'an' : 'ani'}
                    </span>
                    )}
                  </label>
                  <select
                      id="profile-study-year"
                      value={selectedYear}
                      disabled={!selectedSpecialization}
                      onChange={(e) => handleYearChange(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">
                      {selectedSpecialization
                          ? '— Selectează anul de studiu —'
                          : 'Selectează mai întâi specializarea'}
                    </option>
                    {availableYears.map((year) => (
                        <option key={year} value={year}>
                          Anul {year} ({currentSpecializationMeta?.cycle ?? 'Universitar'})
                        </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col-reverse justify-end gap-2.5 border-t border-slate-100 pt-5 sm:flex-row">
                  <button
                      type="button"
                      onClick={handleReset}
                      disabled={isSubmitting}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    Resetează modificările
                  </button>
                  <button
                      type="submit"
                      disabled={isSubmitting}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? 'Se salvează...' : 'Salvează profilul'}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      </main>
  );
}