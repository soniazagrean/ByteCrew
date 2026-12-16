import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminApi,
  AdminUserRole,
  ReelModerationAction,
  ReelModerationView,
  ReportedContentType,
} from '../api/admin.api';

const ADMIN_KEY = ['admin'] as const;

export function useAdminUsers() {
  return useQuery({ queryKey: [...ADMIN_KEY, 'users'], queryFn: adminApi.listUsers, staleTime: 0 });
}

export function useOpenReports() {
  return useQuery({ queryKey: [...ADMIN_KEY, 'reports'], queryFn: adminApi.listReports, staleTime: 0 });
}

export function useAuditLog() {
  return useQuery({ queryKey: [...ADMIN_KEY, 'audit-log'], queryFn: adminApi.listAuditLog, staleTime: 0 });
}

export function useModeratedReels(view: ReelModerationView) {
  return useQuery({ queryKey: [...ADMIN_KEY, 'reels', view], queryFn: () => adminApi.listReels(view), staleTime: 0 });
}

// Orice acțiune de admin schimbă și jurnalul de audit, așa că reîncărcăm toate datele de admin
function useAdminMutation<TVariables>(mutationFn: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ADMIN_KEY }),
  });
}

export function useSetUserBanned() {
  return useAdminMutation(({ userId, banned }: { userId: string; banned: boolean }) =>
    adminApi.setBanned(userId, banned),
  );
}

export function useSetUserRole() {
  return useAdminMutation(({ userId, role }: { userId: string; role: AdminUserRole }) =>
    adminApi.setRole(userId, role),
  );
}

export function useReviewReport() {
  return useAdminMutation(
    ({ type, reportId, removeContent }: { type: ReportedContentType; reportId: string; removeContent: boolean }) =>
      adminApi.reviewReport(type, reportId, removeContent),
  );
}

export function useModerateReel() {
  return useAdminMutation(({ reelId, action }: { reelId: string; action: ReelModerationAction }) =>
    adminApi.moderateReel(reelId, action),
  );
}

export function useWarnAuthor() {
  return useAdminMutation(({ reelId, message }: { reelId: string; message: string }) =>
    adminApi.warnAuthor(reelId, message),
  );
}
