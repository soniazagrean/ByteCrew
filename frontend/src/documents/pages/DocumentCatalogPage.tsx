import React, { useState } from 'react';
import { AcademicDocument } from '../../../types/document';
import {
  useDocuments,
  useDownloadDocument,
  useFavoriteDocuments,
  useRateDocument,
  useToggleFavorite,
} from '../hooks/useDocuments';
import { UploadModal } from './UploadModal';
import { DocumentCard } from '../components/DocumentCard';
import { ReportDocumentDialog } from '../components/ReportDocumentDialog';
import {
  UBB_FMI_SPECIALIZATIONS,
  UBB_FMI_SEMESTERS,
  getYearsForSpecialization,
} from '../constants/fmiCatalogData';
import { useAcademicPreferences } from '../../preferences';

export function DocumentCatalogPage() {
  const { preferences, hasPreferences } = useAcademicPreferences();

  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');
  const [search, setSearch] = useState('');
  const defaultSpecialization = (UBB_FMI_SPECIALIZATIONS as readonly string[]).includes(
      preferences.specialization
  )
      ? preferences.specialization
      : '';

  const [specialization, setSpecialization] = useState<string>(defaultSpecialization);
  const [year, setYear] = useState<number | ''>(() => {
    if (!preferences.studyYear) return '';
    return getYearsForSpecialization(defaultSpecialization).includes(preferences.studyYear)
        ? preferences.studyYear
        : '';
  });
  const [semester, setSemester] = useState<number | ''>('');
  const [fileType, setFileType] = useState<'pdf' | 'docx' | ''>('');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [reportingDoc, setReportingDoc] = useState<AcademicDocument | null>(null);

  const availableYears = getYearsForSpecialization(specialization);
  const filters = { search, specialization, year, semester, fileType };

  const { data: documents = [], isLoading } = useDocuments(filters);
  const { data: favoriteDocuments = [], isLoading: isLoadingFavorites } = useFavoriteDocuments();
  const { mutate: downloadDoc, downloadingId } = useDownloadDocument();
  const toggleFavoriteMutation = useToggleFavorite();
  const rateDocumentMutation = useRateDocument();

  const displayedDocuments =
      activeTab === 'favorites'
          ? favoriteDocuments.filter((doc) => {
            if (specialization && doc.specialization !== specialization) return false;
            if (year !== '' && doc.year !== Number(year)) return false;
            if (semester !== '' && doc.semester !== Number(semester)) return false;
            if (fileType && doc.fileType !== fileType) return false;
            if (search.trim()) {
              const q = search.toLowerCase().trim();
              return (
                  doc.title.toLowerCase().includes(q) ||
                  doc.course.toLowerCase().includes(q) ||
                  doc.tags.some((t) => t.toLowerCase().includes(q))
              );
            }
            return true;
          })
          : documents;

  const isCurrentLoading = activeTab === 'favorites' ? isLoadingFavorites : isLoading;

  const hasActiveFilters = Boolean(
      search || specialization || year !== '' || semester !== '' || fileType
  );

  const resetFilters = () => {
    setSearch('');
    setSpecialization('');
    setYear('');
    setSemester('');
    setFileType('');
  };

  return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              UBB Cluj • Facultatea de Matematică și Informatică
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Resurse & Examene FMI</h1>
            <p className="mt-1 text-sm text-slate-500">
              Subiecte din sesiune, teste practice, cursuri sintetizate și rezolvări pe specializări
            </p>
          </div>

          <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Încarcă document
          </button>
        </div>

        {hasPreferences && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-2 text-xs text-indigo-800">
          <span>
            Filtre implicite active din profil:{' '}
            <strong>
              {[
                preferences.specialization,
                preferences.studyYear ? `Anul ${preferences.studyYear}` : null,
              ]
                  .filter(Boolean)
                  .join(' • ') || preferences.faculty}
            </strong>
          </span>
              {hasActiveFilters && (
                  <button
                      type="button"
                      onClick={resetFilters}
                      className="font-semibold text-indigo-700 hover:underline"
                  >
                    Arată toate documentele
                  </button>
              )}
            </div>
        )}

        {/* Tab-uri Catalog / Favorite */}
        <div className="mb-5 flex items-center gap-2 border-b border-slate-200">
          <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === 'all'
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            Toate documentele
          </button>

          <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  activeTab === 'favorites'
                      ? 'border-rose-600 text-rose-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            <svg
                className={`h-4 w-4 ${activeTab === 'favorites' ? 'fill-rose-500' : 'fill-none'}`}
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
            >
              <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
            Favorite
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
            {favoriteDocuments.length}
          </span>
          </button>
        </div>

        {/* Filtre */}
        <div className="mb-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="relative">
            <svg
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
            >
              <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
              />
            </svg>
            <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Caută după titlu, materie (ex: Sisteme de Operare, MAP, ML) sau tag (#examen)..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <select
                value={specialization}
                onChange={(e) => {
                  const nextSpec = e.target.value;
                  setSpecialization(nextSpec);
                  if (year !== '' && !getYearsForSpecialization(nextSpec).includes(Number(year))) {
                    setYear('');
                  }
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Toate specializările FMI</option>
              {UBB_FMI_SPECIALIZATIONS.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
              ))}
            </select>

            <select
                value={year}
                onChange={(e) => setYear(e.target.value ? Number(e.target.value) : '')}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Toți anii</option>
              {availableYears.map((y) => (
                  <option key={y} value={y}>
                    Anul {y}
                  </option>
              ))}
            </select>

            <select
                value={semester}
                onChange={(e) => setSemester(e.target.value ? Number(e.target.value) : '')}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Ambele semestre</option>
              {UBB_FMI_SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    Semestrul {s}
                  </option>
              ))}
            </select>

            <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as 'pdf' | 'docx' | '')}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Orice format (PDF / DOCX)</option>
              <option value="pdf">Doar PDF</option>
              <option value="docx">Doar DOCX</option>
            </select>

            {hasActiveFilters ? (
                <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors"
                >
                  Resetează filtrele
                </button>
            ) : (
                <div className="flex items-center justify-center rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  {displayedDocuments.length}{' '}
                  {displayedDocuments.length === 1 ? 'document' : 'documente'}
                </div>
            )}
          </div>
        </div>

        {/* Listă carduri */}
        {isCurrentLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                      key={n}
                      className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="mb-3 h-4 w-20 rounded bg-slate-200" />
                    <div className="mb-2 h-5 w-3/4 rounded bg-slate-200" />
                    <div className="mb-6 h-4 w-1/2 rounded bg-slate-200" />
                    <div className="mt-auto h-9 w-full rounded-xl bg-slate-100" />
                  </div>
              ))}
            </div>
        ) : displayedDocuments.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {activeTab === 'favorites'
                    ? 'Nu ai niciun document salvat la favorite'
                    : 'Nu am găsit niciun document'}
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                {activeTab === 'favorites'
                    ? 'Apasă pe iconița inimă din colțul oricărui document pentru a-l salva aici și a-l accesa rapid în sesiune.'
                    : 'Nu există materiale care să corespundă filtrelor selectate. Poți reseta căutarea sau poți încărca un material nou.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {activeTab === 'favorites' ? (
                    <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                      Explorează toate documentele
                    </button>
                ) : (
                    <>
                      {hasActiveFilters && (
                          <button
                              type="button"
                              onClick={resetFilters}
                              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Resetează filtrele
                          </button>
                      )}
                      <button
                          type="button"
                          onClick={() => setIsUploadOpen(true)}
                          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                      >
                        Încarcă tu primul document
                      </button>
                    </>
                )}
              </div>
            </div>
        ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {displayedDocuments.map((doc) => (
                  <DocumentCard
                      key={doc.id}
                      document={doc}
                      isDownloading={downloadingId === doc.id}
                      onDownload={(d) => downloadDoc(d)}
                      onToggleFavorite={(d) =>
                          toggleFavoriteMutation.mutate({
                            documentId: d.id,
                            nextFavorite: !d.isFavorite,
                          })
                      }
                      onRate={(d, rating) => rateDocumentMutation.mutate({ doc: d, rating })}
                      onReport={(d) => setReportingDoc(d)}
                  />
              ))}
            </div>
        )}

        <UploadModal
            isOpen={isUploadOpen}
            onClose={() => setIsUploadOpen(false)}
            defaultFilters={{ specialization, year, semester }}
        />

        <ReportDocumentDialog
            document={reportingDoc}
            onClose={() => setReportingDoc(null)}
        />
      </div>
  );
}