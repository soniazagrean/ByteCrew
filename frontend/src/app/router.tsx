import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { DocumentCatalogPage } from '../documents';
import { GpaCalculatorPage } from '../gpa';
import { BudgetDashboardPage } from '../budget';
import { AnnouncementsFeedPage } from '../announcements';

function TopNavBar() {
  return (
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
            BC
          </span>
            <span className="text-sm font-bold text-slate-900">ByteCrew Academic Hub</span>
          </div>

          <nav className="flex items-center gap-1.5">
            <NavLink
                to="/documents"
                className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                }
            >
              Resurse & Examene
            </NavLink>
            <NavLink
                to="/gpa"
                className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                }
            >
              Calculator Medie ECTS
            </NavLink>
            <NavLink
                to="/budget"
                className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                }
            >
              Buget & Cheltuieli
            </NavLink>
            <NavLink
                to="/announcements"
                className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        isActive
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                }
            >
              Anunțuri
            </NavLink>
          </nav>
        </div>
      </header>
  );
}

export function AppRouter() {
  return (
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50">
          <TopNavBar />
          <Routes>
            <Route path="/" element={<Navigate to="/documents" replace />} />
            <Route path="/documents" element={<DocumentCatalogPage />} />
            <Route path="/gpa" element={<GpaCalculatorPage />} />
            <Route path="/budget" element={<BudgetDashboardPage />} />
            <Route path="/announcements" element={<AnnouncementsFeedPage />} />
          </Routes>
        </div>
      </BrowserRouter>
  );
}