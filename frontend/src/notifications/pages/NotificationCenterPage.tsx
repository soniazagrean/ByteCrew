import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { NotificationType, isTypeEnabled } from '../api/notifications.api';
import { useNotifications } from '../hooks/useNotifications';

const TYPE_META: Record<NotificationType, { label: string; desc: string; badge: string }> = {
  announcements: {
    label: 'Anunțuri',
    desc: 'Orare, burse, decizii administrative și anunțuri FMI.',
    badge: 'bg-indigo-50 text-indigo-700',
  },
  events: {
    label: 'Evenimente',
    desc: 'Workshop-uri, hackathoane, conferințe și întâlniri studențești.',
    badge: 'bg-emerald-50 text-emerald-700',
  },
  budget: {
    label: 'Alerte Buget',
    desc: 'Avertizări când te apropii sau depășești limita lunară de cheltuieli.',
    badge: 'bg-amber-50 text-amber-700',
  },
  discounts: {
    label: 'Reduceri',
    desc: 'Oferte și reduceri noi disponibile pentru studenți.',
    badge: 'bg-sky-50 text-sky-700',
  },
  reels: {
    label: 'Reels',
    desc: 'Conținut video scurt și recomandări noi în platformă.',
    badge: 'bg-pink-50 text-pink-700',
  },
};

export function NotificationCenterPage() {
  const {
    notifications,
    unreadCount,
    preferences,
    markAsRead,
    markAllAsRead,
    togglePreference,
  } = useNotifications();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visibleList =
      filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
          <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Notifications Center
          </span>
            <h1 className="text-2xl font-bold text-slate-900">Notificări</h1>
            <p className="mt-1 text-sm text-slate-500">
              Urmărește anunțurile, evenimentele, reducerile, reels-urile și alertele de buget.
            </p>
          </div>

          {unreadCount > 0 && (
              <button
                  type="button"
                  onClick={markAllAsRead}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
              >
                Marchează toate ca citite ({unreadCount})
              </button>
          )}
        </div>

        {/* Preferințe per tip */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Preferințe per tip de notificare</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Activează sau dezactivează tipurile de notificări pe care vrei să le primești.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(TYPE_META) as NotificationType[]).map((type) => {
              const meta = TYPE_META[type];
              const enabled = isTypeEnabled(type, preferences);
              return (
                  <label
                      key={type}
                      className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                          enabled
                              ? 'border-indigo-200 bg-indigo-50/40'
                              : 'border-slate-200 bg-slate-50 opacity-75'
                      }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900">{meta.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{meta.desc}</p>
                    </div>
                    <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => togglePreference(type)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </label>
              );
            })}
          </div>
        </section>

        {/* Filtrare listă */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
              type="button"
              onClick={() => setFilter('all')}
              className={`border-b-2 px-4 py-2 text-xs font-semibold transition ${
                  filter === 'all'
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            Toate ({notifications.length})
          </button>
          <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`border-b-2 px-4 py-2 text-xs font-semibold transition ${
                  filter === 'unread'
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
          >
            Necitite ({unreadCount})
          </button>
        </div>

        {/* Lista de notificări */}
        <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {visibleList.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Nu există notificări pentru filtrul și preferințele selectate.
              </div>
          ) : (
              visibleList.map((item) => {
                const meta = TYPE_META[item.type];
                return (
                    <div
                        key={item.id}
                        className={`flex flex-col justify-between gap-3 px-6 py-4 transition sm:flex-row sm:items-center ${
                            item.read ? 'bg-white' : 'bg-indigo-50/30'
                        }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                          <span className="text-[11px] text-slate-400">{item.createdAt}</span>
                          {!item.read && (
                              <span className="inline-block h-2 w-2 rounded-full bg-indigo-600" />
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                        <p className="text-xs text-slate-600">{item.message}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                            to={item.link}
                            onClick={() => markAsRead(item.id)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Deschide
                        </Link>
                        {!item.read && (
                            <button
                                type="button"
                                onClick={() => markAsRead(item.id)}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                            >
                              Marchează citit
                            </button>
                        )}
                      </div>
                    </div>
                );
              })
          )}
        </section>
      </main>
  );
}