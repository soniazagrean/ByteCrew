import React from 'react';
import { SuggestionChip } from '../hooks/useAssistant';

export interface SuggestionChipsProps {
    chips: SuggestionChip[];
    onSelect: (prompt: string) => void;
    disabled?: boolean;
}

export function SuggestionChips({
                                    chips,
                                    onSelect,
                                    disabled = false,
                                }: SuggestionChipsProps) {
    return (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {chips.map((chip) => (
                <button
                    key={chip.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(chip.prompt)}
                    className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition-all hover:border-indigo-300 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
          <span className="mb-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 group-hover:bg-indigo-100">
            {chip.category}
          </span>
                    <span className="text-sm font-semibold text-slate-900">
            {chip.label}
          </span>
                    <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">
            {chip.prompt}
          </span>
                </button>
            ))}
        </div>
    );
}