'use client';

// Admin Activity and Audit Logs read the same trail with the same search, category filter, pager
// and Export; they differ only in how a row is drawn.

import * as React from 'react';
import { ExportButton } from '@/components/admin/export-button';
import { ListPage } from '@/components/frame/list-page';
import { actionText, CATEGORIES } from '@/lib/admin-actions';
import { platformApi } from '@/lib/api/endpoints';
import type { AuditCategory, AuditEntry } from '@/lib/api/types';
import { useAuditLogs } from '@/lib/hooks/admin-management';
import { useListState } from '@/lib/hooks/list-state';

export function AuditList({
  title,
  subtitle,
  searchPlaceholder,
  exportName,
  bare,
  children,
}: {
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  exportName: string;
  bare?: boolean;
  children: (rows: AuditEntry[]) => React.ReactNode;
}) {
  const list = useListState();
  const [category, setCategory] = React.useState<'all' | AuditCategory>('all');
  const filters = { q: list.q, category: category === 'all' ? undefined : category };
  const query = useAuditLogs({ ...filters, page: list.page, limit: list.limit });
  const rows = query.data?.items ?? [];
  return (
    <ListPage
      bare={bare}
      title={title}
      subtitle={subtitle}
      search={{ value: list.search, onChange: list.setSearch, placeholder: searchPlaceholder, label: 'Search' }}
      filters={[
        {
          label: 'Category',
          value: category,
          none: 'all',
          onChange: list.refilter(setCategory),
          options: [{ value: 'all', label: 'All' }, ...Object.entries(CATEGORIES).map(([value, m]) => ({ value, label: m.label }))],
        },
      ]}
      actions={
        <ExportButton
          name={exportName}
          limit={1000}
          load={(limit) => platformApi.auditLogs({ ...filters, limit })}
          toRow={(e) => ({
            When: e.at,
            Admin: e.actorName,
            Action: actionText(e.action),
            Category: CATEGORIES[e.category].label,
            Entity: `${e.entityType}: ${e.entityLabel}`,
            Change: e.changes.map((c) => `${c.field}: ${c.before ?? '—'} -> ${c.after ?? '—'}`).join('; '),
            IP: e.ipAddress,
          })}
        />
      }
      query={query}
      isEmpty={rows.length === 0}
      empty={
        list.q || category !== 'all'
          ? { title: 'Nothing matches', description: 'Try a different search or filter.' }
          : { title: 'Nothing yet', description: 'What admins do in this console shows here.' }
      }
      pagination={list.pagination(query.data?.total ?? 0)}
    >
      {children(rows)}
    </ListPage>
  );
}
