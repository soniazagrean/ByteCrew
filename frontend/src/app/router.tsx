import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink, Link } from 'react-router-dom';
import { DocumentCatalogPage } from '../documents';
import { GpaCalculatorPage } from '../gpa';
import { BudgetDashboardPage } from '../budget';
import { AnnouncementsFeedPage } from '../announcements';
import { DiscountsDirectoryPage } from '../discounts';
import { LoginPage, SignUpPage, ProfilePage, useAuth } from '../auth';
import { EventsBoardPage } from '../events';
import { ChatPage } from '../assistant';
import { ReelsPlayerPage } from '../reels';
import { AdminDashboardPage } from '../admin';
import { RoleGuard } from '../shared/routes/RoleGuard';

function TopNavBar() {
  const { user, isAuthenticated, logout } = useAuth();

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
          <NavLink
              to="/events"
              className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
              }
          >
            Evenimente
          </NavLink>
          <NavLink
            to="/discounts"
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            Reduceri
          </NavLink>
          <NavLink
              to="/assistant"
              className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
              }
          >
            Asistent AI
          </NavLink>
          <NavLink
              to="/reels"
              className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
              }
          >
            Reels
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated && user ? (
            <>
              <NavLink
                to="/profile"
                title="Configurează profilul academic"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`
                }
              >
                <svg
                  className="h-4 w-4 text-indigo-600"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M20 21a8 8 0 0 0-16 0" />
                </svg>
                <span>{user.email.split('@')[0]}</span>
              </NavLink>
              <button
                type="button"
                onClick={logout}
                title="Deconectare"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="hidden sm:inline">Ieșire</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Autentificare
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                Înregistrare
              </Link>
            </>
          )}
        </div>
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
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/documents" element={<DocumentCatalogPage />} />
          <Route path="/gpa" element={<GpaCalculatorPage />} />
          <Route path="/budget" element={<BudgetDashboardPage />} />
          <Route path="/announcements" element={<AnnouncementsFeedPage />} />
          <Route path="/discounts" element={<DiscountsDirectoryPage />} />
          <Route path="/events" element={<EventsBoardPage />} />
          <Route path="/assistant" element={<ChatPage />} />
          <Route path="/reels" element={<ReelsPlayerPage />} />
          <Route
            path="/admin"
            element={
              <RoleGuard role="admin">
                <AdminDashboardPage />
              </RoleGuard>
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}