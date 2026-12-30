import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AcademicDocument } from '../../../types/document';
import {
  useDownloadDocument,
  useFavoriteDocuments,
  useRateDocument,
  useToggleFavorite,
} from '../hooks/useDocuments';
import { DocumentCard } from '../components/DocumentCard';
import { ReportDocumentDialog } from '../components/ReportDocumentDialog';

export function FavoritesPage() {
  const [reportingDoc, setReportingDoc] = useState<AcademicDocument | null>(null);
  const { data: favorites = [], isLoading } = useFavoriteDocuments();
  const { mutate: downloadDoc, downloadingId } = useDownloadDocument();
  const toggleFavoriteMutation = useToggleFavorite();
  const rateDocumentMutation = useRateDocument();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Documente Favorite</h1>
          <p className="mt-1 text-sm text-slate-500">
            Materialele pe care le-ai salvat pentru acces rapid în sesiune
          </p>
        </div>

        <Link
          to="/documents"
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          ← Înapoi la catalog
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h3 className="text-base font-semibold text-slate-900">
            Lista ta de favorite este goală
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Apasă pe inimioara de pe orice document din catalog pentru a-l salva aici.
          </p>
          <Link
            to="/documents"
            className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Vezi documentele
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {favorites.map((doc) => (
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

      <ReportDocumentDialog
        document={reportingDoc}
        onClose={() => setReportingDoc(null)}
      />
    </div>
  );
}