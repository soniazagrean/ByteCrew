import React, { useState } from 'react';
import { useBudget } from '../hooks/useBudget';
import {Link} from "react-router-dom";

export function BudgetDashboardPage() {
  const {
    monthlyLimit,
    expenses,
    totalSpent,
    remaining,
    percentage,
    isLoading,
    isDemo,
    error,
    addExpense,
    updateLimit,
  } = useBudget();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('Mâncare');
  const [amount, setAmount] = useState('');
  const [isEditingLimit, setIsEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!note.trim() || isNaN(parsedAmount) || parsedAmount <= 0) return;

    await addExpense(note.trim(), category, parsedAmount);
    setNote('');
    setAmount('');
    setIsModalOpen(false);
  };

  const startEditingLimit = () => {
    setLimitInput(monthlyLimit === null ? '' : String(monthlyLimit));
    setIsEditingLimit(true);
  };

  const handleLimitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLimit = parseFloat(limitInput);
    if (isNaN(parsedLimit) || parsedLimit < 0) return;
    if (await updateLimit(Math.round(parsedLimit * 100) / 100)) {
      setIsEditingLimit(false);
    }
  };

  const getProgressColor = () => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-amber-500';
    return 'bg-indigo-600';
  };

  return (
      <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">

          {/* Header secțiune */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
            <span className="inline-block px-3 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-full mb-2">
              UBB Cluj • Gestiune Financiară
            </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Buget & Cheltuieli Lunare
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Monitorizează cheltuielile lunare și încadrează-te în limita stabilită
              </p>
            </div>
            <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center justify-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-sm transition"
            >
              + Adaugă cheltuială
            </button>
            <Link
                to="/budget/analytics"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Analiză & Grafice
            </Link>
          </div>

          {isDemo && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Mod demo: datele de mai jos sunt exemple. Autentifică-te ca să îți salvezi bugetul și cheltuielile.
              </div>
          )}

          {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
          )}

          {/* Card Progress Bar (Spent vs. Limit) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-4 gap-2">
              <div>
                <p className="text-sm font-medium text-slate-500">Total cheltuit luna aceasta</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-bold text-slate-900">{totalSpent} RON</span>
                  {!isEditingLimit && monthlyLimit !== null && (
                      <span className="text-sm text-slate-500">/ {monthlyLimit} RON limită</span>
                  )}
                  {!isEditingLimit && (
                      <button
                          type="button"
                          onClick={startEditingLimit}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        {monthlyLimit === null ? 'Setează limita lunară' : 'Modifică limita'}
                      </button>
                  )}
                </div>
                {isEditingLimit && (
                    <form onSubmit={handleLimitSubmit} className="mt-3 flex items-center gap-2">
                      <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          autoFocus
                          placeholder="ex: 1500"
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                          className="w-32 rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      <span className="text-sm text-slate-500">RON / lună</span>
                      <button
                          type="submit"
                          className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition"
                      >
                        Salvează
                      </button>
                      <button
                          type="button"
                          onClick={() => setIsEditingLimit(false)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
                      >
                        Anulează
                      </button>
                    </form>
                )}
              </div>
              <div className="text-left sm:text-right">
              {remaining === null ? (
                  <span className="inline-block px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600">
                    Fără limită setată
                  </span>
              ) : (
              <span
                  className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-lg ${
                      remaining >= 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-red-50 text-red-700'
                  }`}
              >
                {remaining >= 0
                    ? `Rămas: ${remaining} RON`
                    : `Depășit cu: ${Math.abs(remaining)} RON`}
              </span>
              )}
              </div>
            </div>

            {/* Bara de progres */}
            <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
              <div
                  className={`h-full rounded-full transition-all duration-500 ${getProgressColor()}`}
                  style={{ width: `${percentage}%` }}
              />
            </div>

            <div className="flex justify-between text-xs text-slate-500 mt-2">
              <span>0%</span>
              <span className="font-medium text-slate-700">{percentage}% din buget utilizat</span>
              <span>100%</span>
            </div>
          </div>

          {/* Card Lista de Cheltuieli */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Cheltuieli recente</h2>
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
              {expenses.length} înregistrări
            </span>
            </div>

            <div className="divide-y divide-slate-100">
              {!isLoading && expenses.length === 0 && (
                  <p className="px-6 py-8 text-center text-sm text-slate-500">
                    Nicio cheltuială luna aceasta. Adaugă prima cheltuială cu butonul de sus.
                  </p>
              )}
              {expenses.map((expense) => (
                  <div
                      key={expense.id}
                      className="px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {expense.note || expense.category}
                        </p>
                        <p className="text-xs text-slate-500">{expense.date}</p>
                      </div>
                      <span className="inline-block w-fit px-2.5 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-600 rounded-md">
                    {expense.category}
                  </span>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold text-slate-900">-{expense.amount} RON</span>
                    </div>
                  </div>
              ))}
            </div>
          </div>

        </div>

        {/* Modal Adăugare Cheltuială */}
        {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-slate-900">Adaugă o cheltuială</h3>
                  <button
                      onClick={() => setIsModalOpen(false)}
                      className="text-slate-400 hover:text-slate-600 text-sm font-medium"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Denumire / Notiță
                    </label>
                    <input
                        type="text"
                        required
                        placeholder="ex: Prânz la cantină, Abonament..."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Sumă (RON)
                      </label>
                      <input
                          type="number"
                          required
                          min="0.01"
                          step="0.01"
                          placeholder="0.00"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Categorie
                      </label>
                      <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none bg-white"
                      >
                        <option value="Mâncare">Mâncare</option>
                        <option value="Locuință">Locuință</option>
                        <option value="Transport">Transport</option>
                        <option value="Educație">Educație</option>
                        <option value="Timp liber">Timp liber</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition"
                    >
                      Anulează
                    </button>
                    <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition"
                    >
                      Salvează
                    </button>
                  </div>
                </form>
              </div>
            </div>
        )}
      </div>
  );
}