import { RoleBoard } from '@/components/admin/role-board';

export default function StoreRoleTemplatesPage() {
  return (
    <RoleBoard
      kind="roleTemplates"
      words={{
        title: 'Store Role Templates',
        subtitle: 'Default roles every new store starts with',
        note: (
          <>
            The default roles every <b>new</b> store starts with. A change applies to stores made from now on; existing stores keep their own roles.
          </>
        ),
        noun: 'template',
        addTitle: 'Add role template',
        addHint: 'A new default role for stores made from now on.',
        placeholder: 'e.g. Floor Lead',
        deleteHint: 'New stores will not get this role. Stores that have it keep it, and you can restore the template.',
      }}
    />
  );
}
