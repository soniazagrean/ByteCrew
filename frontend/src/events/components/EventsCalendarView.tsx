import React, { useState, useMemo } from 'react';
import { CampusEvent } from '../api/events.api';
import { EventCard } from './EventCard';

export interface EventsCalendarViewProps {
    events: CampusEvent[];
}

const WEEKDAYS = ['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'];

function toDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function EventsCalendarView({ events }: EventsCalendarViewProps) {
    const [currentMonth, setCurrentMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [activeDayKey, setActiveDayKey] = useState<string | null>(null);

    const eventsByDay = useMemo(() => {
        const map = new Map<string, CampusEvent[]>();
        events.forEach((event) => {
            const key = event.startsAt.slice(0, 10);
            const existing = map.get(key) ?? [];
            existing.push(event);
            map.set(key, existing);
        });
        return map;
    }, [events]);

    const calendarDays = useMemo(() => {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();
        const firstDayOfMonth = new Date(year, month, 1);
        const lastDayOfMonth = new Date(year, month + 1, 0);

        const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
        const totalDays = lastDayOfMonth.getDate();

        const cells: Array<{ date: Date | null; key: string }> = [];
        for (let i = 0; i < startOffset; i++) {
            cells.push({ date: null, key: `empty-start-${i}` });
        }
        for (let day = 1; day <= totalDays; day++) {
            const date = new Date(year, month, day);
            cells.push({ date, key: toDateKey(date) });
        }
        return cells;
    }, [currentMonth]);

    const monthLabel = currentMonth.toLocaleDateString('ro-RO', {
        month: 'long',
        year: 'numeric',
    });

    const selectedDayEvents = activeDayKey ? eventsByDay.get(activeDayKey) ?? [] : [];

    return (
        <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-bold capitalize text-slate-900">
                        {monthLabel}
                    </h2>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() =>
                                setCurrentMonth(
                                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1),
                                )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            ← Luna anterioară
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                setCurrentMonth(
                                    new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1),
                                )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Luna următoare →
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500">
                    {WEEKDAYS.map((day) => (
                        <div key={day} className="py-1.5">
                            {day}
                        </div>
                    ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1.5">
                    {calendarDays.map((cell) => {
                        if (!cell.date) {
                            return <div key={cell.key} className="h-20 rounded-xl bg-slate-50/50" />;
                        }

                        const dayEvents = eventsByDay.get(cell.key) ?? [];
                        const isSelected = activeDayKey === cell.key;
                        const hasEvents = dayEvents.length > 0;

                        return (
                            <button
                                key={cell.key}
                                type="button"
                                onClick={() => setActiveDayKey(isSelected ? null : cell.key)}
                                className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-left transition-all ${
                                    isSelected
                                        ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600'
                                        : hasEvents
                                            ? 'border-indigo-200 bg-white hover:border-indigo-400'
                                            : 'border-slate-100 bg-white text-slate-400 hover:bg-slate-50'
                                }`}
                            >
                <span
                    className={`text-xs font-semibold ${
                        hasEvents ? 'text-slate-900' : 'text-slate-400'
                    }`}
                >
                  {cell.date.getDate()}
                </span>

                                {hasEvents && (
                                    <div className="space-y-1 overflow-hidden">
                                        {dayEvents.slice(0, 2).map((evt) => (
                                            <div
                                                key={evt.id}
                                                className="truncate rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-medium text-white"
                                            >
                                                {evt.title}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {activeDayKey && (
                <div className="space-y-3">
                    <h3 className="text-sm font-bold text-slate-800">
                        Evenimente pe data de {activeDayKey} ({selectedDayEvents.length})
                    </h3>
                    {selectedDayEvents.length > 0 ? (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {selectedDayEvents.map((event) => (
                                <EventCard key={event.id} event={event} />
                            ))}
                        </div>
                    ) : (
                        <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                            Nu există evenimente programate în această zi.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}