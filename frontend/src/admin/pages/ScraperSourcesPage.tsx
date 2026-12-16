import React, { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  adminErrorMessage,
  CreateScraperSourcePayload,
  DEFAULT_SELECTORS,
  ScraperSelectors,
  ScraperSource,
} from '../api/admin.api';
import { useScraperSources } from '../hooks/useScraperSources';

const SELECTOR_FIELDS: { key: keyof ScraperSelectors; label: string }[] = [
  { key: 'container', label: 'Container anunț' },
  { key: 'title', label: 'Titlu (link)' },
  { key: 'date', label: 'Dată' },
  { key: 'description', label: 'Descriere' },
  { key: 'image', label: 'Imagine' },
  { key: 'nextPage', label: 'Link pagina următoare' },
];

const EMPTY_FORM: CreateScraperSourcePayload = {
  name: '',
  faculty: '',
  url: '',
  maxPages: 3,
  selectors: { ...DEFAULT_SELECTORS },
};

export function formatRunTime(value: string | null): string {
  if (!value) return 'Niciodată';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ro-RO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function runSummary(source: Pick<ScraperSource, 'lastRunFound' | 'lastRunCreated' | 'lastRunUpdated'>): string {
  if (source.lastRunFound === null) return '';
  const parts = [`${source.lastRunFound} găsite`, `${source.lastRunCreated ?? 0} noi`, `${source.lastRunUpdated ?? 0} actualizate`];
  return parts.join(' · ');
}

function StatusBadge({ source }: { source: ScraperSource }) {
  const status = source.isRunning ? 'running' : source.lastRunStatus;
  const styles = {
    running: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    failed: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    never: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  };
  const labels = {
    running: 'Rulează...',
    success: 'Reușită',
    failed: 'Eșuată',
    never: 'Nerulată',
  };
  const key = status ?? 'never';

  return (
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[key]}`}>
        {key === 'running' && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" />
        )}
        {labels[key]}
      </span>
  );
}

function EnabledSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
      <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 ${
              checked ? 'bg-indigo-600' : 'bg-slate-300'
          }`}
      >
        <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                checked ? 'translate-x-5' : 'translate-x-0.5'
            }`}
        />
      </button>
  );
}

function SourceCard({
  source,
  busy,
  onToggle,
  onRun,
}: {
  source: ScraperSource;
  busy: boolean;
  onToggle: (enabled: boolean) => void;
  onRun: () => void;
}) {
  const summary = runSummary(source);

  return (
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">{source.name}</h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{source.faculty}</span>
              {!source.enabled && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">Dezactivată</span>
              )}
            </div>
            <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 block truncate text-sm text-indigo-600 hover:text-indigo-700"
            >
              {source.url}
            </a>
            <p className="mt-1 text-xs text-slate-400">
              Id: {source.id} · maxim {source.maxPages} {source.maxPages === 1 ? 'pagină' : 'pagini'} pe rulare
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-600">{source.enabled ? 'Activă' : 'Inactivă'}</span>
            <EnabledSwitch
                checked={source.enabled}
                disabled={busy}
                onChange={onToggle}
                label={source.enabled ? `Dezactivează ${source.name}` : `Activează ${source.name}`}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Ultima rulare:</span>
              <span className="font-medium text-slate-800">{formatRunTime(source.lastRunAt)}</span>
              <StatusBadge source={source} />
            </div>
            {summary && source.lastRunStatus === 'success' && !source.isRunning && (
                <p className="text-xs text-slate-500">{summary}</p>
            )}
            {source.lastRunStatus === 'failed' && source.lastRunError && !source.isRunning && (
                <p className="max-w-xl break-words text-xs text-rose-600">{source.lastRunError}</p>
            )}
          </div>

          <button
              type="button"
              onClick={onRun}
              disabled={busy || source.isRunning}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-indigo-200 hover:text-indigo-700 disabled:opacity-60"
          >
            {source.isRunning ? 'Rulează...' : 'Rulează acum'}
          </button>
        </div>
      </article>
  );
}

function AddSourceForm({
  onCreate,
  onCancel,
}: {
  onCreate: (payload: CreateScraperSourcePayload) => Promise<unknown>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<CreateScraperSourcePayload>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setField = <K extends keyof CreateScraperSourcePayload>(key: K, value: CreateScraperSourcePayload[K]) =>
      setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      await onCreate({
        ...form,
        name: form.name.trim(),
        faculty: form.faculty.trim(),
        url: form.url.trim(),
      });
      setForm(EMPTY_FORM);
      onCancel();
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
      'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100';

  return (
      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Sursă nouă</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Nume
            <input
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder="Anunțuri studenți FSEGA"
                className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Facultate
            <input
                required
                maxLength={100}
                value={form.faculty}
                onChange={(event) => setField('faculty', event.target.value)}
                placeholder="FSEGA"
                className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Link pagină de anunțuri
            <input
                required
                type="url"
                value={form.url}
                onChange={(event) => setField('url', event.target.value)}
                placeholder="https://..."
                className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Pagini citite pe rulare
            <input
                required
                type="number"
                min={1}
                max={10}
                value={form.maxPages}
                onChange={(event) => setField('maxPages', Number(event.target.value))}
                className={inputClass}
            />
          </label>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-slate-900">Selectoare CSS</legend>
          <p className="text-xs text-slate-500">
            Arată unde se află fiecare informație în pagină. Valorile completate funcționează pentru pagina de anunțuri FMI;
            pentru alte site-uri, verifică-le cu Inspect în browser.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SELECTOR_FIELDS.map((field) => (
                <label key={field.key} className="block text-xs font-medium text-slate-600">
                  {field.label}
                  <input
                      required
                      maxLength={200}
                      value={form.selectors[field.key]}
                      onChange={(event) =>
                          setField('selectors', { ...form.selectors, [field.key]: event.target.value })
                      }
                      className={`${inputClass} font-mono text-xs`}
                  />
                </label>
            ))}
          </div>
        </fieldset>

        {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </p>
        )}

        <div className="flex justify-end gap-2">
          <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Renunță
          </button>
          <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSaving ? 'Se salvează...' : 'Adaugă sursa'}
          </button>
        </div>
      </form>
  );
}

export function ScraperSourcesPage() {
  const scraper = useScraperSources();
  const [isAdding, setIsAdding] = useState(false);

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600">
                Admin
              </span>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Surse de anunțuri</h1>
              <p className="mt-1 text-sm text-slate-500">
                Paginile de pe care se preiau automat anunțurile afișate în feed.
              </p>
            </div>
            {scraper.access === 'ok' && !scraper.isLoading && !isAdding && (
                <button
                    type="button"
                    onClick={() => setIsAdding(true)}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  Adaugă sursă
                </button>
            )}
          </div>

          {scraper.actionError && (
              <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                <span>{scraper.actionError}</span>
                <button
                    type="button"
                    onClick={scraper.clearActionError}
                    className="text-xs font-semibold text-rose-700 hover:text-rose-900"
                >
                  Închide
                </button>
              </div>
          )}

          {isAdding && <AddSourceForm onCreate={scraper.create} onCancel={() => setIsAdding(false)} />}

          {scraper.isLoading ? (
              <div className="space-y-4" role="status" aria-label="Se încarcă sursele">
                {[1, 2].map((skeleton) => (
                    <div key={skeleton} className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
                ))}
              </div>
          ) : scraper.access === 'unauthorized' ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">Autentifică-te ca administrator.</p>
                <Link
                    to="/login"
                    className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Autentificare
                </Link>
              </div>
          ) : scraper.access === 'forbidden' ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">Doar administratorii au acces la această pagină.</p>
              </div>
          ) : scraper.loadError ? (
              <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">{scraper.loadError}</p>
                <button
                    type="button"
                    onClick={() => void scraper.reload()}
                    className="mt-4 inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
                >
                  Reîncearcă
                </button>
              </div>
          ) : scraper.sources.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">Nu există nicio sursă configurată.</p>
                <p className="mt-1 text-sm text-slate-500">Adaugă prima pagină de anunțuri de urmărit.</p>
              </div>
          ) : (
              <div className="space-y-4">
                {scraper.sources.map((source) => (
                    <SourceCard
                        key={source.id}
                        source={source}
                        busy={scraper.isBusy(source.id)}
                        onToggle={(enabled) => void scraper.setEnabled(source, enabled)}
                        onRun={() => void scraper.run(source)}
                    />
                ))}
              </div>
          )}
        </div>
      </div>
  );
}
