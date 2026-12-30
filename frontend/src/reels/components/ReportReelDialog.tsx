import React, { FormEvent, useState } from 'react';
import {
  CampusReel,
  REEL_REPORT_DETAILS_MAX_LENGTH,
  ReelReportReason,
  ReelsApiError,
  reelsApi,
} from '../api/reels.api';

export interface ReportReelDialogProps {
  reel: CampusReel | null;
  onClose: () => void;
}

export const REEL_REPORT_REASONS: Array<{ value: ReelReportReason; label: string }> = [
  { value: 'spam', label: 'Spam sau reclamă' },
  { value: 'harassment', label: 'Hărțuire sau bullying' },
  { value: 'hate_speech', label: 'Discurs instigator la ură' },
  { value: 'nudity', label: 'Nuditate sau conținut sexual' },
  { value: 'violence', label: 'Violență' },
  { value: 'self_harm', label: 'Auto-vătămare' },
  { value: 'misinformation', label: 'Informații false' },
  { value: 'copyright', label: 'Încălcarea drepturilor de autor' },
  { value: 'other', label: 'Alt motiv' },
];

export function ReportReelDialog({ reel, onClose }: ReportReelDialogProps) {
  const [reason, setReason] = useState<ReelReportReason>('spam');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!reel) return null;

  const needsDetails = reason === 'other' && !details.trim();

  const handleClose = () => {
    setReason('spam');
    setDetails('');
    setIsSubmitted(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (needsDetails || isSubmitting) return;
    if (reel.id.startsWith('demo-')) {
      setError('Raportarea nu este disponibilă pentru reel-urile demo.');
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await reelsApi.reportReel(reel.id, reason, details.trim() || undefined);
      setIsSubmitted(true);
    } catch (err) {
      setError(
        err instanceof ReelsApiError && err.status === 409
          ? 'Ai raportat deja acest reel.'
          : err instanceof Error
            ? err.message
            : 'Raportarea nu a putut fi trimisă.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-reel-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="report-reel-title" className="text-base font-semibold text-slate-900">
              Raportează reel-ul
            </h2>
            <p className="line-clamp-1 text-xs text-slate-500">
              {reel.caption || `@${reel.authorName ?? reel.authorId.slice(0, 8)}`}
            </p>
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
            <h3 className="text-base font-semibold text-slate-900">Raportarea a fost trimisă</h3>
            <p className="mt-1.5 text-sm text-slate-500">
              Mulțumim! Echipa de moderare va verifica reel-ul cât mai curând.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-6 rounded-xl bg-slate-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-600"
            >
              Înapoi la reels
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
            <div className="grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
              {REEL_REPORT_REASONS.map((item) => (
                <label
                  key={item.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-colors ${
                    reason === item.value ? 'border-rose-300 bg-rose-50/50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="reel-report-reason"
                    value={item.value}
                    checked={reason === item.value}
                    onChange={() => setReason(item.value)}
                    className="accent-rose-600"
                  />
                  <span className="font-medium text-slate-900">{item.label}</span>
                </label>
              ))}
            </div>

            <div>
              <label htmlFor="reel-report-details" className="mb-1.5 block text-xs font-medium text-slate-700">
                Detalii {reason === 'other' ? '(obligatoriu)' : '(opțional)'}
              </label>
              <textarea
                id="reel-report-details"
                rows={3}
                maxLength={REEL_REPORT_DETAILS_MAX_LENGTH}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Spune-ne pe scurt ce nu este în regulă cu acest reel..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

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
                disabled={needsDetails || isSubmitting}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {isSubmitting ? 'Se trimite...' : 'Trimite raportarea'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
