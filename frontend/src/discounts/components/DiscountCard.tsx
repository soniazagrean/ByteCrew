import React, { useState } from 'react';
import { DiscountCategory, DiscountItem } from '../api/discounts.api';

interface DiscountCardProps {
  discount: DiscountItem;
  isAdmin?: boolean;
  onEdit?: (discount: DiscountItem) => void;
  onDelete?: (id: string) => void;
}

const CATEGORY_META: Record<
  DiscountCategory,
  { label: string; badgeClass: string; accentClass: string }
> = {
  FOOD: {
    label: 'Food',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    accentClass: 'from-amber-500 to-orange-500',
  },
  TECH: {
    label: 'Tech',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    accentClass: 'from-indigo-600 to-blue-600',
  },
  BOOKS: {
    label: 'Books',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentClass: 'from-emerald-600 to-teal-600',
  },
  FITNESS: {
    label: 'Gym',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    accentClass: 'from-rose-600 to-pink-600',
  },
};

export function DiscountCard({
  discount,
  isAdmin = false,
  onEdit,
  onDelete,
}: DiscountCardProps) {
  const [copied, setCopied] = useState(false);

  const meta = CATEGORY_META[discount.category];
  const isExpired = new Date(discount.expiresAt).getTime() < Date.now();

  const formattedExpiry = new Date(discount.expiresAt).toLocaleDateString('ro-RO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleCopyCode = async () => {
    if (!discount.promoCode) return;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(discount.promoCode);
      } else {
        const tempInput = document.createElement('input');
        tempInput.value = discount.promoCode;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <article
      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md ${
        isExpired ? 'border-slate-200 opacity-75' : 'border-slate-200'
      }`}
    >
      <div>
        {/* Bandă superioară accent */}
        <div className={`h-1.5 w-full bg-gradient-to-r ${meta.accentClass}`} />

        <div className="p-5">
          {/* Header card: Categorie + Procent reducere */}
          <div className="flex items-start justify-between gap-3">
            <span
              className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
            >
              {meta.label}
            </span>

            <span className="inline-flex items-center rounded-xl bg-slate-900 px-3 py-1 text-sm font-extrabold tracking-tight text-white">
              -{discount.percentage}%
            </span>
          </div>

          {/* Partener și titlu ofertă */}
          <p className="mt-3.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {discount.partner}
          </p>
          <h3 className="mt-1 text-base font-bold leading-snug text-slate-900">
            {discount.title}
          </h3>

          {/* Locație și valabilitate */}
          <div className="mt-4 space-y-1.5 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span>{discount.location || 'Valabil în campus & online'}</span>
            </div>

            <div className="flex items-center gap-2">
              <svg
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span className={isExpired ? 'font-semibold text-red-600' : ''}>
                {isExpired ? `Expirat la ${formattedExpiry}` : `Valabil până la ${formattedExpiry}`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer card: Promo code + Copy code button */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
        {discount.promoCode ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Cod promoțional
              </span>
              <code className="block truncate font-mono text-sm font-bold text-slate-900">
                {discount.promoCode}
              </code>
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              aria-label={`Copy code ${discount.promoCode}`}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                copied
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-indigo-600 text-white shadow-2xs hover:bg-indigo-700'
              }`}
            >
              {copied ? (
                <>
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  <span>Copy code</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Fără cod necesar</span>
            <span className="rounded-lg bg-white px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
              Pe baza legitimației UBB
            </span>
          </div>
        )}

        {isAdmin && (
          <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-200/80 pt-2.5">
            <button
              type="button"
              onClick={() => onEdit?.(discount)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Editează
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(discount.id)}
              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100"
            >
              Șterge
            </button>
          </div>
        )}
      </div>
    </article>
  );
}