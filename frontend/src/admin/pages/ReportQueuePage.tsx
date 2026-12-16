import React, { useMemo, useState } from 'react';
import { ContentReport, ReportedContentType } from '../api/admin.api';
import { formatDateTime, REPORT_REASON_LABELS } from '../components/labels';
import { useOpenReports, useReviewReport } from '../hooks/useAdmin';

const FILTERS: Array<{ value: '' | ReportedContentType; label: string }> = [
  { value: '', label: 'Toate' },
  { value: 'document', label: 'Documente' },
  { value: 'reel', label: 'Reels' },
];

export function ReportQueuePage() {
  const { data, isLoading, error } = useOpenReports();
  const review = useReviewReport();
  const [filter, setFilter] = useState<'' | ReportedContentType>('');

  // Cele mai vechi raportări primele, ca să fie tratate în ordinea sosirii
  const reports = useMemo<ContentReport[]>(
    () =>
      [...(data?.documents ?? []), ...(data?.reels ?? [])]
        .filter((r) => !filter || r.type === filter)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [data, filter],
  );

  const resolve = (report: ContentReport, removeContent: boolean) => {
    if (removeContent && !window.confirm('Elimini conținutul raportat? Nu va mai fi vizibil pentru studenți.')) return;
    review.mutate({ type: report.type, reportId: report.id, removeContent });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === f.value ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-500">{reports.length} raportări deschise</span>
      </div>

      {(error || review.error) && (
        <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{(error ?? review.error)?.message}</p>
      )}

      {isLoading ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Se încarcă raportările...
        </p>
      ) : reports.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Nicio raportare deschisă. Totul este în regulă!
        </p>
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => {
            const content = report.type === 'document' ? report.document : report.reel;
            const title =
              report.type === 'document' ? report.document.title : report.reel.caption || 'Reel fără descriere';
            return (
              <li key={`${report.type}-${report.id}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          report.type === 'document' ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700'
                        }`}
                      >
                        {report.type === 'document' ? 'Document' : 'Reel'}
                      </span>
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                        {REPORT_REASON_LABELS[report.reason] ?? report.reason}
                      </span>
                      {content.status !== 'visible' && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                          {content.status === 'hidden' ? 'Ascuns automat' : 'Eliminat'}
                        </span>
                      )}
                      <span className="text-slate-400">{formatDateTime(report.createdAt)}</span>
                    </div>
                    <p className="line-clamp-2 text-sm font-medium text-slate-900">{title}</p>
                    {report.details && <p className="mt-1 text-xs text-slate-600">„{report.details}”</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      disabled={review.isPending}
                      onClick={() => resolve(report, false)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      Respinge
                    </button>
                    <button
                      type="button"
                      disabled={review.isPending || content.status === 'removed'}
                      onClick={() => resolve(report, true)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
                    >
                      Elimină conținutul
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
