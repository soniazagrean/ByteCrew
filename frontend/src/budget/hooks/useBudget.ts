import { useEffect, useMemo, useState } from 'react';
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
        // ignore
    }
}

export function useBudget(accessToken?: string) {
    const now = new Date();
    const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

    const [monthlyLimit, setMonthlyLimit] = useState<number>(2000);
    const [allExpenses, setAllExpenses] = useState<Expense[]>(() => readStoredExpenses());
    const [isLoading, setIsLoading] = useState<boolean>(false);

    // Sincronizare între pagini (/budget <-> /budget/analytics)
    useEffect(() => {
        const sync = () => setAllExpenses(readStoredExpenses());
        window.addEventListener(BUDGET_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(BUDGET_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadBudgetData() {
            setIsLoading(true);
            try {
                const [budgetData, expensesData] = await Promise.all([
                    budgetApi.getMonthlyBudget(selectedMonth, selectedYear, accessToken),
                    budgetApi.getExpenses(selectedMonth, selectedYear, accessToken),
                ]);

                if (!isMounted) return;
                if (budgetData?.limitAmount !== undefined) {
                    setMonthlyLimit(Number(budgetData.limitAmount));
                }
                if (Array.isArray(expensesData)) {
                    setAllExpenses((prev) => {
                        const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
                        const others = prev.filter((item) => !item.date.startsWith(prefix));
                        const merged = [...expensesData, ...others];
                        writeStoredExpenses(merged);
                        return merged;
                    });
                }
            } catch {
                // Păstrează datele locale dacă backend-ul nu e pornit sau utilizatorul nu e autentificat
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadBudgetData();
        return () => {
            isMounted = false;
        };
    }, [selectedMonth, selectedYear, accessToken]);

    const expenses = useMemo(() => {
        const prefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
        return allExpenses.filter((item) => item.date.startsWith(prefix));
    }, [allExpenses, selectedMonth, selectedYear]);

    const addExpense = async (note: string, category: string, amount: number) => {
        const day = String(new Date().getDate()).padStart(2, '0');
        const date = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${day}`;

        try {
            const created = await budgetApi.createExpense({ note, category, amount, date }, accessToken);
            setAllExpenses((prev) => {
                const next = [created, ...prev];
                writeStoredExpenses(next);
                return next;
            });
        } catch {
            const localExpense: Expense = {
                id: Date.now().toString(),
                note,
                category,
                amount,
                date,
            };
            setAllExpenses((prev) => {
                const next = [localExpense, ...prev];
                writeStoredExpenses(next);
                return next;
            });
        }
    };

    const totalSpent = useMemo(
        () => expenses.reduce((sum, item) => sum + Number(item.amount), 0),
        [expenses]
    );

    const remaining = monthlyLimit - totalSpent;
    const percentage =
        monthlyLimit > 0 ? Math.min(Math.round((totalSpent / monthlyLimit) * 100), 100) : 0;

    const categoryBreakdown: CategorySummary[] = useMemo(() => {
        const totals = new Map<string, number>();
        for (const item of expenses) {
            totals.set(item.category, (totals.get(item.category) ?? 0) + Number(item.amount));
        }

        return Array.from(totals.entries())
            .map(([category, amount]) => ({
                category,
                amount,
                percentage: totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0,
                color: CATEGORY_COLORS[category] ?? '#64748b',
            }))
            .sort((a, b) => b.amount - a.amount);
    }, [expenses, totalSpent]);

    const monthlyTrend: MonthlyTrendPoint[] = useMemo(() => {
        const points: MonthlyTrendPoint[] = [];
        for (let offset = 5; offset >= 0; offset -= 1) {
            const d = new Date(selectedYear, selectedMonth - 1 - offset, 1);
            const m = d.getMonth() + 1;
            const y = d.getFullYear();
            const prefix = `${y}-${String(m).padStart(2, '0')}`;
            const total = allExpenses
                .filter((item) => item.date.startsWith(prefix))
                .reduce((sum, item) => sum + Number(item.amount), 0);

            points.push({
                month: m,
                year: y,
                label: `${MONTH_SHORT_LABELS[m - 1]}`,
                total,
            });
        }
        return points;
    }, [allExpenses, selectedMonth, selectedYear]);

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
        addExpense,
    };
}