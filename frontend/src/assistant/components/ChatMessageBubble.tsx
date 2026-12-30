import React from 'react';
import { ChatMessage } from '../api/assistant.api';

export interface ChatMessageBubbleProps {
    message: ChatMessage;
    isStreamingTarget?: boolean;
}

export function ChatMessageBubble({
                                      message,
                                      isStreamingTarget = false,
                                  }: ChatMessageBubbleProps) {
    const isUser = message.role === 'user';
    const isRefused = message.status === 'refused';
    const isIncomplete = message.status === 'incomplete';

    return (
        <div
            className={`flex w-full gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
        >
            {!isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-xs">
                    AI
                </div>
            )}

            <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-[75%] ${
                    isUser
                        ? 'rounded-br-sm bg-indigo-600 text-white'
                        : isRefused
                            ? 'rounded-bl-sm border border-amber-200 bg-amber-50 text-amber-900'
                            : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                }`}
            >
                {isRefused && (
                    <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Restricție de siguranță academică
                    </div>
                )}

                {message.content ? (
                    <div className="whitespace-pre-wrap break-words">
                        {message.content}
                        {isStreamingTarget && (
                            <span className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-indigo-500 align-middle" />
                        )}
                    </div>
                ) : (
                    <div className="flex items-center gap-1.5 py-1 text-slate-400">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.3s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:-0.15s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400" />
                        <span className="ml-1 text-xs font-medium text-slate-500">
              Asistentul formulează răspunsul...
            </span>
                    </div>
                )}

                {isIncomplete && (
                    <p className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] font-medium text-slate-400">
                        Răspunsul a fost întrerupt înainte de finalizare.
                    </p>
                )}
            </div>

            {isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-xs font-bold text-slate-700">
                    Tu
                </div>
            )}
        </div>
    );
}