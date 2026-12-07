import type { QueryClient } from "@tanstack/react-query";
import { resourceServices } from "@/services/resources";
import { dashboardService } from "@/services/dashboard.service";
import { settingsService } from "@/services/settings.service";

type LoaderFn = () => Promise<unknown>;

/** Lazy-chunk import map keyed by normalized route path (enables instant hover prefetch). */
export const ROUTE_CHUNK_LOADERS: Record<string, LoaderFn> = {
  "/": () => import("@/pages/DashboardPage"),
  "/employees": () => import("@/pages/resource-pages"),
  "/customers": () => import("@/pages/resource-pages"),
  "/assignments": () => import("@/pages/resource-pages"),
  "/locations": () => import("@/pages/resource-pages"),
  "/categories": () => import("@/pages/resource-pages"),
  "/services": () => import("@/pages/resource-pages"),
  "/equipment": () => import("@/pages/resource-pages"),
  "/blogs": () => import("@/pages/resource-pages"),
  "/careers": () => import("@/pages/resource-pages"),
  "/testimonials": () => import("@/pages/resource-pages"),
  "/faqs": () => import("@/pages/resource-pages"),
  "/staff": () => import("@/pages/resource-pages"),
  "/staff-verification": () => import("@/pages/StaffVerificationPage"),
  "/staff-by-branch": () => import("@/pages/LocationStaffOverviewPage"),
  "/staff-deployment": () => import("@/pages/StaffDeploymentPage"),
  "/attendance": () => import("@/pages/AttendancePage"),
  "/monthly-bills": () => import("@/pages/MonthlyBillsPage"),
  "/general-bills": () => import("@/pages/MonthlyBillsPage"),
  "/payslips": () => import("@/pages/PayslipPage"),
  "/expenses": () => import("@/pages/ExpensesPage"),
  "/payments": () => import("@/pages/PaymentsReceiptsPage"),
  "/reports": () => import("@/pages/ReportsPage"),
  "/bookings": () => import("@/pages/bookings/BookingsPage"),
  "/comprehensive-bookings": () => import("@/pages/bookings/ComprehensiveBookingsPage"),
  "/physio": () => import("@/pages/physio/PhysioRequestsPage"),
  "/rentals": () => import("@/pages/RentalsPage"),
  "/elder-care": () => import("@/pages/ElderCareRequestsPage"),
  "/applications": () => import("@/pages/ApplicationsPage"),
  "/contact": () => import("@/pages/ContactPage"),
  "/videos": () => import("@/pages/VideosPage"),
  "/media": () => import("@/pages/MediaLibraryPage"),
  "/seo": () => import("@/pages/SeoPage"),
  "/settings": () => import("@/pages/SettingsPage"),
  "/category-heroes": () => import("@/pages/CategoryHeroesPage"),
  "/about-page": () => import("@/pages/AboutPageManager"),
  "/comprehensive-services-manager": () => import("@/pages/ComprehensiveServicesPage"),
  "/booking-form": () => import("@/pages/BookingFormManagerPage"),
  "/users": () => import("@/pages/UsersPage"),
  "/roles": () => import("@/pages/RolesPage"),
  "/notifications": () => import("@/pages/NotificationsPage"),
  "/activity": () => import("@/pages/ActivityLogsPage"),
  "/infection-control": () => import("@/pages/InfectionControlPage"),
  "/infection-control-enquiries": () => import("@/pages/InfectionControlEnquiriesPage"),
  "/profile": () => import("@/pages/ProfilePage"),
};

const prefetchedChunks = new Set<string>();

/** Preload a route's JS bundle + seed primary API data on hover/focus before click. */
export function prefetchRoute(to: string, qc?: QueryClient): void {
  const path = to.split("?")[0];
  const loader = ROUTE_CHUNK_LOADERS[path];
  if (loader && !prefetchedChunks.has(path)) {
    prefetchedChunks.add(path);
    void loader().catch(() => prefetchedChunks.delete(path));
  }

  if (!qc) return;

  if (path === "/") {
    void qc.prefetchQuery({
      queryKey: ["dashboard", "stats"],
      queryFn: () => dashboardService.stats(),
      staleTime: 60_000,
    });
  } else if (path === "/employees") {
    void qc.prefetchQuery({
      queryKey: [
        "employees",
        "list",
        { page: 1, page_size: 10, search: undefined, sort_by: "created_at", sort_order: "desc", verification_status: "verified" },
      ],
      queryFn: () =>
        resourceServices.employees.list({
          page: 1,
          page_size: 10,
          sort_by: "created_at",
          sort_order: "desc",
          verification_status: "verified",
        }),
      staleTime: 60_000,
    });
    void qc.prefetchQuery({
      queryKey: ["employee-options:all"],
      queryFn: () => resourceServices.employees.options(),
      staleTime: 300_000,
    });
  } else if (path === "/customers") {
    void qc.prefetchQuery({
      queryKey: [
        "customers",
        "list",
        { page: 1, page_size: 10, search: undefined, sort_by: "created_at", sort_order: "desc" },
      ],
      queryFn: () =>
        resourceServices.customers.list({
          page: 1,
          page_size: 10,
          sort_by: "created_at",
          sort_order: "desc",
        }),
      staleTime: 60_000,
    });
  } else if (path === "/assignments") {
    void qc.prefetchQuery({
      queryKey: [
        "assignments",
        "list",
        { page: 1, page_size: 10, search: undefined, sort_by: "created_at", sort_order: "desc" },
      ],
      queryFn: () =>
        resourceServices.assignments.list({
          page: 1,
          page_size: 10,
          sort_by: "created_at",
          sort_order: "desc",
        }),
      staleTime: 60_000,
    });
  } else if (path === "/locations") {
    void qc.prefetchQuery({
      queryKey: ["locations", "all"],
      queryFn: () => resourceServices.locations.list({ page_size: 100 }),
      staleTime: 120_000,
    });
  }
}

let _warmed = false;

/** Pre-warm shared metadata, locations, and top route bundles during browser idle time. */
export function warmAdminCacheOnIdle(qc: QueryClient): void {
  if (_warmed) return;
  _warmed = true;

  const run = () => {
    void qc.prefetchQuery({
      queryKey: ["locations", "all"],
      queryFn: () => resourceServices.locations.list({ page_size: 100 }),
      staleTime: 300_000,
    });
    void qc.prefetchQuery({
      queryKey: ["employee-options:all"],
      queryFn: () => resourceServices.employees.options(),
      staleTime: 300_000,
    });
    void qc.prefetchQuery({
      queryKey: ["settings", "website"],
      queryFn: () => settingsService.getWebsite(),
      staleTime: 300_000,
    });
    for (const p of ["/", "/employees", "/customers", "/assignments", "/general-bills"]) {
      prefetchRoute(p);
    }
  };

  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1200);
  }
}
