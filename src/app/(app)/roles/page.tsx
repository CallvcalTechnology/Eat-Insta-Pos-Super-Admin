import { RoleBoard } from '@/components/admin/role-board';

export default function RolesPage() {
  return (
    <RoleBoard
      kind="roles"
      words={{
        title: 'Roles',
        subtitle: 'Access roles for the admin console',
        note: 'Roles control what each admin can open in this console. Super Admin always has full access.',
        noun: 'role',
        addTitle: 'Add admin role',
        addHint: 'Start with no access, then switch permissions on.',
        placeholder: 'e.g. Finance Reviewer',
        deleteHint: 'Nobody can be given this role any more. You can restore it.',
      }}
    />
  );
}
