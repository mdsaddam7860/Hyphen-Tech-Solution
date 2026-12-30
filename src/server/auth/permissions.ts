import type { Role } from "@prisma/client";

export type Permission =
  | "dashboard:read"
  | "cms:read"
  | "cms:write_draft"
  | "cms:submit_review"
  | "cms:publish"
  | "cms:delete"
  | "catalog:read"
  | "catalog:write"
  | "approvals:read_internal"
  | "approvals:write"
  | "claims:write"
  | "media:read"
  | "media:write"
  | "media:delete"
  | "seo:read"
  | "seo:write"
  | "seo:write_own_draft"
  | "redirects:write"
  | "leads:read"
  | "leads:write"
  | "leads:retry"
  | "leads:export"
  | "users:read"
  | "users:manage"
  | "settings:read"
  | "settings:write_site"
  | "settings:write_secrets"
  | "integrations:test"
  | "audit:read"
  | "preview:toggle";

const ROLE_MATRIX: Record<Role, ReadonlySet<Permission>> = {
  SUPER_ADMIN: new Set<Permission>([
    "dashboard:read",
    "cms:read",
    "cms:write_draft",
    "cms:submit_review",
    "cms:publish",
    "cms:delete",
    "catalog:read",
    "catalog:write",
    "approvals:read_internal",
    "approvals:write",
    "claims:write",
    "media:read",
    "media:write",
    "media:delete",
    "seo:read",
    "seo:write",
    "seo:write_own_draft",
    "redirects:write",
    "leads:read",
    "leads:write",
    "leads:retry",
    "leads:export",
    "users:read",
    "users:manage",
    "settings:read",
    "settings:write_site",
    "settings:write_secrets",
    "integrations:test",
    "audit:read",
    "preview:toggle",
  ]),
  ADMIN: new Set<Permission>([
    "dashboard:read",
    "cms:read",
    "cms:write_draft",
    "cms:submit_review",
    "cms:publish",
    "cms:delete",
    "catalog:read",
    "catalog:write",
    "approvals:read_internal",
    "approvals:write",
    "claims:write",
    "media:read",
    "media:write",
    "media:delete",
    "seo:read",
    "seo:write",
    "seo:write_own_draft",
    "redirects:write",
    "leads:read",
    "leads:write",
    "leads:retry",
    "leads:export",
    "settings:read",
    "settings:write_site",
    "audit:read",
    "preview:toggle",
  ]),
  EDITOR: new Set<Permission>([
    "dashboard:read",
    "cms:read",
    "cms:write_draft",
    "cms:submit_review",
    "catalog:read",
    "media:read",
    "media:write",
    "seo:read",
    "seo:write_own_draft",
  ]),
  SEO_MANAGER: new Set<Permission>([
    "dashboard:read",
    "cms:read",
    "catalog:read",
    "media:read",
    "seo:read",
    "seo:write",
    "redirects:write",
  ]),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_MATRIX[role].has(permission);
}

export function requiresMandatoryMfa(role: Role): boolean {
  return role === "SUPER_ADMIN" || role === "ADMIN";
}

export function listPermissionsForRole(role: Role): Permission[] {
  return [...ROLE_MATRIX[role]];
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  EDITOR: "Editor",
  SEO_MANAGER: "SEO Manager",
};
