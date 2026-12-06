import { useState, useEffect } from 'react';
import { budgetApi, Expense } from '../api/budget.api';

const FALLBACK_EXPENSES: Expense[] = [
    { id: '1', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 850, date: '2026-12-01' },
    { id: '2', note: 'Abonament transport CTP', category: 'Transport', amount: 65, date: '2026-12-02' },
    { id: '3', note: 'Cumpărături supermarket', category: 'Mâncare', amount: 240, date: '2026-12-03' },
    { id: '4', note: 'Cărți și materiale curs', category: 'Educație', amount: 120, date: '2026-12-03' },
];

export function useBudget(accessToken?: string) {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    const [monthlyLimit, setMonthlyLimit] = useState<number>(2000);
    const [expenses, setExpenses] = useState<Expense[]>(FALLBACK_EXPENSES);
    const [isLoading, setIsLoading] = useState<boolean>(false);

    useEffect(() => {
        let isMounted = true;

        async function loadBudgetData() {
            setIsLoading(true);
            try {
                const [budgetData, expensesData] = await Promise.all([
                    budgetApi.getMonthlyBudget(currentMonth, currentYear, accessToken),
                    budgetApi.getExpenses(currentMonth, currentYear, accessToken),
                ]);

                if (!isMounted) return;
                if (budgetData?.limitAmount !== undefined) {
                    setMonthlyLimit(Number(budgetData.limitAmount));
                }
                if (Array.isArray(expensesData)) {
                    setExpenses(expensesData);
                }
            } catch {
                // Păstrează datele demo dacă backend-ul nu e pornit sau utilizatorul nu e autentificat
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadBudgetData();
        return () => {
            isMounted = false;
        };
    }, [currentMonth, currentYear, accessToken]);

    const addExpense = async (note: string, category: string, amount: number) => {
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

        try {
            const created = await budgetApi.createExpense({ note, category, amount, date: today }, accessToken);
            setExpenses((prev) => [created, ...prev]);
        } catch {
            // Fallback local dacă apelul API eșuează (ex: fără token JWT)
            const localExpense: Expense = {
                id: Date.now().toString(),
                note,
                category,
                amount,
                date: today,
            };
            setExpenses((prev) => [localExpense, ...prev]);
        }
    };

    const totalSpent = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
    const remaining = monthlyLimit - totalSpent;
    const percentage = monthlyLimit > 0 ? Math.min(Math.round((totalSpent / monthlyLimit) * 100), 100) : 0;

    return {
        monthlyLimit,
        expenses,
        totalSpent,
        remaining,
        percentage,
        isLoading,
        addExpense,
    };
}