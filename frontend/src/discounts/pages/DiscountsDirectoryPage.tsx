import React, { useState } from 'react';
import { useAuth } from '../../auth';
import {
  DiscountCategory,
  DiscountItem,
  UpsertDiscountPayload,
} from '../api/discounts.api';
import { DiscountCard } from '../components/DiscountCard';
import { useDiscounts } from '../hooks/useDiscounts';

const CATEGORY_TABS: Array<{ value: DiscountCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Toate categoriile' },
  { value: 'FOOD', label: 'Food' },
  { value: 'TECH', label: 'Tech' },
  { value: 'BOOKS', label: 'Books' },
  { value: 'FITNESS', label: 'Gym' },
];

export function DiscountsDirectoryPage() {
  const { user } = useAuth();
  const isAdmin =
    user?.role?.toUpperCase() === 'ADMIN' || user?.email?.startsWith('admin');

  const {
    discounts,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    includeExpired,
    setIncludeExpired,
    isLoading,
    error,
    createDiscount,
    updateDiscount,
    deleteDiscount,
  } = useDiscounts();

  const [showAdminModal, setShowAdminModal] = useState(false);
  const [editingItem, setEditingItem] = useState<DiscountItem | null>(null);
  const [formState, setFormState] = useState<UpsertDiscountPayload>({
    title: '',
    partner: '',
    category: 'FOOD',
    percentage: 15,
    promoCode: '',
    location: '',
    expiresAt: '2027-06-30',
  });
  const [savingAdmin, setSavingAdmin] = useState(false);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormState({
      title: '',
      partner: '',
      category: selectedCategory === 'ALL' ? 'FOOD' : selectedCategory,
      percentage: 15,
      promoCode: '',
      location: '',
      expiresAt: '2027-06-30',
    });
    setShowAdminModal(true);
  };

  const openEditModal = (item: DiscountItem) => {
    setEditingItem(item);
    setFormState({
      title: item.title,
      partner: item.partner,
      category: item.category,
      percentage: item.percentage,
      promoCode: item.promoCode ?? '',
      location: item.location ?? '',
      expiresAt: item.expiresAt.slice(0, 10),
    });
    setShowAdminModal(true);
  };

  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim() || !formState.partner.trim()) return;

    setSavingAdmin(true);
    try {
      const payload: UpsertDiscountPayload = {
        ...formState,
        percentage: Number(formState.percentage),
        expiresAt: new Date(`${formState.expiresAt}T23:59:59.000Z`).toISOString(),
      };
      if (editingItem) {
        await updateDiscount(editingItem.id, payload);
      } else {
        await createDiscount(payload);
      }
      setShowAdminModal(false);
      setEditingItem(null);
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header pagină */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Student Perks & Parteneri UBB
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Reduceri Studențești
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Descoperă oferte verificate în Cluj-Napoca și online pentru studenții UBB. Copiază codul
            promoțional sau prezintă legitimația de student.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
          >
            <span>+ Adaugă reducere</span>
          </button>
        )}
      </div>

      {/* Bară de filtrare: Categorii (Food, Tech, Books, Gym) + Search */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Tab-uri categorii */}
          <div
            role="tablist"
            aria-label="Categorii reduceri"
            className="flex flex-wrap items-center gap-1.5"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = selectedCategory === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(tab.value)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search input & toggle expirate */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-[250px]">
              <svg
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Caută partener, locație sau cod..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none">
              <input
                type="checkbox"
                checked={includeExpired}
                onChange={(e) => setIncludeExpired(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Include expirate</span>
            </label>
          </div>
        </div>
      </section>

      {/* Stare încărcare / eroare / grid carduri */}
      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : discounts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Nu am găsit reduceri pentru filtrele selectate
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Încearcă o altă categorie (Food, Tech, Books, Gym) sau resetează căutarea.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('ALL');
              setSearchQuery('');
            }}
            className="mt-4 inline-flex items-center rounded-xl bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            Resetează filtrele
          </button>
        </div>
      ) : (
        <section aria-label="Lista reducerilor studențești" className="mt-6">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <span>
              Se afișează <strong className="text-slate-800">{discounts.length}</strong>{' '}
              {discounts.length === 1 ? 'ofertă disponibilă' : 'oferte disponibile'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {discounts.map((item) => (
              <DiscountCard
                key={item.id}
                discount={item}
                isAdmin={isAdmin}
                onEdit={openEditModal}
                onDelete={deleteDiscount}
              />
            ))}
          </div>
        </section>
      )}

      {/* Modal Admin pentru adăugare / editare reducere */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              {editingItem ? 'Editează reducerea' : 'Adaugă reducere nouă'}
            </h2>
            <form onSubmit={handleSaveDiscount} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Partener *</label>
                <input
                  type="text"
                  required
                  value={formState.partner}
                  onChange={(e) => setFormState({ ...formState, partner: e.target.value })}
                  placeholder="ex. Campus Coffee"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Titlu ofertă *</label>
                <input
                  type="text"
                  required
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder="ex. 20% reducere la meniul zilei"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Categorie *</label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        category: e.target.value as DiscountCategory,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="FOOD">Food</option>
                    <option value="TECH">Tech</option>
                    <option value="BOOKS">Books</option>
                    <option value="FITNESS">Gym</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Procent (%) *</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={formState.percentage}
                    onChange={(e) =>
                      setFormState({ ...formState, percentage: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Cod promoțional</label>
                  <input
                    type="text"
                    value={formState.promoCode ?? ''}
                    onChange={(e) => setFormState({ ...formState, promoCode: e.target.value })}
                    placeholder="ex. UBB20"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Expiră la *</label>
                  <input
                    type="date"
                    required
                    value={formState.expiresAt}
                    onChange={(e) => setFormState({ ...formState, expiresAt: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Locație</label>
                <input
                  type="text"
                  value={formState.location ?? ''}
                  onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                  placeholder="ex. Cluj-Napoca, Str. Universității 5"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingAdmin ? 'Se salvează...' : 'Salvează'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}