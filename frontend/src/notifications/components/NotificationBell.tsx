import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../hooks/useNotifications';

export function NotificationBell() {
    const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const preview = notifications.slice(0, 4);

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                title="Notificări"
                aria-label={`Notificări (${unreadCount} necitite)`}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
            >
                <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-xs font-bold text-slate-900">
              Notificări ({unreadCount} necitite)
            </span>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={markAllAsRead}
                                className="text-[11px] font-semibold text-indigo-600 hover:underline"
                            >
                                Marchează tot
                            </button>
                        )}
                    </div>

                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                        {preview.length === 0 ? (
                            <div className="px-4 py-6 text-center text-xs text-slate-500">
                                Nu ai notificări active.
                            </div>
                        ) : (
                            preview.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => markAsRead(item.id)}
                                    className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-slate-50 ${
                                        item.read ? 'opacity-70' : 'bg-indigo-50/40'
                                    }`}
                                >
                  <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.read ? 'bg-slate-300' : 'bg-indigo-600'
                      }`}
                  />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-slate-900">{item.title}</p>
                                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{item.message}</p>
                                        <p className="mt-1 text-[10px] text-slate-400">{item.createdAt}</p>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>

                    <div className="border-t border-slate-100 px-4 py-2.5 text-center">
                        <Link
                            to="/notifications"
                            onClick={() => setIsOpen(false)}
                            className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                            Vezi toate notificările & preferințe →
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}