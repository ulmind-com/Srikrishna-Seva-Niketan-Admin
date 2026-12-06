import { resourceServices } from "@/services/resources";
import type { FieldConfig, FieldOption } from "@/components/resource/types";
import type { ListParams, Paginated } from "@/types/api";
import { STORAGE_KEYS } from "@/config/env";
import { resolveStaffDutyBadge } from "@/lib/staff-status";
import type { Assignment } from "@/types/models";

/** Fetch every page from a paginated resource endpoint (avoids arbitrary 100-item cutoffs). */
export async function fetchAllPages<T>(
  listFn: (params?: ListParams) => Promise<Paginated<T>>,
  params: ListParams = {},
): Promise<T[]> {
  const pageSize = params.page_size ?? 500;
  const all: T[] = [];
  let page = 1;
  while (true) {
    const res = await listFn({ ...params, page, page_size: pageSize });
    all.push(...res.items);
    if (!res.pagination?.has_next || res.items.length === 0 || page >= (res.pagination?.total_pages ?? 1)) {
      break;
    }
    page += 1;
  }
  return all;
}

/** The signed-in user's scoping, read from storage (no React context needed). */
function currentScope(): { isSuper: boolean; locationIds: string[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.user);
    if (!raw) return { isSuper: false, locationIds: [] };
    const u = JSON.parse(raw) as {
      is_superuser?: boolean;
      location_ids?: string[];
    };
    return {
      isSuper: Boolean(u.is_superuser),
      locationIds: u.location_ids ?? [],
    };
  } catch {
    return { isSuper: false, locationIds: [] };
  }
}

/** Shared loader for branch/location select options (used by employees,
 *  customers, assignments, expenses and payments forms).
 *
 *  A branch manager only ever sees their own branch(es), so they cannot even
 *  pick another branch — matching the backend, which rejects cross-branch
 *  writes outright. */
export async function loadBranchOptions() {
  const res = await resourceServices.locations.list({ page_size: 100 });
  const { isSuper, locationIds } = currentScope();
  const items =
    isSuper || locationIds.length === 0
      ? res.items
      : res.items.filter((b) => locationIds.includes(b.id));
  return items.map((b) => ({ label: `${b.name} (${b.code})`, value: b.id }));
}

/** Branch id → readable name, so pickers can show which branch a record is in. */
async function branchNames(): Promise<Record<string, string>> {
  try {
    const res = await resourceServices.locations.list({ page_size: 100 });
    return Object.fromEntries(res.items.map((b) => [b.id, b.name]));
  } catch {
    // A missing branch name must never stop the picker from listing people.
    return {};
  }
}

/** Loader for customer select options (assignments, payments forms). */
export async function loadCustomerOptions() {
  const [customers, names] = await Promise.all([
    fetchAllPages(resourceServices.customers.list),
    branchNames(),
  ]);
  return customers
    .map((c) => ({
      label: [`${c.name} (${c.code})`, names[c.location_id]]
        .filter(Boolean)
        .join(" · "),
      value: c.id,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Loader for employee select options (assignments forms) with live duty/availability status. */
export async function loadEmployeeOptions(): Promise<FieldOption[]> {
  const [employees, names, assignmentItems] = await Promise.all([
    fetchAllPages(resourceServices.employees.list, { all_branches: true }),
    branchNames(),
    fetchAllPages(resourceServices.assignments.list, {
      page_size: 500,
      sort_by: "start_date",
      sort_order: "desc",
    }).catch((): Assignment[] => []),
  ]);

  const byEmployee = new Map<string, Assignment[]>();
  for (const a of assignmentItems) {
    const list = byEmployee.get(a.employee_id) ?? [];
    list.push(a);
    byEmployee.set(a.employee_id, list);
  }

  return employees
    .filter((e) => (e.verification_status ?? "verified") === "verified")
    .map((e) => {
      const empAssignments = byEmployee.get(e.id) ?? [];
      const badge = resolveStaffDutyBadge(e, empAssignments);
      const subParts = [e.category, names[e.location_id], badge.detail].filter(Boolean);
      return {
        label: e.code ? `${e.name} (${e.code})` : e.name,
        sublabel: subParts.join(" · "),
        badgeText: badge.text,
        badgeTone: badge.tone,
        keywords: `${e.phone ?? ""} ${e.category ?? ""} ${names[e.location_id] ?? ""} ${badge.text}`,
        value: e.id,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** A ready-made `location_id` form field backed by the live branch list. */
export function branchField(overrides: Partial<FieldConfig> = {}): FieldConfig {
  return {
    name: "location_id",
    label: "Branch",
    type: "select",
    required: true,
    section: "Branch",
    placeholder: "Select branch…",
    helper: "The branch this record belongs to.",
    dynamicOptions: { queryKey: "branches", fetch: loadBranchOptions },
    ...overrides,
  };
}
