import React, { useState } from 'react';
import { AcademicDocument, ReportReason } from '../../../types/document';
import { useReportDocument } from '../hooks/useDocuments';

interface ReportDocumentDialogProps {
  document: AcademicDocument | null;
  onClose: () => void;
}

const REPORT_REASONS: Array<{
  value: ReportReason;
  label: string;
  description: string;
}> = [
  {
    value: 'INCORRECT_CONTENT',
    label: 'Conținut greșit sau materie nepotrivită',
    description: 'Subiectele, rezolvările sau anul/specializarea nu corespund cu titlul.',
  },
  {
    value: 'LOW_QUALITY',
    label: 'Fișier corupt sau ilizibil',
    description: 'Pagini lipsă, poze neclare sau document gol.',
  },
  {
    value: 'DUPLICATE',
    label: 'Document duplicat',
    description: 'Același material este deja încărcat în catalog.',
  },
  {
    value: 'SPAM_OR_INAPPROPRIATE',
    label: 'Spam sau conținut neadecvat',
    description: 'Reclame, limbaj ofensator sau conținut fără legătură cu facultatea.',
  },
  {
    value: 'COPYRIGHT',
    label: 'Încălcarea drepturilor de autor',
    description: 'Material protejat încărcat fără permisiune.',
  },
  {
    value: 'OTHER',
    label: 'Alt motiv',
    description: 'Specifică mai jos detalii pentru echipa de moderare.',
  },
];

export function ReportDocumentDialog({ document, onClose }: ReportDocumentDialogProps) {
  const [selectedReason, setSelectedReason] = useState<ReportReason>('INCORRECT_CONTENT');
  const [details, setDetails] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);

  const reportMutation = useReportDocument();

  if (!document) return null;

  const handleClose = () => {
    setSelectedReason('INCORRECT_CONTENT');
    setDetails('');
    setIsSubmitted(false);
    reportMutation.reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await reportMutation.mutateAsync({
      doc: document,
      payload: {
        reason: selectedReason,
        details: details.trim() || undefined,
      },
    });
    setIsSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-dialog-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"
                />
              </svg>
            </div>
            <div>
              <h2 id="report-dialog-title" className="text-base font-semibold text-slate-900">
                Raportează documentul
              </h2>
              <p className="line-clamp-1 text-xs text-slate-500">{document.title}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Închide fereastra"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {isSubmitted ? (
          <div className="px-6 py-8 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              Raportarea a fost trimisă
            </h3>
            <p className="mt-1.5 text-sm text-slate-500">
              Documentul a fost adăugat în coada de moderare a administratorilor pentru verificare.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-6 rounded-xl bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-600 transition-colors"
            >
              Înapoi la documente
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Selectează motivul raportării
              </label>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {REPORT_REASONS.map((item) => {
                  const isChecked = selectedReason === item.value;
                  return (
                    <label
                      key={item.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                        isChecked
                          ? 'border-rose-300 bg-rose-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={item.value}
                        checked={isChecked}
                        onChange={() => setSelectedReason(item.value)}
                        className="mt-0.5 accent-rose-600"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-500">{item.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="report-details"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Detalii suplimentare (opțional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Explică pe scurt problema observată (ex: pagina 3 lipsește sau este altă materie)..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={reportMutation.isPending}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
              >
                {reportMutation.isPending ? 'Se trimite...' : 'Trimite raportarea'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}