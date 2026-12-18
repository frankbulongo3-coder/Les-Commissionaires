const demoAccountIds = new Set([
  'usr-admin-01',
  'usr-agent-01',
  'usr-agent-02',
  'usr-owner-01',
  'usr-client-01'
]);

const demoAccountEmails = new Set([
  'admin@lescommissionaires.cd',
  'agent.goma@lescommissionaires.cd',
  'agent.kinshasa@lescommissionaires.cd',
  'proprietaire@example.cd',
  'client@example.cd'
]);

export const LEGACY_DEMO_ADMIN_ID = 'usr-admin-01';
export const LEGACY_DEMO_ADMIN_EMAIL = 'admin@lescommissionaires.cd';

type DemoAccount = { id: string; email: string };
type AdminAccount = DemoAccount & { roles: readonly string[] };

export function isDemoAccount(user: DemoAccount): boolean {
  return demoAccountIds.has(user.id) || demoAccountEmails.has(user.email.toLowerCase());
}

export function isClaimedDemoAdmin(user: AdminAccount): boolean {
  return user.email.toLowerCase() === LEGACY_DEMO_ADMIN_EMAIL &&
    user.id !== LEGACY_DEMO_ADMIN_ID &&
    user.roles.includes('super_admin');
}

export function isClaimableLegacyDemoAdmin(
  user: AdminAccount & { is_active: boolean }
): boolean {
  return user.id === LEGACY_DEMO_ADMIN_ID &&
    user.email.toLowerCase() === LEGACY_DEMO_ADMIN_EMAIL &&
    !user.is_active &&
    user.roles.includes('super_admin');
}
