import React from 'react';
import { Link } from 'react-router-dom';
import { useBudget } from '../hooks/useBudget';

const MONTHS = [
  'Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
  'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie',
];

export function SpendingAnalyticsPage() {
  const {
    selectedMonth,
    selectedYear,
    setSelectedMonth,
    setSelectedYear,
    totalSpent,
    monthlyLimit,
    categoryBreakdown,
    monthlyTrend,
  } = useBudget();

  const maxTrendValue = Math.max(...monthlyTrend.map((p) => p.total), 1);

  // Calcule pentru graficul Donut (SVG)
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Header + Selector lună */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <Link
                  to="/budget"
                  className="mb-2 inline-flex items-center text-xs font-semibold text-indigo-600 hover:underline"
              >
                ← Înapoi la Buget
              </Link>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Analiză Cheltuieli
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Distribuția pe categorii și evoluția cheltuielilor în ultimele 6 luni
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  aria-label="Selectează luna"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                {MONTHS.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                ))}
              </select>
              <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  aria-label="Selectează anul"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                {[2025, 2026, 2027].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                ))}
              </select>
            </div>
          </div>

          {/* Rezumat rapid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Total cheltuit ({MONTHS[selectedMonth - 1]})
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{totalSpent} RON</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Limită lunară</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{monthlyLimit === null ? 'Nesetată' : `${monthlyLimit} RON`}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Categorii active</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{categoryBreakdown.length}</p>
            </div>
          </div>

          {/* Grafice */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Grafic 1: Pe categorii (Donut SVG) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Cheltuieli pe categorii
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {MONTHS[selectedMonth - 1]} {selectedYear}
              </p>

              {categoryBreakdown.length === 0 ? (
                  <div className="flex h-56 items-center justify-center text-sm text-slate-500">
                    Nu există cheltuieli înregistrate pentru luna selectată.
                  </div>
              ) : (
                  <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
                    <div className="relative h-44 w-44 shrink-0">
                      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
                        <circle
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="transparent"
                            stroke="#e2e8f0"
                            strokeWidth="22"
                        />
                        {categoryBreakdown.map((item) => {
                          const fraction = totalSpent > 0 ? item.amount / totalSpent : 0;
                          const dash = fraction * circumference;
                          const offset = cumulativeOffset;
                          cumulativeOffset += dash;
                          return (
                              <circle
                                  key={item.category}
                                  cx="80"
                                  cy="80"
                                  r={radius}
                                  fill="transparent"
                                  stroke={item.color}
                                  strokeWidth="22"
                                  strokeDasharray={`${dash} ${circumference - dash}`}
                                  strokeDashoffset={-offset}
                              />
                          );
                        })}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[11px] font-medium text-slate-500">Total</span>
                        <span className="text-base font-bold text-slate-900">{totalSpent}</span>
                        <span className="text-[10px] text-slate-400">RON</span>
                      </div>
                    </div>

                    <ul className="w-full space-y-2.5 text-xs">
                      {categoryBreakdown.map((item) => (
                          <li key={item.category} className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                        <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                        />
                              <span className="font-medium text-slate-700">{item.category}</span>
                            </div>
                            <span className="font-semibold text-slate-900">
                        {item.amount} RON ({item.percentage}%)
                      </span>
                          </li>
                      ))}
                    </ul>
                  </div>
              )}
            </section>

            {/* Grafic 2: Trend lunar (Bar Chart) */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Trend cheltuieli (ultimele 6 luni)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Compară totalul lunar până în {MONTHS[selectedMonth - 1]} {selectedYear}
              </p>

              <div className="mt-8 flex h-56 items-end justify-between gap-3">
                {monthlyTrend.map((point) => {
                  const heightPercent =
                      point.total > 0 ? Math.max(Math.round((point.total / maxTrendValue) * 100), 6) : 0;
                  const isSelected =
                      point.month === selectedMonth && point.year === selectedYear;

                  return (
                      <button
                          key={`${point.year}-${point.month}`}
                          type="button"
                          onClick={() => {
                            setSelectedMonth(point.month);
                            setSelectedYear(point.year);
                          }}
                          className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                          title={`${point.label} ${point.year}: ${point.total} RON`}
                      >
                    <span className="text-[10px] font-semibold text-slate-500">
                      {point.total > 0 ? point.total : '—'}
                    </span>
                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                              className={`w-full max-w-[44px] rounded-t-lg transition-all duration-300 ${
                                  isSelected
                                      ? 'bg-indigo-600'
                                      : 'bg-indigo-200 group-hover:bg-indigo-400'
                              }`}
                              style={{ height: `${heightPercent}%` }}
                          />
                        </div>
                        <span
                            className={`text-xs font-medium ${
                                isSelected ? 'font-bold text-indigo-600' : 'text-slate-500'
                            }`}
                        >
                      {point.label}
                    </span>
                      </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>
  );
}