import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../auth';

interface RoleGuardProps {
  role: 'student' | 'admin';
  children: React.ReactNode;
}

/** Shows the page only to logged-in users with the given role. The API checks the role again on every request. */
export function RoleGuard({ role, children }: RoleGuardProps) {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  if (user.role !== role) {
    return (
      <main className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Acces interzis</h1>
        <p className="mt-2 text-sm text-slate-500">Nu ai permisiunea de a accesa această pagină.</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Înapoi la aplicație
        </Link>
      </main>
    );
  }

  return <>{children}</>;
}
