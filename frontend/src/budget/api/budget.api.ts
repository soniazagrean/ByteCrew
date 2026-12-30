const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface Expense {
    id: string;
    amount: number;
    category: string;
    date: string; // YYYY-MM-DD
    note?: string;
    receiptImageUrl?: string;
}

export interface CreateExpensePayload {
    amount: number;
    category: string;
    date: string;
    note?: string;
}

export interface MonthlyBudget {
    month: number;
    year: number;
    limitAmount: number | string | null;
}

export class BudgetApiError extends Error {
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
        this.name = 'BudgetApiError';
    }
}

async function sendJson<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
    const headers = new Headers(init.headers);
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    } catch {
        throw new BudgetApiError('Nu s-a putut contacta serverul.', 0);
    }

    if (!response.ok) {
        const body = await response.json().catch(() => null);
        const msg = typeof body?.message === 'string' ? body.message : `Eroare server (${response.status})`;
        throw new BudgetApiError(msg, response.status);
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
}

export const budgetApi = {
    getExpenses(month: number, year: number, accessToken?: string): Promise<Expense[]> {
        return sendJson(`/budget/expenses?month=${month}&year=${year}`, {}, accessToken);
    },

    createExpense(payload: CreateExpensePayload, accessToken?: string): Promise<Expense> {
        return sendJson(
            '/budget/expenses',
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            },
            accessToken,
        );
    },

    deleteExpense(id: string, accessToken?: string): Promise<void> {
        return sendJson(`/budget/expenses/${id}`, { method: 'DELETE' }, accessToken);
    },

    getMonthlyBudget(month: number, year: number, accessToken?: string): Promise<MonthlyBudget> {
        return sendJson(`/budget/monthly?month=${month}&year=${year}`, {}, accessToken);
    },

    setMonthlyBudget(month: number, year: number, limitAmount: number, accessToken?: string): Promise<MonthlyBudget> {
        return sendJson(
            '/budget/monthly',
            {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ month, year, limitAmount }),
            },
            accessToken,
        );
    },
};