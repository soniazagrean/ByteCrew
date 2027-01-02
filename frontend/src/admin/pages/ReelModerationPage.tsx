import React, { FormEvent, useState } from 'react';
import { ModeratedReel, ReelModerationAction, ReelModerationView } from '../api/admin.api';
import { formatDateTime, REPORT_REASON_LABELS } from '../components/labels';
import { useModeratedReels, useModerateReel, useWarnAuthor } from '../hooks/useAdmin';

const VIEWS: Array<{ value: ReelModerationView; label: string }> = [
  { value: 'flagged', label: 'Semnalate' },
  { value: 'hidden', label: 'Ascunse' },
  { value: 'removed', label: 'Eliminate' },
  { value: 'all', label: 'Toate' },
];

const STATUS_BADGES: Record<ModeratedReel['status'], { label: string; tone: string }> = {
  visible: { label: 'Vizibil', tone: 'bg-emerald-50 text-emerald-700' },
  hidden: { label: 'Ascuns', tone: 'bg-amber-50 text-amber-700' },
  removed: { label: 'Eliminat', tone: 'bg-rose-50 text-rose-700' },
};

const CONFIRMATIONS: Record<ReelModerationAction, string> = {
  hide: 'Ascunzi reel-ul din feed? Îl poți restabili oricând.',
  remove: 'Elimini reel-ul? Nu va mai fi vizibil pentru studenți.',
  restore: 'Restabilești reel-ul în feed și închizi raportările lui?',
};

const DEFAULT_WARNING =
  'Reel-ul tău a fost raportat de alți studenți și încalcă regulile comunității ByteCrew. Te rugăm să le respecți pe viitor.';

function ModeratedReelCard({ reel }: { reel: ModeratedReel }) {
  const moderate = useModerateReel();
  const warn = useWarnAuthor();
  const [isWarnOpen, setIsWarnOpen] = useState(false);
  const [message, setMessage] = useState(DEFAULT_WARNING);
  const [notice, setNotice] = useState<string | null>(null);

  const status = STATUS_BADGES[reel.status];
  const error = moderate.error ?? warn.error;
  const isBusy = moderate.isPending || warn.isPending;

  const runAction = (action: ReelModerationAction) => {
    if (!window.confirm(CONFIRMATIONS[action])) return;
    setNotice(null);
    moderate.mutate({ reelId: reel.id, action });
  };

  const sendWarning = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    warn.mutate(
      { reelId: reel.id, message: message.trim() },
      {
        onSuccess: () => {
          setIsWarnOpen(false);
          setNotice('Avertismentul a fost trimis autorului.');
        },
      },
    );
  };

  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
      <div className="flex aspect-[9/16] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-900 sm:w-36">
        {reel.videoUrl ? (
          <video
            src={reel.videoUrl}
            poster={reel.thumbnailUrl ?? undefined}
            controls
            muted
            preload="none"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="px-3 text-center text-[11px] text-slate-400">Previzualizare indisponibilă</span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${status.tone}`}>{status.label}</span>
          {reel.reportCount > 0 && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
              {reel.reportCount} {reel.reportCount === 1 ? 'raportare' : 'raportări'}
            </span>
          )}
          <span className="text-slate-400">
            {Math.round(reel.durationSeconds)}s · {reel.commentCount} comentarii · {formatDateTime(reel.createdAt)}
          </span>
        </div>

        <div>
          <p className="line-clamp-3 text-sm font-medium text-slate-900">{reel.caption || 'Reel fără descriere'}</p>
          <p className="mt-1 text-xs text-slate-500">
            Autor: <span className="font-medium text-slate-700">{reel.author.email ?? 'cont șters'}</span>
            {reel.author.warnings > 0 && (
              <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                {reel.author.warnings} {reel.author.warnings === 1 ? 'avertisment' : 'avertismente'} anterioare
              </span>
            )}
          </p>
        </div>

        {reel.openReports.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            {reel.openReports.map((report) => (
              <li key={report.id}>
                <span className="font-semibold text-slate-800">{REPORT_REASON_LABELS[report.reason] ?? report.reason}</span>
                {report.details && <span> — „{report.details}”</span>}
                <span className="ml-1 text-slate-400">({formatDateTime(report.createdAt)})</span>
              </li>
            ))}
          </ul>
        )}

        {error && <p className="text-xs text-rose-600">{error.message}</p>}
        {notice && <p className="text-xs text-emerald-600">{notice}</p>}

        {isWarnOpen ? (
          <form onSubmit={sendWarning} className="space-y-2">
            <textarea
              rows={3}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-label="Mesajul avertismentului"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsWarnOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={isBusy || !message.trim() || !reel.author.email}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
              >
                Trimite avertismentul
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            {reel.status !== 'hidden' && reel.status !== 'removed' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => runAction('hide')}
                className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-40"
              >
                Ascunde
              </button>
            )}
            {reel.status !== 'removed' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => runAction('remove')}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                Elimină
              </button>
            )}
            {(reel.status !== 'visible' || reel.flaggedAt) && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => runAction('restore')}
                className="rounded-lg border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
              >
                {reel.status === 'visible' ? 'Respinge raportările' : 'Restabilește'}
              </button>
            )}
            <button
              type="button"
              disabled={isBusy || !reel.author.email}
              onClick={() => {
                setNotice(null);
                setIsWarnOpen(true);
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Avertizează autorul
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

export function ReelModerationPage() {
  const [view, setView] = useState<ReelModerationView>('flagged');
  const { data: reels = [], isLoading, error } = useModeratedReels(view);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            onClick={() => setView(v.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              view === v.value ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {v.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-500">{reels.length} reels</span>
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error.message}</p>}

      {isLoading ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Se încarcă reels...
        </p>
      ) : reels.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          {view === 'flagged' ? 'Niciun reel semnalat. Comunitatea arată bine!' : 'Niciun reel în această categorie.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {reels.map((reel) => (
            <ModeratedReelCard key={reel.id} reel={reel} />
          ))}
        </ul>
      )}
    </div>
  );
}
