import React from 'react';
import { AcademicDocument } from '../../../types/document';
import { StarRating } from './StarRating';

interface DocumentCardProps {
  document: AcademicDocument;
  isDownloading: boolean;
  onDownload: (doc: AcademicDocument) => void;
  onToggleFavorite: (doc: AcademicDocument) => void;
  onRate: (doc: AcademicDocument, rating: number) => void;
  onReport: (doc: AcademicDocument) => void;
}

export function DocumentCard({
  document: doc,
  isDownloading,
  onDownload,
  onToggleFavorite,
  onRate,
  onReport,
}: DocumentCardProps) {
  const isPdf = doc.fileType === 'pdf';
  const isFavorite = Boolean(doc.isFavorite);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleDateString('ro-RO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold uppercase ${
                isPdf
                  ? 'border border-rose-200 bg-rose-50 text-rose-700'
                  : 'border border-sky-200 bg-sky-50 text-sky-700'
              }`}
            >
              {doc.fileType}
            </span>
            <span className="text-xs text-slate-400">
              An {doc.year} • Sem {doc.semester} • {formatBytes(doc.sizeBytes)}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(doc)}
              aria-label={isFavorite ? 'Elimină de la favorite' : 'Adaugă la favorite'}
              title={isFavorite ? 'Elimină de la favorite' : 'Salvează la favorite'}
              className={`rounded-lg p-1.5 transition-colors ${
                isFavorite
                  ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-rose-500'
              }`}
            >
              <svg
                className={`h-4 w-4 ${isFavorite ? 'fill-rose-500' : 'fill-none'}`}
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
            </button>

            <button
              type="button"
              onClick={() => onReport(doc)}
              aria-label="Raportează documentul"
              title="Raportează documentul"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 transition-colors"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"
                />
              </svg>
            </button>
          </div>
        </div>

        <h3 className="line-clamp-2 text-base font-semibold text-slate-900">{doc.title}</h3>
        <p className="mt-1 text-sm font-medium text-indigo-600">{doc.course}</p>
        <p className="text-xs text-slate-500">{doc.specialization}</p>

        <div className="mt-3">
          <StarRating
            averageRating={doc.averageRating}
            ratingCount={doc.ratingCount}
            userRating={doc.userRating}
            onRate={(rating) => onRate(doc, rating)}
          />
        </div>

        {doc.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {doc.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
        <div className="text-xs text-slate-400">
          <span>{formatDate(doc.createdAt)}</span>
          <span className="mx-1.5">•</span>
          <span>{doc.downloadCount} descărcări</span>
        </div>

        <button
          type="button"
          disabled={isDownloading}
          onClick={() => onDownload(doc)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-600 disabled:opacity-50 transition-colors"
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          {isDownloading ? 'Se descarcă...' : 'Descarcă'}
        </button>
      </div>
    </div>
  );
}