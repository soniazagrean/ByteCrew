import React, { useState } from 'react';
import { useEvents } from '../hooks/useEvents';
import { EventTypeValue } from '../api/events.api';
import { EventCard } from '../components/EventCard';
import { EventsCalendarView } from '../components/EventsCalendarView';
import { useAcademicPreferences } from '../../preferences';

type ViewMode = 'list' | 'calendar';

const TYPE_FILTERS: Array<{ value: EventTypeValue | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Toate' },
  { value: 'EVENT', label: 'Evenimente' },
  { value: 'HACKATHON', label: 'Hackathoane' },
  { value: 'SOCIAL_GATHERING', label: 'Social' },
  { value: 'WORKSHOP', label: 'Workshop' },
  { value: 'CONFERENCE', label: 'Conferințe' },
];

export function EventsBoardPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const { preferences, hasPreferences } = useAcademicPreferences();
  const [onlyMyProfile, setOnlyMyProfile] = useState<boolean>(false);

  const {
    events,
    isLoading,
    selectedType,
    setSelectedType,
    selectedDate,
    setSelectedDate,
    search,
    setSearch,
  } = useEvents();

  const visibleEvents =
      onlyMyProfile && hasPreferences
          ? events.filter((event) => {
            const haystack = JSON.stringify(event).toLowerCase();
            const tokens = [preferences.faculty, preferences.specialization]
                .filter(Boolean)
                .map((t) => t.toLowerCase());
            return tokens.length === 0 || tokens.some((t) => haystack.includes(t));
          })
          : events;

  return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
            <span className="mb-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600">
              Campus & Comunitate Studențească
            </span>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Evenimente & Hackathoane
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Descoperă evenimentele viitoare din campus și planifică-ți participarea
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === 'list'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Listă
              </button>
              <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === 'calendar'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                  }`}
              >
                Calendar
              </button>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-1.5">
              {TYPE_FILTERS.map((item) => (
                  <button
                      key={item.value}
                      type="button"
                      onClick={() => setSelectedType(item.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          selectedType === item.value
                              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                              : 'text-slate-600 hover:bg-slate-100'
                      }`}
                  >
                    {item.label}
                  </button>
              ))}
              {hasPreferences && (
                  <button
                      type="button"
                      onClick={() => setOnlyMyProfile((prev) => !prev)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          onlyMyProfile
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    {onlyMyProfile ? 'Profilul meu' : 'Toate profilurile'}
                  </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Caută eveniment..."
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
              <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
              />
              {(selectedDate || search || onlyMyProfile) && (
                  <button
                      type="button"
                      onClick={() => {
                        setSelectedDate('');
                        setSearch('');
                        setOnlyMyProfile(false);
                      }}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Resetează
                  </button>
              )}
            </div>
          </div>

          {isLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {[1, 2].map((n) => (
                    <div
                        key={n}
                        className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    />
                ))}
              </div>
          ) : viewMode === 'list' ? (
              visibleEvents.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {visibleEvents.map((event) => (
                        <EventCard key={event.id} event={event} />
                    ))}
                  </div>
              ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      Nu există evenimente viitoare pentru filtrele selectate.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Încearcă să resetezi data sau să alegi o altă categorie.
                    </p>
                  </div>
              )
          ) : (
              <EventsCalendarView events={visibleEvents} />
          )}
        </div>
      </div>
  );
}