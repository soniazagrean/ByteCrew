import { useState, useEffect, useCallback, useRef } from 'react';
import {
    assistantApi,
    AssistantApiError,
    ChatMessage,
    Conversation,
    StudentContext,
} from '../api/assistant.api';

export interface SuggestionChip {
    id: string;
    label: string;
    prompt: string;
    category: string;
}

export const DEFAULT_SUGGESTION_CHIPS: SuggestionChip[] = [
    {
        id: 'chip-bfs-dfs',
        category: 'Algoritmi',
        label: 'Diferența dintre BFS și DFS',
        prompt: 'Explică-mi pe scurt diferența dintre BFS și DFS și când se folosește fiecare.',
    },
    {
        id: 'chip-exam-plan',
        category: 'Sesiune',
        label: 'Plan de învățare pentru examen',
        prompt: 'Ajută-mă să îmi organizez un plan de recapitulare pe 5 zile pentru un examen dificil.',
    },
    {
        id: 'chip-sql-joins',
        category: 'Baze de date',
        label: 'Tipuri de JOIN în SQL',
        prompt: 'Care este diferența dintre INNER JOIN, LEFT JOIN și FULL OUTER JOIN în PostgreSQL?',
    },
    {
        id: 'chip-ects',
        category: 'Administrativ',
        label: 'Cum se calculează media ponderată ECTS?',
        prompt: 'Cum se calculează media ponderată pe semestru în funcție de creditele ECTS?',
    },
];

function buildOfflineReply(prompt: string, context?: StudentContext): string {
    const lower = prompt.toLowerCase();
    const contextLine = context?.course
        ? `*(Context activ: ${context.course}${context.studyYear ? `, Anul ${context.studyYear}` : ''})*\n\n`
        : '';

    if (lower.includes('bfs') || lower.includes('dfs')) {
        return (
            contextLine +
            '**BFS (Breadth-First Search)** parcurge graful pe niveluri folosind o **coadă (Queue)** și găsește cel mai scurt drum în grafuri neponderate.\n\n' +
            '**DFS (Depth-First Search)** explorează cât mai adânc pe fiecare ramură folosind o **stivă (Stack)** sau recursivitate, fiind ideal pentru detecția ciclurilor, sortare topologică și componente conexe.'
        );
    }

    if (lower.includes('join') || lower.includes('sql')) {
        return (
            contextLine +
            'Principalele tipuri de **JOIN** în SQL:\n' +
            '• **INNER JOIN**: returnează doar rândurile care au corespondență în ambele tabele.\n' +
            '• **LEFT JOIN**: păstrează toate rândurile din tabelul din stânga și completează cu `NULL` unde nu există potrivire în dreapta.\n' +
            '• **FULL OUTER JOIN**: combină rezultatele din stânga și din dreapta, punând `NULL` pe părțile fără corespondență.'
        );
    }

    return (
        contextLine +
        `Am primit întrebarea ta: **„${prompt}”**.\n\n` +
        'Iată structura recomandată de abordare:\n' +
        '1. Clarifică definițiile și conceptele de bază din curs.\n' +
        '2. Analizează un exemplu concret pas cu pas.\n' +
        '3. Verifică cazurile limită înainte de examen sau laborator.\n\n' +
        '*(Notă: Backend-ul nu este conectat local în acest moment, deci rulezi în modul de previzualizare UI.)*'
    );
}

export function useAssistant() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [studentContext, setStudentContext] = useState<StudentContext>({});
    const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
    const [isSending, setIsSending] = useState<boolean>(false);
    const [isStreaming, setIsStreaming] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);

    const abortRef = useRef<AbortController | null>(null);

    const loadConversations = useCallback(async () => {
        try {
            const data = await assistantApi.listConversations(25);
            setConversations(data.items);
            setIsOfflineMode(false);
        } catch {
            setIsOfflineMode(true);
        }
    }, []);

    useEffect(() => {
        void loadConversations();
    }, [loadConversations]);

    const selectConversation = useCallback(
        async (conversationId: string) => {
            abortRef.current?.abort();
            setActiveConversationId(conversationId);
            setErrorMessage(null);
            setIsStreaming(false);
            setIsSending(false);

            if (isOfflineMode || conversationId.startsWith('local-')) {
                return;
            }

            setIsLoadingHistory(true);
            try {
                const res = await assistantApi.listMessages(conversationId, 50);
                setMessages(res.items);
            } catch (err) {
                setErrorMessage(
                    err instanceof Error
                        ? err.message
                        : 'Nu s-a putut încărca istoricul conversației.',
                );
            } finally {
                setIsLoadingHistory(false);
            }
        },
        [isOfflineMode],
    );

    const startNewChat = useCallback(() => {
        abortRef.current?.abort();
        setActiveConversationId(null);
        setMessages([]);
        setErrorMessage(null);
        setIsStreaming(false);
        setIsSending(false);
    }, []);

    const deleteConversation = useCallback(
        async (conversationId: string) => {
            setConversations((prev) => prev.filter((c) => c.id !== conversationId));
            if (activeConversationId === conversationId) {
                startNewChat();
            }
            if (!isOfflineMode && !conversationId.startsWith('local-')) {
                try {
                    await assistantApi.deleteConversation(conversationId);
                } catch {
                    // ignore if already removed
                }
            }
        },
        [activeConversationId, isOfflineMode, startNewChat],
    );

    const simulateOfflineStream = useCallback(
        async (trimmed: string, convId: string) => {
            const now = new Date().toISOString();
            const userMsg: ChatMessage = {
                id: `local-user-${Date.now()}`,
                role: 'user',
                content: trimmed,
                status: 'complete',
                createdAt: now,
            };
            const assistantId = `local-assistant-${Date.now() + 1}`;
            const assistantPlaceholder: ChatMessage = {
                id: assistantId,
                role: 'assistant',
                content: '',
                status: 'complete',
                createdAt: now,
            };

            setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
            setIsSending(false);
            setIsStreaming(true);

            const fullReply = buildOfflineReply(trimmed, studentContext);
            const words = fullReply.split(' ');
            for (let i = 0; i < words.length; i++) {
                await new Promise((r) => setTimeout(r, 22));
                const chunk = (i === 0 ? '' : ' ') + words[i];
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === assistantId ? { ...m, content: m.content + chunk } : m,
                    ),
                );
            }

            setConversations((prev) => {
                if (prev.some((c) => c.id === convId)) return prev;
                return [
                    {
                        id: convId,
                        title: trimmed.slice(0, 60),
                        context: {
                            faculty: studentContext.faculty ?? null,
                            specialization: studentContext.specialization ?? null,
                            studyYear: studentContext.studyYear ?? null,
                            course: studentContext.course ?? null,
                        },
                        createdAt: now,
                        updatedAt: now,
                    },
                    ...prev,
                ];
            });
            setIsStreaming(false);
        },
        [studentContext],
    );

    const sendMessage = useCallback(
        async (rawContent: string) => {
            const trimmed = rawContent.trim();
            if (!trimmed || isSending || isStreaming) return;

            setErrorMessage(null);
            setIsSending(true);

            let conversationId = activeConversationId;

            if (isOfflineMode) {
                if (!conversationId) {
                    conversationId = `local-${Date.now()}`;
                    setActiveConversationId(conversationId);
                }
                await simulateOfflineStream(trimmed, conversationId);
                return;
            }

            try {
                if (!conversationId) {
                    const cleanContext: StudentContext = {};
                    if (studentContext.faculty?.trim()) {
                        cleanContext.faculty = studentContext.faculty.trim();
                    }
                    if (studentContext.specialization?.trim()) {
                        cleanContext.specialization = studentContext.specialization.trim();
                    }
                    if (studentContext.studyYear) {
                        cleanContext.studyYear = studentContext.studyYear;
                    }
                    if (studentContext.course?.trim()) {
                        cleanContext.course = studentContext.course.trim();
                    }

                    const created = await assistantApi.createConversation({
                        title: trimmed.slice(0, 100),
                        context: Object.keys(cleanContext).length > 0 ? cleanContext : undefined,
                    });
                    conversationId = created.id;
                    setActiveConversationId(created.id);
                    setConversations((prev) => [created, ...prev]);
                }

                const tempUserId = `temp-user-${Date.now()}`;
                const tempAssistantId = `temp-assistant-${Date.now()}`;
                const nowIso = new Date().toISOString();

                setMessages((prev) => [
                    ...prev,
                    {
                        id: tempUserId,
                        role: 'user',
                        content: trimmed,
                        status: 'complete',
                        createdAt: nowIso,
                    },
                    {
                        id: tempAssistantId,
                        role: 'assistant',
                        content: '',
                        status: 'complete',
                        createdAt: nowIso,
                    },
                ]);

                const controller = new AbortController();
                abortRef.current = controller;

                await assistantApi.streamMessage(
                    conversationId,
                    trimmed,
                    {
                        onStart: (savedUserMsg) => {
                            setIsSending(false);
                            setIsStreaming(true);
                            setMessages((prev) =>
                                prev.map((m) => (m.id === tempUserId ? savedUserMsg : m)),
                            );
                        },
                        onDelta: (chunk) => {
                            setIsSending(false);
                            setIsStreaming(true);
                            setMessages((prev) =>
                                prev.map((m) =>
                                    m.id === tempAssistantId
                                        ? { ...m, content: m.content + chunk }
                                        : m,
                                ),
                            );
                        },
                        onDone: (savedAssistantMsg) => {
                            setMessages((prev) =>
                                prev.map((m) =>
                                    m.id === tempAssistantId ? savedAssistantMsg : m,
                                ),
                            );
                            setIsStreaming(false);
                            setIsSending(false);
                            void loadConversations();
                        },
                        onError: (streamErr) => {
                            setErrorMessage(streamErr.message);
                            setIsStreaming(false);
                            setIsSending(false);
                        },
                    },
                    controller.signal,
                );
            } catch (err) {
                if (err instanceof AssistantApiError && (err.status === 0 || err.status === 401)) {
                    setIsOfflineMode(true);
                    const fallbackConvId = conversationId ?? `local-${Date.now()}`;
                    setActiveConversationId(fallbackConvId);
                    setMessages((prev) =>
                        prev.filter((m) => !m.id.startsWith('temp-')),
                    );
                    await simulateOfflineStream(trimmed, fallbackConvId);
                    return;
                }

                setMessages((prev) =>
                    prev.filter(
                        (m) => !(m.id.startsWith('temp-assistant-') && !m.content),
                    ),
                );
                setErrorMessage(
                    err instanceof Error
                        ? err.message
                        : 'Nu s-a putut trimite mesajul.',
                );
            } finally {
                setIsSending(false);
                setIsStreaming(false);
            }
        },
        [
            activeConversationId,
            isOfflineMode,
            isSending,
            isStreaming,
            loadConversations,
            simulateOfflineStream,
            studentContext,
        ],
    );

    const stopGenerating = useCallback(() => {
        abortRef.current?.abort();
        setIsStreaming(false);
        setIsSending(false);
    }, []);

    return {
        conversations,
        activeConversationId,
        messages,
        studentContext,
        setStudentContext,
        isLoadingHistory,
        isSending,
        isStreaming,
        errorMessage,
        isOfflineMode,
        selectConversation,
        startNewChat,
        deleteConversation,
        sendMessage,
        stopGenerating,
    };
}