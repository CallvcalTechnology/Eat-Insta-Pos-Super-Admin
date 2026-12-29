'use client';

// React Query hooks for Admin Management. A change refreshes its list, the audit trail it wrote to,
// and `me` when it may have changed what this admin can open.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { startRegistration } from '@simplewebauthn/browser';
import { toast } from 'sonner';
import { platformApi } from '@/lib/api/endpoints';
import type {
  AdminInvite,
  AdminListQuery,
  AdminSettingsChange,
  DataCopySettingsChange,
  MailSettingsChange,
  TestEmailChange,
  TestEmailCreate,
  ServerSettingsChange,
  ServerSettingTestable,
  AdminUpdate,
  ApiLogQuery,
  AuditQuery,
  RoleSave,
  ServerLogLevel,
} from '@/lib/api/types';
import { describeError } from '@/lib/describe-error';
import { deviceText } from '@/lib/format';
import { describePasskeyError } from '@/lib/passkey';
import { ME_QUERY_KEY } from '@/lib/session';

function useRefresh(...keys: string[]) {
  const qc = useQueryClient();
  return () => {
    for (const key of [...keys, 'audit']) void qc.invalidateQueries({ queryKey: [key] });
    void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
  };
}

const failed = (e: unknown) => {
  toast.error(describeError(e));
};

// ── admin users ──

export function useAdmins(q: AdminListQuery) {
  return useQuery({
    queryKey: ['admins', 'list', q],
    queryFn: ({ signal }) => platformApi.admins.list(q, signal),
    placeholderData: keepPreviousData,
  });
}

/** Errors stay with the form that made them (field messages), so no toast here. */
export function useInviteAdmin() {
  const refresh = useRefresh('admins', 'roles');
  return useMutation({
    mutationFn: (body: AdminInvite) => platformApi.admins.invite(body),
    onSuccess: (admin) => {
      refresh();
      toast.success(`${admin.name} is invited`);
    },
  });
}

export function useUpdateAdmin() {
  const refresh = useRefresh('admins', 'roles');
  return useMutation({
    mutationFn: ({ id, ...body }: AdminUpdate & { id: string }) => platformApi.admins.update(id, body),
    onSuccess: (admin) => {
      refresh();
      toast.success(`${admin.name} updated`);
    },
    onError: failed,
  });
}

export function useRemoveAdmin() {
  const refresh = useRefresh('admins', 'roles');
  return useMutation({
    mutationFn: ({ id, restore }: { id: string; restore: boolean }) =>
      restore ? platformApi.admins.restore(id) : platformApi.admins.remove(id),
    onSuccess: (admin, { restore }) => {
      refresh();
      toast.success(restore ? `${admin.name} is back` : `${admin.name} removed`);
    },
    onError: failed,
  });
}

// ── roles and store role templates ──

export type RoleKind = 'roles' | 'roleTemplates';

export function useRoleBoard(kind: RoleKind, deleted = false) {
  return useQuery({
    queryKey: [kind, 'list', deleted],
    queryFn: ({ signal }) => platformApi[kind].list(deleted, signal),
  });
}

/** Errors stay with the form that made them. */
export function useCreateRole(kind: RoleKind) {
  const refresh = useRefresh(kind);
  return useMutation({
    mutationFn: (body: RoleSave & { name: string }) => platformApi[kind].create(body),
    onSuccess: (role) => {
      refresh();
      toast.success(`${role.name} added`);
    },
  });
}

export function useSaveRole(kind: RoleKind) {
  const refresh = useRefresh(kind, 'admins');
  return useMutation({
    mutationFn: ({ id, ...body }: RoleSave & { id: string }) => platformApi[kind].update(id, body),
    onSuccess: (role) => {
      refresh();
      toast.success(`${role.name} saved`);
    },
    onError: failed,
  });
}

export function useDeleteRole(kind: RoleKind) {
  const refresh = useRefresh(kind);
  return useMutation({
    mutationFn: ({ id, restore }: { id: string; restore: boolean }) =>
      restore ? platformApi[kind].restore(id) : platformApi[kind].remove(id),
    onSuccess: (role, { restore }) => {
      refresh();
      toast.success(restore ? `${role.name} restored` : `${role.name} deleted`);
    },
    onError: failed,
  });
}

// ── logs ──

export function useAuditLogs(q: AuditQuery) {
  return useQuery({
    queryKey: ['audit', 'list', q],
    queryFn: ({ signal }) => platformApi.auditLogs(q, signal),
    placeholderData: keepPreviousData,
  });
}

export function useApiLogs(q: ApiLogQuery) {
  return useQuery({
    queryKey: ['api-logs', q],
    queryFn: ({ signal }) => platformApi.apiLogs(q, signal),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

export function useServerLogs(q: { q?: string; level?: ServerLogLevel }) {
  return useQuery({
    queryKey: ['server-logs', q],
    queryFn: ({ signal }) => platformApi.serverLogs(q, signal),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

// ── settings ──

/** `enabled` is off for an admin who may not read them (the One-time payment tab alone, D77). */
export function useAdminSettings(enabled = true) {
  return useQuery({ queryKey: ['settings'], queryFn: platformApi.settings.get, enabled });
}

export function useSaveSettings() {
  const refresh = useRefresh('settings');
  return useMutation({
    mutationFn: (body: AdminSettingsChange) => platformApi.settings.update(body),
    onSuccess: () => {
      refresh();
      toast.success('Settings saved');
    },
    onError: failed,
  });
}

// ── this admin's passkeys (pos-backend D93) ──

export function usePasskeys() {
  return useQuery({ queryKey: ['passkeys'], queryFn: platformApi.passkeys.list });
}

/** The confirmation first, then the device's own prompt, then the save. */
export function useAddPasskey() {
  const refresh = useRefresh('passkeys');
  return useMutation({
    mutationFn: async () => {
      const { challengeId, options } = await platformApi.passkeys.addOptions();
      const response = await startRegistration({ optionsJSON: options });
      return platformApi.passkeys.add({ challengeId, name: deviceText(navigator.userAgent).slice(0, 60), response });
    },
    onSuccess: () => {
      refresh();
      toast.success('Passkey added');
    },
    onError: (e) => {
      toast.error(describePasskeyError(e, 'Could not add the passkey. Please try again.'));
    },
  });
}

export function useRemovePasskey() {
  const refresh = useRefresh('passkeys');
  return useMutation({
    mutationFn: (id: string) => platformApi.passkeys.remove(id),
    onSuccess: () => {
      refresh();
      toast.success('Passkey removed');
    },
    onError: failed,
  });
}

// ── the daily copy (pos-backend D82) ──

const DATA_COPY_KEY = ['settings', 'data-copy'];

export function useDataCopySettings() {
  return useQuery({ queryKey: DATA_COPY_KEY, queryFn: platformApi.dataCopy.get });
}

export function useSaveDataCopySettings() {
  const qc = useQueryClient();
  // Every business shows whether the copy is open to it.
  const refresh = useRefresh('settings', 'businesses');
  return useMutation({
    mutationFn: (body: DataCopySettingsChange) => platformApi.dataCopy.update(body),
    onSuccess: (saved) => {
      // At once: the form is no longer changed, so a second click cannot save it again.
      qc.setQueryData(DATA_COPY_KEY, saved);
      refresh();
      toast.success('Daily copy settings saved');
    },
    onError: failed,
  });
}

// ── email (Amazon SES) ──

export function useServerSettings() {
  return useQuery({ queryKey: ['server-settings'], queryFn: platformApi.serverSettings.get });
}

export function useSaveServerSettings() {
  const refresh = useRefresh('server-settings');
  return useMutation({
    mutationFn: (changes: ServerSettingsChange) => platformApi.serverSettings.update(changes),
    onSuccess: () => {
      refresh();
      toast.success('Saved. Restart the server to apply.');
    },
    onError: failed,
  });
}

export function useTestServerSettings() {
  const refresh = useRefresh('server-settings');
  return useMutation({
    mutationFn: (group: ServerSettingTestable) => platformApi.serverSettings.test(group),
    onSuccess: (s, group) => {
      refresh();
      const t = s.groups.find((g) => g.id === group)?.lastTest;
      if (t?.ok) toast.success('The provider accepted the saved settings');
      else toast.error(t?.error ?? 'The test failed');
    },
    onError: failed,
  });
}

export function useRestartServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => platformApi.serverSettings.restart(),
    onSuccess: () => {
      toast.success('Restarting. The console reconnects in a few seconds.');
      // Ask again once the new server is up.
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['server-settings'] }), 8000);
    },
    onError: failed,
  });
}

// ── test emails (pos-backend D83) ──

/** The rows and the forms carry sign-in codes, so nothing is kept in memory once the panel or dialog closes (gcTime 0). */
export function useTestEmails() {
  return useQuery({ queryKey: ['test-emails'], queryFn: platformApi.testEmails.list, gcTime: 0 });
}

/** Errors are the dialog's to show: a field it names goes under that field. */
export function useAddTestEmail() {
  const refresh = useRefresh('test-emails');
  return useMutation({
    mutationFn: (body: TestEmailCreate) => platformApi.testEmails.create(body),
    gcTime: 0,
    onSuccess: (t) => {
      refresh();
      toast.success(`${t.email} is a test email`);
    },
  });
}

export function useUpdateTestEmail() {
  const refresh = useRefresh('test-emails');
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: TestEmailChange }) => platformApi.testEmails.update(id, body),
    gcTime: 0,
    onSuccess: () => {
      refresh();
      toast.success('Test email saved');
    },
  });
}

export function useRemoveTestEmail() {
  const refresh = useRefresh('test-emails');
  return useMutation({
    mutationFn: (id: string) => platformApi.testEmails.remove(id),
    onSuccess: () => {
      refresh();
      toast.success('Test email removed');
    },
    onError: failed,
  });
}

export function useMailSettings() {
  return useQuery({ queryKey: ['mail-settings'], queryFn: platformApi.mailSettings.get });
}

export function useSaveMailSettings() {
  const refresh = useRefresh('mail-settings');
  return useMutation({
    mutationFn: (body: MailSettingsChange) => platformApi.mailSettings.update(body),
    onSuccess: () => {
      refresh();
      toast.success('Email settings saved');
    },
    onError: failed,
  });
}

export function useCheckMail() {
  const refresh = useRefresh('mail-settings');
  return useMutation({
    mutationFn: () => platformApi.mailSettings.check(),
    onSuccess: (s) => {
      refresh();
      if (s.lastTest?.ok) toast.success('The credentials work');
      else toast.error('The credentials did not work');
    },
    onError: failed,
  });
}

export function useSendTestMail() {
  const refresh = useRefresh('mail-settings');
  return useMutation({
    mutationFn: (to: string) => platformApi.mailSettings.test(to),
    onSuccess: (s) => {
      refresh();
      if (s.lastTest?.ok) toast.success('Test email sent');
      else toast.error('The test email was not sent');
    },
    onError: failed,
  });
}
