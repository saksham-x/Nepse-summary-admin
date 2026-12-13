import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { Skeleton } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/States';
import { useMe } from '@/features/api';
import { createQueryClient } from '@/lib/query-client';
import { ThemeProvider } from '@/lib/theme';
import { AdminLayout } from '@/pages/AdminLayout';
import { AuditPage } from '@/pages/AuditPage';
import { CashPage } from '@/pages/CashPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { DepositsPage } from '@/pages/DepositsPage';
import { ExitsPage } from '@/pages/ExitsPage';
import { HoldingDetailPage, HoldingsPage } from '@/pages/HoldingsPages';
import { LoginPage } from '@/pages/LoginPage';
import { MemberDetailPage, MembersPage } from '@/pages/MembersPages';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TrackerPage } from '@/pages/TrackerPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { ConsoleAuditPage } from '@/pages/console/ConsoleAuditPage';
import { ConsoleDashboard } from '@/pages/console/ConsoleDashboard';
import { ConsoleLayout } from '@/pages/console/ConsoleLayout';
import { GroupsPage } from '@/pages/console/GroupsPage';
import { RolesPage } from '@/pages/console/RolesPage';
import { UserDetailPage, UsersPage } from '@/pages/console/UsersPage';
import { ErrorBoundary } from './ErrorBoundary';

function RequireAuth({ children }: { children: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <Skeleton className="m-6 h-96" />;
  if (me.error) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return <>{children}</>;
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <BrowserRouter>
            <Routes>
              <Route path="login" element={<LoginPage />} />
              <Route element={<RequireAuth><ConsoleLayout /></RequireAuth>}>
                <Route index element={<ConsoleDashboard />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="users/:userId" element={<UserDetailPage />} />
                <Route path="roles" element={<RolesPage />} />
                <Route path="groups" element={<GroupsPage />} />
                <Route path="audit" element={<ConsoleAuditPage />} />
                <Route path="portfolios/:portfolioId" element={<AdminLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="members" element={<MembersPage />} />
                  <Route path="members/:membershipId" element={<MemberDetailPage />} />
                  <Route path="deposits" element={<DepositsPage />} />
                  <Route path="tracker" element={<TrackerPage />} />
                  <Route path="holdings" element={<HoldingsPage />} />
                  <Route path="holdings/:holdingId" element={<HoldingDetailPage />} />
                  <Route path="transactions" element={<TransactionsPage />} />
                  <Route path="cash" element={<CashPage />} />
                  <Route path="exits" element={<ExitsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="audit" element={<AuditPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
