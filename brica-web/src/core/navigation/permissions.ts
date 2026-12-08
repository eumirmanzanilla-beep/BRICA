export type PermissionKey =
  | 'CLIENTS_READ'
  | 'CLIENTS_WRITE'
  | 'WORKS_READ'
  | 'WORKS_WRITE'
  | 'CONTRACTS_READ'
  | 'CONTRACTS_WRITE'
  | 'DOCUMENT_VALUES_READ'
  | 'DOCUMENT_CONFIG_ADMIN'
  | 'GENERATION_READ'
  | 'GENERATION_DRAFT_WRITE'
  | 'GENERATION_CONFIRM'
  | 'GENERATED_DOCUMENT_DOWNLOAD';

export interface AccountAccess {
  id: number;
  username: string;
  name: string;
  roleId: number;
  roleName: string;
  enabled: boolean;
  permissions: PermissionKey[];
}

export interface RouteAccessRule {
  mode: 'all' | 'any';
  permissions: PermissionKey[];
}

export const ROUTE_PERMISSIONS = {
  HOME: { mode: 'all', permissions: [] },
  CLIENTS: { mode: 'all', permissions: ['CLIENTS_READ'] },
  CLIENTS_WRITE: { mode: 'all', permissions: ['CLIENTS_READ', 'CLIENTS_WRITE'] },
  WORKS: { mode: 'all', permissions: ['WORKS_READ'] },
  WORKS_WRITE: { mode: 'all', permissions: ['WORKS_READ', 'WORKS_WRITE'] },
  PACKAGES: { mode: 'all', permissions: ['DOCUMENT_CONFIG_ADMIN'] },
  CATALOG: { mode: 'all', permissions: ['DOCUMENT_CONFIG_ADMIN'] },
  GENERATION: { mode: 'all', permissions: ['GENERATION_READ', 'WORKS_READ'] },
  HISTORY: { mode: 'all', permissions: ['GENERATION_READ', 'WORKS_READ'] },
  SETTINGS: { mode: 'any', permissions: ['WORKS_WRITE', 'CLIENTS_WRITE'] },
} as const satisfies Record<string, RouteAccessRule>;

export function hasAllPermissions(account: AccountAccess | null | undefined, required: readonly PermissionKey[]): boolean {
  if (!account) {
    return false;
  }
  const set = new Set<string>(account.permissions);
  return required.every((perm) => set.has(perm));
}

export function hasAnyPermission(account: AccountAccess | null | undefined, required: readonly PermissionKey[]): boolean {
  if (!account) {
    return false;
  }
  if (required.length === 0) {
    return true;
  }
  const set = new Set<string>(account.permissions);
  return required.some((perm) => set.has(perm));
}

export function satisfiesAccessRule(account: AccountAccess | null | undefined, rule: RouteAccessRule): boolean {
  if (!account) {
    return false;
  }
  return rule.mode === 'any'
    ? hasAnyPermission(account, rule.permissions)
    : hasAllPermissions(account, rule.permissions);
}
