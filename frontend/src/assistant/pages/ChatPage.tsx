import React, { useEffect, useRef, useState } from 'react';
import { useAssistant, DEFAULT_SUGGESTION_CHIPS } from '../hooks/useAssistant';
import { ChatMessageBubble } from '../components/ChatMessageBubble';
import { SuggestionChips } from '../components/SuggestionChips';
import { ChatComposer } from '../components/ChatComposer';

export function ChatPage() {
  const {
    conversations,
    activeConversationId,
    messages,
    studentContext,
    setStudentContext,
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

  const [showContextForm, setShowContextForm] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, isStreaming]);

  const isBusy = isSending || isStreaming;

  return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
          {/* Sidebar conversații + New Chat */}
          <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <button
                type="button"
                onClick={startNewChat}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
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
                    d="M12 4.5v15m7.5-7.5h-15"
                />
              </svg>
              New chat
            </button>

            <div className="mt-4 flex-1 space-y-1 overflow-y-auto">
              <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Conversații recente
              </p>

              {conversations.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-slate-400">
                    Nicio conversație salvată încă. Începe una nouă!
                  </p>
              ) : (
                  conversations.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    return (
                        <div
                            key={conv.id}
                            className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition-colors ${
                                isActive
                                    ? 'bg-indigo-50 font-semibold text-indigo-700'
                                    : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                          <button
                              type="button"
                              onClick={() => void selectConversation(conv.id)}
                              className="flex-1 truncate text-left"
                          >
                            {conv.title || 'Conversație fără titlu'}
                          </button>
                          <button
                              type="button"
                              onClick={() => void deleteConversation(conv.id)}
                              title="Șterge conversația"
                              className="ml-1.5 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                          >
                            ×
                          </button>
                        </div>
                    );
                  })
              )}
            </div>
          </aside>

          {/* Zona principală de chat */}
          <section className="flex min-h-[580px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
            {/* Header chat + context academic opțional */}
            <div className="border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-lg font-bold text-slate-900">
                    Asistent Academic AI
                  </h1>
                  <p className="text-xs text-slate-500">
                    Explicații pentru cursuri, pregătire examene și suport studențesc
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!activeConversationId && (
                      <button
                          type="button"
                          onClick={() => setShowContextForm((v) => !v)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        {showContextForm ? 'Ascunde context' : '+ Context curs'}
                      </button>
                  )}
                  <button
                      type="button"
                      onClick={startNewChat}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 lg:hidden"
                  >
                    + New chat
                  </button>
                </div>
              </div>

              {showContextForm && !activeConversationId && (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                    <input
                        type="text"
                        value={studentContext.faculty ?? ''}
                        onChange={(e) =>
                            setStudentContext((prev) => ({
                              ...prev,
                              faculty: e.target.value,
                            }))
                        }
                        placeholder="Facultate (ex. FMI UBB)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                        type="text"
                        value={studentContext.course ?? ''}
                        onChange={(e) =>
                            setStudentContext((prev) => ({
                              ...prev,
                              course: e.target.value,
                            }))
                        }
                        placeholder="Materie (ex. Algoritmica grafelor)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                        type="number"
                        min={1}
                        max={6}
                        value={studentContext.studyYear ?? ''}
                        onChange={(e) =>
                            setStudentContext((prev) => ({
                              ...prev,
                              studyYear: e.target.value ? Number(e.target.value) : undefined,
                            }))
                        }
                        placeholder="An de studiu (1–6)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
              )}
            </div>

            {/* Lista de mesaje sau ecranul inițial cu suggestion chips */}
            <div className="my-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {isLoadingHistory ? (
                  <div className="flex h-48 items-center justify-center gap-2 text-xs font-medium text-slate-500">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                    Se încarcă istoricul conversației...
                  </div>
              ) : messages.length === 0 ? (
                  <div className="flex h-full flex-col justify-center py-6">
                    <div className="mb-6 text-center">
                  <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
                    ByteCrew AI Tutor
                  </span>
                      <h2 className="mt-2 text-xl font-bold text-slate-900">
                        Cu ce te pot ajuta astăzi?
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Alege una dintre sugestiile de mai jos sau scrie propria întrebare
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

            {/* Mesaj de eroare (ex. rate limit / safety / rețea) */}
            {errorMessage && (
                <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {errorMessage}
                </div>
            )}

            {/* Caseta de mesaj */}
            <ChatComposer
                onSend={(msg) => void sendMessage(msg)}
                onStop={stopGenerating}
                isBusy={isBusy}
                isStreaming={isStreaming}
            />
          </section>
        </div>
      </div>
  );
}