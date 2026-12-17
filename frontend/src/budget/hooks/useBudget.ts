import { useCallback, useEffect, useMemo, useState } from 'react';
import { budgetApi, Expense } from '../api/budget.api';

export interface CategorySummary {
    category: string;
    amount: number;
    percentage: number;
    color: string;
}

export interface MonthlyTrendPoint {
    month: number;
    year: number;
    label: string;
    total: number;
}

const BUDGET_STORAGE_KEY = 'bytecrew_budget_expenses_v1';
const BUDGET_EVENT = 'bytecrew-budget-expenses-changed';

const MONTH_SHORT_LABELS = [
    'Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun',
    'Iul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const CATEGORY_COLORS: Record<string, string> = {
    Locuință: '#4f46e5',
    Mâncare: '#0ea5e9',
    Transport: '#f59e0b',
    Educație: '#10b981',
    'Timp liber': '#ec4899',
};

const FALLBACK_EXPENSES: Expense[] = [
    // Decembrie 2026
    { id: '1', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 850, date: '2026-12-01' },
    { id: '2', note: 'Abonament transport CTP', category: 'Transport', amount: 65, date: '2026-12-02' },
    { id: '3', note: 'Cumpărături supermarket', category: 'Mâncare', amount: 240, date: '2026-12-03' },
    { id: '4', note: 'Cărți și materiale curs', category: 'Educație', amount: 120, date: '2026-12-03' },
    { id: '5', note: 'Ieșire cinema & cafea', category: 'Timp liber', amount: 95, date: '2026-12-08' },
    // Noiembrie 2026
    { id: '6', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 850, date: '2026-11-01' },
    { id: '7', note: 'Cumpărături alimentare', category: 'Mâncare', amount: 480, date: '2026-11-06' },
    { id: '8', note: 'Abonament CTP', category: 'Transport', amount: 65, date: '2026-11-02' },
    { id: '9', note: 'Concert / ieșiri', category: 'Timp liber', amount: 190, date: '2026-11-18' },
    // Octombrie 2026
    { id: '10', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 850, date: '2026-10-01' },
    { id: '11', note: 'Cumpărături alimentare', category: 'Mâncare', amount: 390, date: '2026-10-09' },
    { id: '12', note: 'Manuale & cursuri', category: 'Educație', amount: 210, date: '2026-10-05' },
    { id: '13', note: 'Abonament CTP', category: 'Transport', amount: 65, date: '2026-10-02' },
    // Septembrie 2026
    { id: '14', note: 'Chirie cămin / apartament', category: 'Locuință', amount: 820, date: '2026-09-01' },
    { id: '15', note: 'Mâncare & cantină', category: 'Mâncare', amount: 310, date: '2026-09-12' },
    { id: '16', note: 'Timp liber', category: 'Timp liber', amount: 150, date: '2026-09-20' },
    // August 2026
    { id: '17', note: 'Chirie vară', category: 'Locuință', amount: 820, date: '2026-08-01' },
    { id: '18', note: 'Vacanță & timp liber', category: 'Timp liber', amount: 340, date: '2026-08-14' },
    { id: '19', note: 'Mâncare', category: 'Mâncare', amount: 290, date: '2026-08-21' },
    // Iulie 2026
    { id: '20', note: 'Chirie vară', category: 'Locuință', amount: 820, date: '2026-07-01' },
    { id: '21', note: 'Mâncare', category: 'Mâncare', amount: 320, date: '2026-07-11' },
    { id: '22', note: 'Transport tren', category: 'Transport', amount: 110, date: '2026-07-24' },
];

const DEMO_LIMIT = 2000;
const TREND_MONTHS = 6;

function readStoredExpenses(): Expense[] {
    try {
        const raw = localStorage.getItem(BUDGET_STORAGE_KEY);
        if (!raw) return FALLBACK_EXPENSES;
        const parsed = JSON.parse(raw) as Expense[];
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : FALLBACK_EXPENSES;
    } catch {
        return FALLBACK_EXPENSES;
    }
}

function writeStoredExpenses(next: Expense[]): void {
    try {
        localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(BUDGET_EVENT));
    } catch {
        return;
    }
}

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

function monthPrefix(month: number, year: number): string {
    return `${year}-${String(month).padStart(2, '0')}`;
}

export function trendMonths(month: number, year: number, count = TREND_MONTHS): { month: number; year: number }[] {
    const months: { month: number; year: number }[] = [];
    for (let offset = count - 1; offset >= 0; offset -= 1) {
        const d = new Date(year, month - 1 - offset, 1);
        months.push({ month: d.getMonth() + 1, year: d.getFullYear() });
    }
    return months;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

const errorMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

export function useBudget(accessTokenOverride?: string) {
    const accessToken = accessTokenOverride ?? storedAccessToken();
    const isDemo = !accessToken;

    const now = new Date();
    const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

    const [monthlyLimit, setMonthlyLimit] = useState<number | null>(isDemo ? DEMO_LIMIT : null);
    const [allExpenses, setAllExpenses] = useState<Expense[]>(() => (isDemo ? readStoredExpenses() : []));
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isDemo) return;
        const sync = () => setAllExpenses(readStoredExpenses());
        window.addEventListener(BUDGET_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(BUDGET_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, [isDemo]);

    useEffect(() => {
        if (isDemo) return;
        let isMounted = true;

        async function loadBudgetData() {
            setIsLoading(true);
            setError(null);
            try {
                const [budgetData, ...expensesByMonth] = await Promise.all([
                    budgetApi.getMonthlyBudget(selectedMonth, selectedYear, accessToken),
                    ...trendMonths(selectedMonth, selectedYear).map(({ month, year }) =>
                        budgetApi.getExpenses(month, year, accessToken),
                    ),
                ]);
                if (!isMounted) return;
                setMonthlyLimit(budgetData.limitAmount === null ? null : Number(budgetData.limitAmount));
                setAllExpenses(expensesByMonth.flat().map(normalizeExpense));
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
    }, [selectedMonth, selectedYear, accessToken, isDemo]);

    const expenses = useMemo(() => {
        const prefix = monthPrefix(selectedMonth, selectedYear);
        return allExpenses.filter((item) => item.date.startsWith(prefix));
    }, [allExpenses, selectedMonth, selectedYear]);

    const addExpense = async (note: string, category: string, amount: number) => {
        const day = String(new Date().getDate()).padStart(2, '0');
        const date = `${monthPrefix(selectedMonth, selectedYear)}-${day}`;

        if (isDemo) {
            setAllExpenses((prev) => {
                const next = [{ id: Date.now().toString(), note, category, amount, date }, ...prev];
                writeStoredExpenses(next);
                return next;
            });
            return;
        }

        try {
            setError(null);
            const created = await budgetApi.createExpense({ note, category, amount, date }, accessToken);
            setAllExpenses((prev) => [normalizeExpense(created), ...prev]);
        } catch (err) {
            setError(errorMessage(err, 'Cheltuiala nu a putut fi salvată.'));
        }
    };

    const updateLimit = useCallback(
        async (limitAmount: number): Promise<boolean> => {
            if (isDemo) {
                setMonthlyLimit(limitAmount);
                return true;
            }

            try {
                setError(null);
                const saved = await budgetApi.setMonthlyBudget(selectedMonth, selectedYear, limitAmount, accessToken);
                setMonthlyLimit(Number(saved.limitAmount));
                return true;
            } catch (err) {
                setError(errorMessage(err, 'Limita nu a putut fi salvată.'));
                return false;
            }
        },
        [isDemo, selectedMonth, selectedYear, accessToken],
    );

    const totalSpent = useMemo(
        () => roundMoney(expenses.reduce((sum, item) => sum + Number(item.amount), 0)),
        [expenses],
    );

    const remaining = monthlyLimit === null ? null : roundMoney(monthlyLimit - totalSpent);
    const percentage =
        monthlyLimit && monthlyLimit > 0 ? Math.min(Math.round((totalSpent / monthlyLimit) * 100), 100) : 0;

    const categoryBreakdown: CategorySummary[] = useMemo(() => {
        const totals = new Map<string, number>();
        for (const item of expenses) {
            totals.set(item.category, (totals.get(item.category) ?? 0) + Number(item.amount));
        }

        return Array.from(totals.entries())
            .map(([category, amount]) => ({
                category,
                amount: roundMoney(amount),
                percentage: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
                color: CATEGORY_COLORS[category] ?? '#64748b',
            }))
            .sort((a, b) => b.amount - a.amount);
    }, [expenses, totalSpent]);

    const monthlyTrend: MonthlyTrendPoint[] = useMemo(
        () =>
            trendMonths(selectedMonth, selectedYear).map(({ month, year }) => {
                const prefix = monthPrefix(month, year);
                const total = allExpenses
                    .filter((item) => item.date.startsWith(prefix))
                    .reduce((sum, item) => sum + Number(item.amount), 0);
                return { month, year, label: MONTH_SHORT_LABELS[month - 1], total: roundMoney(total) };
            }),
        [allExpenses, selectedMonth, selectedYear],
    );

    return {
        selectedMonth,
        selectedYear,
        setSelectedMonth,
        setSelectedYear,
        monthlyLimit,
        expenses,
        totalSpent,
        remaining,
        percentage,
        categoryBreakdown,
        monthlyTrend,
        isLoading,
        isDemo,
        error,
        addExpense,
        updateLimit,
    };
}
