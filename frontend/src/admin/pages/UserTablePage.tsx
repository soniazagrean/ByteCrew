import React, { useMemo, useState } from 'react';
import { useAuth } from '../../auth';
import { AdminUser, AdminUserRole } from '../api/admin.api';
import { formatDateTime } from '../components/labels';
import { useAdminUsers, useSetUserBanned, useSetUserRole } from '../hooks/useAdmin';

export function UserTablePage() {
  const { user: currentUser } = useAuth();
  const { data: users = [], isLoading, error } = useAdminUsers();
  const setBanned = useSetUserBanned();
  const setRole = useSetUserRole();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | AdminUserRole>('');

  const visibleUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter(
      (u) => (!term || u.email.toLowerCase().includes(term)) && (!roleFilter || u.role === roleFilter),
    );
  }, [users, search, roleFilter]);

  const actionError = setBanned.error ?? setRole.error;

  const toggleBan = (target: AdminUser) => {
    const banned = !target.bannedAt;
    if (banned && !window.confirm(`Blochezi contul ${target.email}? Utilizatorul va fi deconectat.`)) return;
    setBanned.mutate({ userId: target.id, banned });
  };

  const changeRole = (target: AdminUser, role: AdminUserRole) => {
    if (!window.confirm(`Schimbi rolul lui ${target.email} în „${role}”?`)) return;
    setRole.mutate({ userId: target.id, role });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Caută după email..."
          className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as '' | AdminUserRole)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Toate rolurile</option>
          <option value="student">Studenți</option>
          <option value="admin">Administratori</option>
        </select>
        <span className="ml-auto text-xs text-slate-500">{visibleUsers.length} utilizatori</span>
      </div>

      {(error || actionError) && (
        <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-700">{(error ?? actionError)?.message}</p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Utilizator</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Stare</th>
              <th className="px-4 py-3">Înregistrat</th>
              <th className="px-4 py-3 text-right">Acțiuni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Se încarcă utilizatorii...
                </td>
              </tr>
            ) : visibleUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Niciun utilizator găsit.
                </td>
              </tr>
            ) : (
              visibleUsers.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {u.email}
                      {isSelf && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-700">Tu</span>}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={isSelf || setRole.isPending}
                        onChange={(e) => changeRole(u, e.target.value as AdminUserRole)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs disabled:opacity-60"
                      >
                        <option value="student">student</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {u.bannedAt ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
                          Blocat din {new Date(u.bannedAt).toLocaleDateString('ro-RO')}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Activ
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={isSelf || setBanned.isPending}
                        onClick={() => toggleBan(u)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                          u.bannedAt
                            ? 'border border-slate-200 text-slate-700 hover:bg-slate-100'
                            : 'bg-rose-600 text-white hover:bg-rose-700'
                        }`}
                      >
                        {u.bannedAt ? 'Deblochează' : 'Blochează'}
                      </button>
                    </td>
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
