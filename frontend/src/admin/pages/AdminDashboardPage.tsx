import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminUsers, useOpenReports } from '../hooks/useAdmin';
import { AuditLogPage } from './AuditLogPage';
import { ReelModerationPage } from './ReelModerationPage';
import { ReportQueuePage } from './ReportQueuePage';
import { UserTablePage } from './UserTablePage';

const TABS = [
  { id: 'users', label: 'Utilizatori', Page: UserTablePage },
  { id: 'reports', label: 'Raportări', Page: ReportQueuePage },
  { id: 'reels', label: 'Moderare Reels', Page: ReelModerationPage },
  { id: 'audit', label: 'Jurnal de audit', Page: AuditLogPage },
] as const;

export function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: users = [] } = useAdminUsers();
  const { data: reports } = useOpenReports();

  const activeTab = TABS.find((t) => t.id === searchParams.get('tab')) ?? TABS[0];
  const openReports = (reports?.documents.length ?? 0) + (reports?.reels.length ?? 0);

  const stats = [
    { label: 'Utilizatori', value: users.length },
    { label: 'Administratori', value: users.filter((u) => u.role === 'admin').length },
    { label: 'Conturi blocate', value: users.filter((u) => u.bannedAt).length },
    { label: 'Raportări deschise', value: openReports, highlight: openReports > 0 },
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Panou de administrare</h1>
          <p className="mt-1 text-sm text-slate-500">
            Gestionează utilizatorii, verifică raportările, moderează reels și urmărește acțiunile administratorilor.
          </p>
        </div>
        <Link
          to="/admin/scraper-sources"
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Surse de anunțuri →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{stat.label}</p>
            <p className={`mt-1 text-2xl font-bold ${stat.highlight ? 'text-rose-600' : 'text-slate-900'}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSearchParams({ tab: tab.id })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab.id === activeTab.id
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
            {tab.id === 'reports' && openReports > 0 && (
              <span className="ml-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {openReports}
              </span>
            )}
          </button>
        ))}
      </div>

      <activeTab.Page />
    </main>
  );
}
