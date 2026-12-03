import React from 'react';

export interface GradeRowState {
  id: string;
  course: string;
  grade: string;
  ects: string;
}

interface GradeEntryTableProps {
  rows: GradeRowState[];
  courseSuggestions: string[];
  onChangeRow: (id: string, field: keyof Omit<GradeRowState, 'id'>, value: string) => void;
  onAddRow: () => void;
  onRemoveRow: (id: string) => void;
  onClearAll: () => void;
}

export function GradeEntryTable({
  rows,
  courseSuggestions,
  onChangeRow,
  onAddRow,
  onRemoveRow,
  onClearAll,
}: GradeEntryTableProps) {
  const getRowValidation = (row: GradeRowState) => {
    const rawGrade = row.grade.trim();
    const rawEcts = row.ects.trim();

    if (rawGrade === '' && rawEcts === '') {
      return { status: 'empty' as const, message: 'Rând gol (ignorat)' };
    }
    if (rawGrade === '' || rawEcts === '') {
      return { status: 'incomplete' as const, message: 'Completează nota și ECTS' };
    }

    const gradeNum = Number(rawGrade);
    const ectsNum = Number(rawEcts);

    if (Number.isNaN(gradeNum) || gradeNum < 1 || gradeNum > 10) {
      return { status: 'invalid' as const, message: 'Notă invalidă (1–10)' };
    }
    if (Number.isNaN(ectsNum) || ectsNum <= 0) {
      return { status: 'invalid' as const, message: 'ECTS trebuie > 0' };
    }
    if (gradeNum < 5) {
      return {
        status: 'failed' as const,
        message: 'Restanță (< 5 → 0 pct în medie)',
      };
    }

    return {
      status: 'valid' as const,
      points: (gradeNum * ectsNum).toFixed(2),
    };
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Tabel Discipline, Note și Credite ECTS
          </h2>
          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {rows.length} {rows.length === 1 ? 'rând' : 'rânduri'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearAll}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Golește tabelul
          </button>
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Adaugă rând
          </button>
        </div>
      </div>

      <datalist id="gpa-fmi-courses-datalist">
        {courseSuggestions.map((course) => (
          <option key={course} value={course} />
        ))}
      </datalist>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="w-10 py-3 pl-5 pr-2">#</th>
              <th className="min-w-[220px] px-3 py-3">Materie (opțional)</th>
              <th className="w-32 px-3 py-3">Notă (1–10)</th>
              <th className="w-32 px-3 py-3">Credite ECTS</th>
              <th className="w-48 px-3 py-3">Status / Puncte</th>
              <th className="w-14 py-3 pl-2 pr-5 text-right">Șterge</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.map((row, index) => {
              const validation = getRowValidation(row);

              return (
                <tr
                  key={row.id}
                  className={`transition-colors ${
                    validation.status === 'empty'
                      ? 'bg-slate-50/40'
                      : validation.status === 'invalid'
                      ? 'bg-red-50/40'
                      : validation.status === 'failed'
                      ? 'bg-amber-50/40'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-2.5 pl-5 pr-2 text-xs font-medium text-slate-400">
                    {index + 1}
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      list="gpa-fmi-courses-datalist"
                      value={row.course}
                      onChange={(e) => onChangeRow(row.id, 'course', e.target.value)}
                      placeholder="ex: Sisteme de Operare"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="10"
                      value={row.grade}
                      onChange={(e) => onChangeRow(row.id, 'grade', e.target.value)}
                      placeholder="1 - 10"
                      aria-label={`Notă rând ${index + 1}`}
                      className={`w-full rounded-xl border px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                        validation.status === 'invalid'
                          ? 'border-red-400 bg-red-50/60 focus:border-red-500'
                          : 'border-slate-200 bg-white focus:border-indigo-500'
                      }`}
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      step="1"
                      min="1"
                      max="30"
                      value={row.ects}
                      onChange={(e) => onChangeRow(row.id, 'ects', e.target.value)}
                      placeholder="ex: 5"
                      aria-label={`Credite ECTS rând ${index + 1}`}
                      className={`w-full rounded-xl border px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                        validation.status === 'invalid'
                          ? 'border-red-400 bg-red-50/60 focus:border-red-500'
                          : 'border-slate-200 bg-white focus:border-indigo-500'
                      }`}
                    />
                  </td>

                  <td className="px-3 py-2.5 text-xs">
                    {validation.status === 'valid' && (
                      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-medium text-emerald-700">
                        {validation.points} pct
                      </span>
                    )}
                    {validation.status === 'failed' && (
                      <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 font-medium text-amber-700">
                        {validation.message}
                      </span>
                    )}
                    {validation.status === 'empty' && (
                      <span className="italic text-slate-400">{validation.message}</span>
                    )}
                    {validation.status === 'incomplete' && (
                      <span className="text-slate-500">{validation.message}</span>
                    )}
                    {validation.status === 'invalid' && (
                      <span className="font-medium text-red-600">{validation.message}</span>
                    )}
                  </td>

                  <td className="py-2.5 pl-2 pr-5 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveRow(row.id)}
                      disabled={rows.length <= 1}
                      aria-label={`Șterge rândul ${index + 1}`}
                      title={rows.length <= 1 ? 'Păstrează cel puțin un rând' : 'Șterge rândul'}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-500">
        <span>
          Formula: <strong>Σ(Notă × ECTS) / ΣECTS</strong> • Rândurile goale sunt ignorate automat.
        </span>
        <button
          type="button"
          onClick={onAddRow}
          className="font-medium text-indigo-600 hover:text-indigo-700"
        >
          + Adaugă încă un rând
        </button>
      </div>
    </div>
  );
}