import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink, Link } from 'react-router-dom';
import { DocumentCatalogPage } from '../documents';
import { GpaCalculatorPage } from '../gpa';
import { BudgetDashboardPage, SpendingAnalyticsPage } from '../budget';
import { AnnouncementsFeedPage, SavedAnnouncementsPage } from '../announcements';
import { DiscountsDirectoryPage } from '../discounts';
import { LoginPage, SignUpPage, ProfilePage, useAuth } from '../auth';
import { EventsBoardPage } from '../events';
import {AssistantWidget} from '../assistant';
import { ReelsPlayerPage } from '../reels';
import { AdminDashboardPage, ScraperSourcesPage } from '../admin';
import { SettingsPage, PrivacyPage } from '../settings';
import { NotificationCenterPage, NotificationBell } from '../notifications';
import { RoleGuard } from '../shared/routes/RoleGuard';

function TopNavBar() {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xs">
      <div className="mx-auto flex h-14 max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
            BC
          </span>
          <span className="hidden whitespace-nowrap text-sm font-bold text-slate-900 min-[1350px]:inline">ByteCrew Academic Hub</span>
        </div>

        <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] xl:justify-center [&::-webkit-scrollbar]:hidden">
          <NavLink
            to="/documents"
            className={({ isActive }) =>
              `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
              `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
              `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
              `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
                  `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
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
              `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            Reduceri
          </NavLink>
          <NavLink
              to="/reels"
              className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
              }
          >
            Reels
          </NavLink>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated && user ? (
            <>
              {user.role === 'admin' && (
                <>
                  <NavLink
                    to="/admin"
                    title="Administrare"
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800'
                      }`
                    }
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
                    </svg>
                    <span>Admin</span>
                  </NavLink>
                  <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
                </>
              )}
              <NotificationBell />
              <NavLink
                to="/profile"
                title="Configurează profilul academic"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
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
              <NavLink
                  to="/settings"
                  title="Setări aplicație"
                  className={({ isActive }) =>
                      `inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          isActive
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                      }`
                  }
              >
                Setări
              </NavLink>
              <button
                type="button"
                onClick={logout}
                title="Deconectare"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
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
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Autentificare
              </Link>
              <Link
                to="/signup"
                className="whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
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
          <Route path="/announcements/saved" element={<SavedAnnouncementsPage />} />
          <Route path="/discounts" element={<DiscountsDirectoryPage />} />
          <Route path="/events" element={<EventsBoardPage />} />
          <Route path="/reels" element={<ReelsPlayerPage />} />
          <Route path="/admin/scraper-sources" element={<ScraperSourcesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/privacy" element={<PrivacyPage />} />
          <Route path="/budget/analytics" element={<SpendingAnalyticsPage/>} />
          <Route path="/notifications" element={<NotificationCenterPage />} />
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
      <AssistantWidget />
    </BrowserRouter>
  );
}