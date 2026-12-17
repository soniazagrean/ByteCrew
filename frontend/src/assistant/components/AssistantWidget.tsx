import React, { useEffect, useRef, useState } from 'react';
import { useAssistant, DEFAULT_SUGGESTION_CHIPS } from '../hooks/useAssistant';
import { ChatMessageBubble } from './ChatMessageBubble';
import { SuggestionChips } from './SuggestionChips';
import { ChatComposer } from './ChatComposer';

export function AssistantWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [showHistory, setShowHistory] = useState(false);

    const {
        conversations,
        activeConversationId,
        messages,
        isLoadingHistory,
        isSending,
        isStreaming,
        errorMessage,
        selectConversation,
        startNewChat,
        deleteConversation,
        sendMessage,
        stopGenerating,
    } = useAssistant();

    const messagesEndRef = useRef<HTMLDivElement | null>(null);
    const isBusy = isSending || isStreaming;

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [isOpen, messages, isSending, isStreaming]);

    return (
        <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end">
            {/* Fereastra plutitoare de chat */}
            {isOpen && (
                <div className="mb-3 flex h-[560px] w-[calc(100vw-2.5rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    {/* Header */}
                    <div className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-xs font-bold">
                                AI
                            </div>
                            <div>
                                <h2 className="text-sm font-bold leading-tight">
                                    Asistent Academic AI
                                </h2>
                                <p className="text-[11px] text-indigo-100">
                                    Mereu aici să te ajute
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setShowHistory((prev) => !prev)}
                                title="Istoric conversații"
                                className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-100 transition-colors hover:bg-white/15 hover:text-white"
                            >
                                {showHistory ? 'Chat' : 'Istoric'}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    startNewChat();
                                    setShowHistory(false);
                                }}
                                title="Conversație nouă"
                                className="rounded-lg px-2 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/15"
                            >
                                + Nou
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                aria-label="Închide asistentul"
                                className="ml-1 rounded-lg p-1 text-indigo-100 transition-colors hover:bg-white/15 hover:text-white"
                            >
                                <svg
                                    className="h-4 w-4"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={2}
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M6 18 18 6M6 6l12 12"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Corpul ferestrei: ori Istoric, ori Conversația activă */}
                    {showHistory ? (
                        <div className="flex-1 space-y-1.5 overflow-y-auto bg-slate-50 p-3">
                            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                Conversații recente
                            </p>

                            {conversations.length === 0 ? (
                                <p className="px-2 py-4 text-center text-xs text-slate-400">
                                    Nicio conversație salvată încă.
                                </p>
                            ) : (
                                conversations.map((conv) => {
                                    const isActive = conv.id === activeConversationId;
                                    return (
                                        <div
                                            key={conv.id}
                                            className={`group flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors ${
                                                isActive
                                                    ? 'bg-indigo-50 font-semibold text-indigo-700'
                                                    : 'bg-white text-slate-700 hover:bg-slate-100'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    void selectConversation(conv.id);
                                                    setShowHistory(false);
                                                }}
                                                className="flex-1 truncate text-left"
                                            >
                                                {conv.title || 'Conversație fără titlu'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void deleteConversation(conv.id)}
                                                title="Șterge"
                                                className="ml-2 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                            >
                                                ×
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3.5">
                                {isLoadingHistory ? (
                                    <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                                        Se încarcă istoricul...
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="flex h-full flex-col justify-center py-2">
                                        <div className="mb-4 text-center">
                                            <h3 className="text-sm font-bold text-slate-900">
                                                Cu ce te pot ajuta astăzi?
                                            </h3>
                                            <p className="mt-0.5 text-[11px] text-slate-500">
                                                Alege o sugestie sau scrie o întrebare
                                            </p>
                                        </div>
                                        <SuggestionChips
                                            chips={DEFAULT_SUGGESTION_CHIPS}
                                            onSelect={(prompt) => void sendMessage(prompt)}
                                            disabled={isBusy}
                                        />
                                    </div>
                                ) : (
                                    messages.map((msg, index) => (
                                        <ChatMessageBubble
                                            key={msg.id}
                                            message={msg}
                                            isStreamingTarget={
                                                isStreaming &&
                                                msg.role === 'assistant' &&
                                                index === messages.length - 1
                                            }
                                        />
                                    ))
                                )}
                                <div ref={messagesEndRef} />
                            </div>

                            {errorMessage && (
                                <div className="border-t border-rose-100 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                                    {errorMessage}
                                </div>
                            )}

                            <div className="border-t border-slate-100 bg-white p-2.5">
                                <ChatComposer
                                    onSend={(msg) => void sendMessage(msg)}
                                    onStop={stopGenerating}
                                    isBusy={isBusy}
                                    isStreaming={isStreaming}
                                />
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Bula plutitoare */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label={isOpen ? 'Închide chat-ul AI' : 'Deschide asistentul AI'}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-all hover:scale-105 hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200"
            >
                {isOpen ? (
                    <svg
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18 18 6M6 6l12 12"
                        />
                    </svg>
                ) : (
                    <svg
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z"
                        />
                    </svg>
                )}
            </button>
        </div>
    );
}