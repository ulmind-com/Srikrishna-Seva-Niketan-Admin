import { Suspense, lazy, type ComponentType } from "react";
import { Routes, Route } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "./ProtectedRoute";

/* eslint-disable @typescript-eslint/no-explicit-any */
function lazyNamed<T extends Record<string, ComponentType<any>>>(
  loader: () => Promise<T>,
  key: keyof T
) {
  return lazy(() => loader().then((m) => ({ default: m[key] })));
}

const LoginPage = lazyNamed(() => import("@/pages/LoginPage"), "LoginPage");
const DashboardPage = lazyNamed(() => import("@/pages/DashboardPage"), "DashboardPage");

const CategoriesPage = lazyNamed(() => import("@/pages/resource-pages"), "CategoriesPage");
const ServicesPage = lazyNamed(() => import("@/pages/resource-pages"), "ServicesPage");
const EquipmentPage = lazyNamed(() => import("@/pages/resource-pages"), "EquipmentPage");
const BlogsPage = lazyNamed(() => import("@/pages/resource-pages"), "BlogsPage");
const CareersPage = lazyNamed(() => import("@/pages/resource-pages"), "CareersPage");
const TestimonialsPage = lazyNamed(() => import("@/pages/resource-pages"), "TestimonialsPage");
const FaqPage = lazyNamed(() => import("@/pages/resource-pages"), "FaqPage");
const StaffPage = lazyNamed(() => import("@/pages/resource-pages"), "StaffPage");
const LocationsPage = lazyNamed(() => import("@/pages/resource-pages"), "LocationsPage");
const EmployeesPage = lazyNamed(() => import("@/pages/resource-pages"), "EmployeesPage");
const CustomersPage = lazyNamed(() => import("@/pages/resource-pages"), "CustomersPage");
const AssignmentsPage = lazyNamed(() => import("@/pages/resource-pages"), "AssignmentsPage");

const ExpensesPage = lazyNamed(() => import("@/pages/ExpensesPage"), "ExpensesPage");
const EmployeeIdCardPage = lazyNamed(() => import("@/pages/EmployeeIdCardPage"), "EmployeeIdCardPage");
const EmployeeDocumentsPage = lazyNamed(() => import("@/pages/EmployeeDocumentsPage"), "EmployeeDocumentsPage");
const StaffVerificationPage = lazyNamed(() => import("@/pages/StaffVerificationPage"), "StaffVerificationPage");
const LocationStaffOverviewPage = lazyNamed(() => import("@/pages/LocationStaffOverviewPage"), "LocationStaffOverviewPage");
const StaffDeploymentPage = lazyNamed(() => import("@/pages/StaffDeploymentPage"), "StaffDeploymentPage");
const AttendancePage = lazyNamed(() => import("@/pages/AttendancePage"), "AttendancePage");
const PayslipPage = lazyNamed(() => import("@/pages/PayslipPage"), "PayslipPage");
const PaymentsReceiptsPage = lazyNamed(() => import("@/pages/PaymentsReceiptsPage"), "PaymentsReceiptsPage");
const CustomerAgreementPage = lazyNamed(() => import("@/pages/CustomerAgreementPage"), "CustomerAgreementPage");
const CustomerBillPage = lazyNamed(() => import("@/pages/CustomerBillPage"), "CustomerBillPage");
const MonthlyBillsPage = lazyNamed(() => import("@/pages/MonthlyBillsPage"), "MonthlyBillsPage");

const StaffLoginPage = lazyNamed(() => import("@/pages/staff/StaffLoginPage"), "StaffLoginPage");
const StaffForgotPasswordPage = lazyNamed(() => import("@/pages/staff/StaffForgotPasswordPage"), "StaffForgotPasswordPage");
const StaffRegisterPage = lazyNamed(() => import("@/pages/staff/StaffRegisterPage"), "StaffRegisterPage");
const StaffOnboardingPage = lazyNamed(() => import("@/pages/staff/StaffOnboardingPage"), "StaffOnboardingPage");
const StaffStatusPage = lazyNamed(() => import("@/pages/staff/StaffStatusPage"), "StaffStatusPage");

const ReportsPage = lazyNamed(() => import("@/pages/ReportsPage"), "ReportsPage");
const VideosPage = lazyNamed(() => import("@/pages/VideosPage"), "VideosPage");
const BookingsPage = lazyNamed(() => import("@/pages/bookings/BookingsPage"), "BookingsPage");
const ComprehensiveBookingsPage = lazyNamed(() => import("@/pages/bookings/ComprehensiveBookingsPage"), "ComprehensiveBookingsPage");
const PhysioRequestsPage = lazyNamed(() => import("@/pages/physio/PhysioRequestsPage"), "PhysioRequestsPage");
const RentalsPage = lazyNamed(() => import("@/pages/RentalsPage"), "RentalsPage");
const ElderCareRequestsPage = lazy(() => import("@/pages/ElderCareRequestsPage"));
const ApplicationsPage = lazyNamed(() => import("@/pages/ApplicationsPage"), "ApplicationsPage");
const ContactPage = lazyNamed(() => import("@/pages/ContactPage"), "ContactPage");
const MediaLibraryPage = lazyNamed(() => import("@/pages/MediaLibraryPage"), "MediaLibraryPage");
const SeoPage = lazyNamed(() => import("@/pages/SeoPage"), "SeoPage");
const SettingsPage = lazyNamed(() => import("@/pages/SettingsPage"), "SettingsPage");
const CategoryHeroesPage = lazyNamed(() => import("@/pages/CategoryHeroesPage"), "CategoryHeroesPage");
const AboutPageManager = lazyNamed(() => import("@/pages/AboutPageManager"), "AboutPageManager");
const ComprehensiveServicesPage = lazyNamed(() => import("@/pages/ComprehensiveServicesPage"), "ComprehensiveServicesPage");
const BookingFormManagerPage = lazyNamed(() => import("@/pages/BookingFormManagerPage"), "BookingFormManagerPage");
const UsersPage = lazyNamed(() => import("@/pages/UsersPage"), "UsersPage");
const RolesPage = lazyNamed(() => import("@/pages/RolesPage"), "RolesPage");
const NotificationsPage = lazyNamed(() => import("@/pages/NotificationsPage"), "NotificationsPage");
const ActivityLogsPage = lazyNamed(() => import("@/pages/ActivityLogsPage"), "ActivityLogsPage");
const ProfilePage = lazyNamed(() => import("@/pages/ProfilePage"), "ProfilePage");
const InfectionControlPage = lazyNamed(() => import("@/pages/InfectionControlPage"), "InfectionControlPage");
const InfectionControlEnquiriesPage = lazyNamed(() => import("@/pages/InfectionControlEnquiriesPage"), "InfectionControlEnquiriesPage");
const NotFoundPage = lazyNamed(() => import("@/pages/ErrorPages"), "NotFoundPage");

function RouteFallback() {
  return (
    <div className="grid h-64 place-items-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* ---- Self-service staff portal (own auth, outside the admin shell) ---- */}
        <Route path="/staff/login" element={<StaffLoginPage />} />
        <Route path="/staff/forgot-password" element={<StaffForgotPasswordPage />} />
        <Route path="/staff/register" element={<StaffRegisterPage />} />
        <Route path="/staff/onboarding" element={<StaffOnboardingPage />} />
        <Route path="/staff-portal" element={<StaffStatusPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/comprehensive-bookings" element={<ComprehensiveBookingsPage />} />
            <Route path="/physio" element={<PhysioRequestsPage />} />
            <Route path="/equipment" element={<EquipmentPage />} />
            <Route path="/rentals" element={<RentalsPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/locations" element={<LocationsPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/employees/:id/id-card" element={<EmployeeIdCardPage />} />
            <Route path="/employees/:id/documents" element={<EmployeeDocumentsPage />} />
            <Route path="/staff-verification" element={<StaffVerificationPage />} />
            <Route path="/staff-by-branch" element={<LocationStaffOverviewPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/:id/agreement" element={<CustomerAgreementPage />} />
            <Route path="/assignments" element={<AssignmentsPage />} />
            <Route path="/staff-deployment" element={<StaffDeploymentPage />} />
            <Route path="/assignments/:id/bill" element={<CustomerBillPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/monthly-bills" element={<MonthlyBillsPage />} />
            <Route path="/general-bills" element={<MonthlyBillsPage />} />
            <Route path="/payslips" element={<PayslipPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/payments" element={<PaymentsReceiptsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/blogs" element={<BlogsPage />} />
            <Route path="/videos" element={<VideosPage />} />
            <Route path="/testimonials" element={<TestimonialsPage />} />
            <Route path="/faqs" element={<FaqPage />} />
            <Route path="/elder-care" element={<ElderCareRequestsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/media" element={<MediaLibraryPage />} />
            <Route path="/seo" element={<SeoPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/category-heroes" element={<CategoryHeroesPage />} />
            <Route path="/about-page" element={<AboutPageManager />} />
            <Route path="/comprehensive-services-manager" element={<ComprehensiveServicesPage />} />
            <Route path="/booking-form" element={<BookingFormManagerPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/activity" element={<ActivityLogsPage />} />
            <Route path="/infection-control" element={<InfectionControlPage />} />
            <Route path="/infection-control-enquiries" element={<InfectionControlEnquiriesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
