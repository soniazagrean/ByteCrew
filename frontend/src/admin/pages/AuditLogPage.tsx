import React from 'react';
import { AuditLogEntry } from '../api/admin.api';
import { AUDIT_ACTION_LABELS, formatDateTime, REPORT_REASON_LABELS } from '../components/labels';
import { useAuditLog } from '../hooks/useAdmin';

const TARGET_LABELS: Record<string, string> = { user: 'Utilizator', document: 'Document', reel: 'Reel' };

function describeDetails(entry: AuditLogEntry): string {
  const details = entry.details ?? {};
  const parts: string[] = [];
  if (typeof details.role === 'string') parts.push(`rol nou: ${details.role}`);
  if (typeof details.reason === 'string') parts.push(`motiv: ${REPORT_REASON_LABELS[details.reason] ?? details.reason}`);
  if (typeof details.caption === 'string') parts.push(`„${details.caption}”`);
  if (typeof details.resolvedReports === 'number' && details.resolvedReports > 0) {
    parts.push(`${details.resolvedReports} raportări închise`);
  }
  if (typeof details.message === 'string') parts.push(`mesaj: „${details.message}”`);
  return parts.join(' · ');
}

export function AuditLogPage() {
  const { data: entries = [], isLoading, error } = useAuditLog();

  return (
    <div className="space-y-4">
      {error && <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{error.message}</p>}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Administrator</th>
              <th className="px-4 py-3">Acțiune</th>
              <th className="px-4 py-3">Țintă</th>
              <th className="px-4 py-3">Detalii</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Se încarcă jurnalul...
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Nicio acțiune înregistrată încă.
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const action = AUDIT_ACTION_LABELS[entry.action] ?? { label: entry.action, tone: 'bg-slate-100 text-slate-700' };
                const email = typeof entry.details?.email === 'string' ? entry.details.email : null;
                return (
                  <tr key={entry.id} className="align-top hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-900">{entry.adminEmail ?? 'cont șters'}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${action.tone}`}>
                        {action.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-medium text-slate-800">{TARGET_LABELS[entry.targetType] ?? entry.targetType}</span>{' '}
                      {email ?? <code className="text-[11px] text-slate-400">{entry.targetId.slice(0, 8)}</code>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{describeDetails(entry)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
