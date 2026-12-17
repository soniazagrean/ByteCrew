import React, { useMemo, useState } from 'react';
import { GpaCalculationResult, GpaEntry, GpaSemester } from '../../../types/gpa';
import {
  useDeleteGpaSemester,
  useExportGpa,
  useGpaCalculation,
  useGpaOverview,
  useSaveGpaSemester,
} from '../hooks/useGpa';
import { GradeEntryTable, GradeRowState } from '../components/GradeEntryTable';
import {
  UBB_FMI_SEMESTERS,
  UBB_FMI_SPECIALIZATIONS,
  getCoursesForSelection,
  getYearsForSpecialization,
} from '../../documents/constants/fmiCatalogData';

function createEmptyRow(course = '', ects = ''): GradeRowState {
  return {
    id: crypto.randomUUID(),
    course,
    grade: '',
    ects,
  };
}

/**
 * Fallback local identic cu gpa-calculation.util.ts din backend:
 * folosit cât timp debouncing-ul sau serverul backend nu au răspuns încă.
 */
function computeLocalFallback(entries: GpaEntry[]): GpaCalculationResult {
  let weightedSum = 0;
  let totalCredits = 0;
  let earnedCredits = 0;

  for (const entry of entries) {
    if (entry.grade === null || entry.ects === null) continue;
    if (entry.grade < 1 || entry.grade > 10 || entry.ects <= 0) continue;

    const effectiveGrade = entry.grade < 5 ? 0 : entry.grade;
    weightedSum += effectiveGrade * entry.ects;
    totalCredits += entry.ects;
    if (entry.grade >= 5) {
      earnedCredits += entry.ects;
    }
  }

  return {
    gpa: totalCredits > 0 ? Number((weightedSum / totalCredits).toFixed(2)) : null,
    totalCredits,
    earnedCredits,
  };
}

export function GpaCalculatorPage() {
  const accessToken =
    typeof window !== 'undefined'
      ? localStorage.getItem('access_token') || localStorage.getItem('token')
      : null;

  const [specialization, setSpecialization] = useState<string>(UBB_FMI_SPECIALIZATIONS[0]);
  const [studyYear, setStudyYear] = useState<number>(1);
  const [semester, setSemester] = useState<number>(1);

  const [rows, setRows] = useState<GradeRowState[]>([
    createEmptyRow('Fundamentele Programării', '6'),
    createEmptyRow('Algoritmică și Grafuri', '6'),
    createEmptyRow('Arhitectura Sistemelor de Calcul', '6'),
    createEmptyRow('Algebră', '5'),
    createEmptyRow('Analiză Matematică', '5'),
    createEmptyRow('', ''), // rând gol demonstrativ (ignorat automat la calcul)
  ]);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Transformăm rândurile din UI în formatul exact GpaEntry[] așteptat de backend
  const apiEntries: GpaEntry[] = useMemo(() => {
    return rows.map((r) => {
      const gradeTrimmed = r.grade.trim();
      const ectsTrimmed = r.ects.trim();
      const gradeNum = gradeTrimmed === '' ? null : Number(gradeTrimmed);
      const ectsNum = ectsTrimmed === '' ? null : Number(ectsTrimmed);

      return {
        course: r.course.trim() || null,
        grade: gradeNum !== null && !Number.isNaN(gradeNum) ? gradeNum : null,
        ects: ectsNum !== null && !Number.isNaN(ectsNum) ? ectsNum : null,
      };
    });
  }, [rows]);

  // Hook-ul Iuliei pentru POST /gpa/calculate + fallback local instantaneu
  const { data: remoteResult, isFetching: isCalculating } = useGpaCalculation(apiEntries, 250);
  const localResult = useMemo(() => computeLocalFallback(apiEntries), [apiEntries]);
  const activeResult = remoteResult ?? localResult;

  // Hook-urile Iuliei pentru semestre salvate și export (active când există JWT accessToken)
  const { data: overview } = useGpaOverview(accessToken);
  const saveSemesterMutation = useSaveGpaSemester(accessToken);
  const deleteSemesterMutation = useDeleteGpaSemester(accessToken);
  const exportGpaMutation = useExportGpa(accessToken);

  const availableYears = getYearsForSpecialization(specialization);
  const courseSuggestions = getCoursesForSelection(specialization, studyYear, semester);

  const validRowsCount = useMemo(
    () =>
      apiEntries.filter(
        (e) =>
          e.grade !== null &&
          e.ects !== null &&
          e.grade >= 1 &&
          e.grade <= 10 &&
          e.ects > 0
      ).length,
    [apiEntries]
  );

  const showNotice = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleRowChange = (
    id: string,
    field: keyof Omit<GradeRowState, 'id'>,
    value: string
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleClearAll = () => {
    setRows([createEmptyRow(), createEmptyRow(), createEmptyRow()]);
  };

  const handleLoadFmiPreset = () => {
    const courses = getCoursesForSelection(specialization, studyYear, semester);
    if (courses.length === 0) return;

    const defaultEcts = courses.length === 5 ? '6' : '5';
    setRows(courses.map((courseName) => createEmptyRow(courseName, defaultEcts)));
    showNotice(
      'success',
      `Am încărcat ${courses.length} materii pentru ${specialization}, Anul ${studyYear}, Semestrul ${semester}.`
    );
  };

  const handleSaveSemester = async () => {
    if (!accessToken) {
      showNotice(
        'error',
        'Autentifică-te în cont pentru a salva semestrul în baza de date.'
      );
      return;
    }

    const nonEmptyEntries = apiEntries.filter(
      (e) => e.course !== null || e.grade !== null || e.ects !== null
    );

    try {
      await saveSemesterMutation.mutateAsync({
        studyYear,
        semester,
        entries: nonEmptyEntries,
      });
      showNotice('success', `Semestrul ${semester} (Anul ${studyYear}) a fost salvat!`);
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Eroare la salvarea semestrului.'
      );
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!accessToken) {
      showNotice(
        'error',
        'Autentifică-te în cont pentru a exporta situația salvată în CSV/PDF.'
      );
      return;
    }

    try {
      await exportGpaMutation.mutateAsync({
        target: { studyYear, semester },
        format,
      });
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : `Eroare la exportul ${format.toUpperCase()}.`
      );
    }
  };

  const handleLoadSavedSemester = (saved: GpaSemester) => {
    setStudyYear(saved.studyYear);
    setSemester(saved.semester);
    if (saved.entries.length > 0) {
      setRows(
        saved.entries.map((entry) => ({
          id: crypto.randomUUID(),
          course: entry.course || '',
          grade: String(entry.grade),
          ects: String(entry.ects),
        }))
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            UBB Cluj • Sistem Credite Transferabile (ECTS)
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Calculator Medie Ponderată (GPA)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Adaugă disciplinele, notele și creditele ECTS pentru a vedea media ponderată în timp real
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={exportGpaMutation.isPending}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={exportGpaMutation.isPending}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleSaveSemester}
            disabled={saveSemesterMutation.isPending}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {saveSemesterMutation.isPending
              ? 'Se salvează...'
              : `Salvează An ${studyYear}, Sem ${semester}`}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Carduri rezumat live */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-700 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-100">
              Medie Ponderată Live
            </p>
            {isCalculating && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-medium">
                Sync...
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-bold tracking-tight">
              {activeResult.gpa !== null ? activeResult.gpa.toFixed(2) : '—'}
            </span>
            <span className="text-sm text-indigo-200">/ 10.00</span>
          </div>
          <p className="mt-2 text-xs text-indigo-100">
            Calculată din {validRowsCount}{' '}
            {validRowsCount === 1 ? 'materie validă' : 'materii valide'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Credite ECTS
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {activeResult.earnedCredits}
            </span>
            <span className="text-sm text-slate-500">
              / {activeResult.totalCredits} ECTS promovate
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Total credite luate în calcul: <strong>{activeResult.totalCredits} ECTS</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Semestru & Materii FMI UBB
          </p>
          <div className="mt-2 flex items-center gap-2">
            <select
              value={studyYear}
              onChange={(e) => setStudyYear(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Anul {y}
                </option>
              ))}
            </select>

            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
            >
              {UBB_FMI_SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  Semestrul {s}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <select
              value={specialization}
              onChange={(e) => {
                const nextSpec = e.target.value;
                setSpecialization(nextSpec);
                if (!getYearsForSpecialization(nextSpec).includes(studyYear)) {
                  setStudyYear(1);
                }
              }}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
            >
              {UBB_FMI_SPECIALIZATIONS.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleLoadFmiPreset}
              className="shrink-0 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              Încarcă materii
            </button>
          </div>
        </div>
      </div>

      {/* Tabelul interactiv */}
      <GradeEntryTable
        rows={rows}
        courseSuggestions={courseSuggestions}
        onChangeRow={handleRowChange}
        onAddRow={handleAddRow}
        onRemoveRow={handleRemoveRow}
        onClearAll={handleClearAll}
      />

      {/* Semestre salvate din backend (când utilizatorul este logat) */}
      {overview && overview.semesters.length > 0 && (
        <div className="mt-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              Semestre salvate ({overview.semesters.length})
            </h3>
            {overview.overall.gpa !== null && (
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                Medie generală salvată: {overview.overall.gpa.toFixed(2)} ({overview.overall.earnedCredits}/{overview.overall.totalCredits} ECTS)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {overview.semesters.map((saved) => (
              <div
                key={`${saved.studyYear}-${saved.semester}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Anul {saved.studyYear} • Semestrul {saved.semester}
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-indigo-600">
                    {saved.gpa !== null ? saved.gpa.toFixed(2) : '—'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {saved.earnedCredits}/{saved.totalCredits} ECTS
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLoadSavedSemester(saved)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    Încarcă
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deleteSemesterMutation.mutate({
                        studyYear: saved.studyYear,
                        semester: saved.semester,
                      })
                    }
                    className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    Șterge
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}