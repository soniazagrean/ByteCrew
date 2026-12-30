const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type ChatRole = 'user' | 'assistant';
export type ChatMessageStatus = 'complete' | 'incomplete' | 'refused';

export interface StudentContext {
    faculty?: string;
    specialization?: string;
    studyYear?: number;
    course?: string;
}

export interface ConversationContext {
    faculty: string | null;
    specialization: string | null;
    studyYear: number | null;
    course: string | null;
}

export interface Conversation {
    id: string;
    title: string | null;
    context: ConversationContext;
    createdAt: string;
    updatedAt: string;
}

export interface PaginatedConversations {
    items: Conversation[];
    nextCursor: string | null;
}

export interface ChatMessage {
    id: string;
    role: ChatRole;
    content: string;
    status: ChatMessageStatus;
    createdAt: string;
}

export interface PaginatedChatMessages {
    items: ChatMessage[];
    nextCursor: string | null;
}

export interface CreateConversationPayload {
    title?: string;
    context?: StudentContext;
}

export interface StreamHandlers {
    onStart?: (userMessage: ChatMessage) => void;
    onDelta: (chunk: string) => void;
    onDone?: (assistantMessage: ChatMessage) => void;
    onError?: (error: { statusCode?: number; message: string }) => void;
}

export class AssistantApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'AssistantApiError';
    }
}

function getAuthHeaders(includeJsonContentType = false): Headers {
    const headers = new Headers();
    const token =
        localStorage.getItem('access_token') || localStorage.getItem('token');
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }
    if (includeJsonContentType) {
        headers.set('Content-Type', 'application/json');
    }
    return headers;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, init);
    } catch {
        throw new AssistantApiError('Serverul nu este disponibil.', 0);
    }

    if (!response.ok) {
        let message = `Eroare (${response.status}).`;
        try {
            const body = (await response.json()) as { message?: string | string[] };
            if (Array.isArray(body.message)) {
                message = body.message.join(', ');
            } else if (typeof body.message === 'string') {
                message = body.message;
            }
        } catch {
            // ignore non-JSON error bodies
        }
        throw new AssistantApiError(message, response.status);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return (await response.json()) as T;
}

export const assistantApi = {
    createConversation(payload: CreateConversationPayload = {}): Promise<Conversation> {
        return requestJson<Conversation>('/assistant/conversations', {
            method: 'POST',
            headers: getAuthHeaders(true),
            body: JSON.stringify(payload),
        });
    },

    listConversations(limit = 20): Promise<PaginatedConversations> {
        return requestJson<PaginatedConversations>(
            `/assistant/conversations?limit=${limit}`,
            {
                headers: getAuthHeaders(),
            },
        );
    },

    listMessages(conversationId: string, limit = 50): Promise<PaginatedChatMessages> {
        return requestJson<PaginatedChatMessages>(
            `/assistant/conversations/${conversationId}/messages?limit=${limit}`,
            {
                headers: getAuthHeaders(),
            },
        );
    },

    deleteConversation(conversationId: string): Promise<void> {
        return requestJson<void>(`/assistant/conversations/${conversationId}`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
        });
    },

    async streamMessage(
        conversationId: string,
        content: string,
        handlers: StreamHandlers,
        signal?: AbortSignal,
    ): Promise<void> {
        const headers = getAuthHeaders(true);
        headers.set('Accept', 'text/event-stream');

        let response: Response;
        try {
            response = await fetch(
                `${API_BASE_URL}/assistant/conversations/${conversationId}/messages`,
                {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ content }),
                    signal,
                },
            );
        } catch (error) {
            if ((error as Error)?.name === 'AbortError') return;
            throw new AssistantApiError('Serverul nu este disponibil.', 0);
        }

        if (!response.ok || !response.body) {
            let message =
                response.status === 429
                    ? 'Ai atins limita de mesaje pe minut. Încearcă din nou în câteva momente.'
                    : `Cererea a eșuat (${response.status}).`;
            try {
                const errBody = (await response.json()) as { message?: string };
                if (errBody.message) message = errBody.message;
            } catch {
                // ignore
            }
            throw new AssistantApiError(message, response.status);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        const processEventBlock = (rawBlock: string) => {
            const lines = rawBlock.split(/\r?\n/);
            let eventName = 'message';
            const dataLines: string[] = [];

            for (const line of lines) {
                if (!line || line.startsWith(':')) continue;
                if (line.startsWith('event:')) {
                    eventName = line.slice(6).trim();
                } else if (line.startsWith('data:')) {
                    dataLines.push(line.slice(5).trim());
                }
            }

            if (dataLines.length === 0) return;

            let parsed: unknown;
            try {
                parsed = JSON.parse(dataLines.join('\n'));
            } catch {
                return;
            }

            if (eventName === 'start') {
                const startData = parsed as { userMessage?: ChatMessage };
                handlers.onStart?.(startData.userMessage ?? (parsed as ChatMessage));
            } else if (eventName === 'delta') {
                const obj = parsed as { delta?: string; text?: string; chunk?: string };
                const text =
                    typeof parsed === 'string'
                        ? parsed
                        : obj.delta ?? obj.text ?? obj.chunk ?? '';
                if (text) handlers.onDelta(text);
            } else if (eventName === 'done') {
                const doneData = parsed as { message?: ChatMessage };
                handlers.onDone?.(doneData.message ?? (parsed as ChatMessage));
            } else if (eventName === 'error') {
                const errObj = parsed as { statusCode?: number; message?: string };
                handlers.onError?.({
                    statusCode: errObj.statusCode,
                    message: errObj.message || 'A apărut o eroare la generarea răspunsului.',
                });
            }
        };

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split(/\r?\n\r?\n/);
            buffer = blocks.pop() ?? '';

            for (const block of blocks) {
                processEventBlock(block);
            }
        }

        if (buffer.trim()) {
            processEventBlock(buffer);
        }
    },
};