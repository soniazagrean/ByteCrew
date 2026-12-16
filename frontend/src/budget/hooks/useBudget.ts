import { useState, useEffect } from 'react';
import { budgetApi, Expense } from '../api/budget.api';

const FALLBACK_EXPENSES: Expense[] = [
    { id: '1', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 850, date: '2026-12-01' },
    { id: '2', note: 'Abonament transport CTP', category: 'Transport', amount: 65, date: '2026-12-02' },
    { id: '3', note: 'Cumpărături supermarket', category: 'Mâncare', amount: 240, date: '2026-12-03' },
    { id: '4', note: 'Cărți și materiale curs', category: 'Educație', amount: 120, date: '2026-12-03' },
];

const DEMO_LIMIT = 2000;

function storedAccessToken(): string | undefined {
    try {
        return localStorage.getItem('access_token') ?? undefined;
    } catch {
        return undefined;
    }
}

function normalizeExpense(expense: Expense): Expense {
    return { ...expense, amount: Number(expense.amount), date: String(expense.date).slice(0, 10) };
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

const errorMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

export function useBudget(accessTokenOverride?: string) {
    const accessToken = accessTokenOverride ?? storedAccessToken();
    const isDemo = !accessToken;

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const [monthlyLimit, setMonthlyLimit] = useState<number | null>(isDemo ? DEMO_LIMIT : null);
    const [expenses, setExpenses] = useState<Expense[]>(isDemo ? FALLBACK_EXPENSES : []);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isDemo) return;
        let isMounted = true;

        async function loadBudgetData() {
            setIsLoading(true);
            setError(null);
            try {
                const [budgetData, expensesData] = await Promise.all([
                    budgetApi.getMonthlyBudget(currentMonth, currentYear, accessToken),
                    budgetApi.getExpenses(currentMonth, currentYear, accessToken),
                ]);
                if (!isMounted) return;
                setMonthlyLimit(budgetData.limitAmount === null ? null : Number(budgetData.limitAmount));
                setExpenses(expensesData.map(normalizeExpense));
            } catch (err) {
                if (isMounted) setError(errorMessage(err, 'Nu s-au putut încărca datele de buget.'));
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadBudgetData();
        return () => {
            isMounted = false;
        };
    }, [currentMonth, currentYear, accessToken, isDemo]);

    const addExpense = async (note: string, category: string, amount: number) => {
        const today = new Date().toISOString().split('T')[0];

        if (isDemo) {
            setExpenses((prev) => [{ id: Date.now().toString(), note, category, amount, date: today }, ...prev]);
            return;
        }

        try {
            setError(null);
            const created = await budgetApi.createExpense({ note, category, amount, date: today }, accessToken);
            setExpenses((prev) => [normalizeExpense(created), ...prev]);
        } catch (err) {
            setError(errorMessage(err, 'Cheltuiala nu a putut fi salvată.'));
        }
    };

    const updateLimit = async (limitAmount: number): Promise<boolean> => {
        if (isDemo) {
            setMonthlyLimit(limitAmount);
            return true;
        }

        try {
            setError(null);
            const saved = await budgetApi.setMonthlyBudget(currentMonth, currentYear, limitAmount, accessToken);
            setMonthlyLimit(Number(saved.limitAmount));
            return true;
        } catch (err) {
            setError(errorMessage(err, 'Limita nu a putut fi salvată.'));
            return false;
        }
    };

    const totalSpent = roundMoney(expenses.reduce((sum, item) => sum + Number(item.amount), 0));
    const remaining = monthlyLimit === null ? null : roundMoney(monthlyLimit - totalSpent);
    const percentage =
        monthlyLimit && monthlyLimit > 0 ? Math.min(Math.round((totalSpent / monthlyLimit) * 100), 100) : 0;

    return {
        monthlyLimit,
        expenses,
        totalSpent,
        remaining,
        percentage,
        isLoading,
        isDemo,
        error,
        addExpense,
        updateLimit,
    };
}
