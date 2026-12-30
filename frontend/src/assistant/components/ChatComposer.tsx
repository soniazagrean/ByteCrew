import React, { useState, FormEvent, KeyboardEvent } from 'react';

export interface ChatComposerProps {
    onSend: (message: string) => void;
    onStop?: () => void;
    isBusy: boolean;
    isStreaming: boolean;
}

const MAX_CHARS = 4000;

export function ChatComposer({
                                 onSend,
                                 onStop,
                                 isBusy,
                                 isStreaming,
                             }: ChatComposerProps) {
    const [text, setText] = useState('');

    const handleSubmit = (e?: FormEvent) => {
        e?.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || isBusy) return;
        onSend(trimmed);
        setText('');
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100"
        >
      <textarea
          rows={2}
          maxLength={MAX_CHARS}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Întreabă orice legat de cursuri, examene, algoritmi sau viața de student..."
          className="w-full resize-none border-0 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
      />

            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
        <span className="text-[11px] text-slate-400">
          Enter pentru trimitere • Shift + Enter pentru rând nou ({text.length}/{MAX_CHARS})
        </span>

                {isStreaming && onStop ? (
                    <button
                        type="button"
                        onClick={onStop}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                        <span className="h-2 w-2 rounded-xs bg-rose-600" />
                        Oprește generarea
                    </button>
                ) : (
                    <button
                        type="submit"
                        disabled={!text.trim() || isBusy}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                    >
                        {isBusy ? (
                            <>
                                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                Se trimite...
                            </>
                        ) : (
                            <>
                                Trimite
                                <svg
                                    className="h-3.5 w-3.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={2}
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
                                    />
                                </svg>
                            </>
                        )}
                    </button>
                )}
            </div>
        </form>
    );
}