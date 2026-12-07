import { createCrudService } from "./crud.factory";
import { endpoints } from "./api/endpoints";
import { http } from "./api/http";
import type {
  Assignment,
  Blog,
  Category,
  Equipment,
  FAQ,
  Customer,
  Employee,
  Expense,
  Location,
  Payment,
  Service,
  StaffMember,
  Testimonial,
  User,
  Video,
} from "@/types/models";

const baseAssignments = createCrudService<Assignment>(endpoints.assignments.root);
const baseLocations = createCrudService<Location>(endpoints.locations.root);

export interface BranchManagerAssignPayload {
  location_id: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
  login_url?: string;
}

export interface BranchManagerAssignResponse {
  user: User;
  location: Location;
  email_sent: boolean;
}

export const locationService = {
  ...baseLocations,
  assignManager: (payload: BranchManagerAssignPayload) =>
    http.post<BranchManagerAssignResponse>(
      endpoints.locations.assignManager,
      payload
    ),
};

export interface ReplaceStaffPayload {
  new_employee_id: string;
  effective_date: string;
  end_date?: string | null;
  shift?: string;
  start_time?: string;
  end_time?: string | null;
  shift_windows?: { start?: string | null; end?: string | null }[] | null;
  reason?: string;
  customer_daily_rate?: number;
  employee_daily_rate?: number;
  notes?: string;
}

export interface BatchReplaceItemPayload {
  assignment_id: string;
  new_employee_id: string;
  effective_date: string;
  end_date?: string | null;
  shift?: string;
  start_time?: string;
  end_time?: string | null;
  shift_windows?: { start?: string | null; end?: string | null }[] | null;
  reason?: string;
  customer_daily_rate?: number;
  employee_daily_rate?: number;
  notes?: string;
}

export interface MultiStaffItemPayload {
  employee_id: string;
  shift: string;
  start_time?: string;
  end_time?: string;
  customer_daily_rate?: number;
  employee_daily_rate?: number;
  notes?: string;
}

export interface MultiStaffAssignPayload {
  customer_id: string;
  location_id?: string;
  start_date: string;
  end_date?: string;
  duration_days?: number;
  customer_daily_rate?: number;
  employee_daily_rate?: number;
  place_type?: string;
  place_name?: string;
  address?: string;
  dest_lat?: number;
  dest_lng?: number;
  payment_type?: string;
  notes?: string;
  staff_list: MultiStaffItemPayload[];
}

export interface AdminCompleteDutyPayload {
  cash_collected?: boolean;
  cash_amount?: number;
  note?: string;
  received_by?: string;
}

export const assignmentService = {
  ...baseAssignments,
  replaceStaff: (id: string, payload: ReplaceStaffPayload) =>
    http.post<{ previous_assignment: Assignment; new_assignment: Assignment }>(
      endpoints.assignments.replaceStaff(id),
      payload
    ),
  batchReplace: (replacements: BatchReplaceItemPayload[]) =>
    http.post<{ items: { previous_assignment: Assignment; new_assignment: Assignment }[]; count: number }>(
      endpoints.assignments.batchReplace,
      { replacements }
    ),
  multiAssign: (payload: MultiStaffAssignPayload) =>
    http.post<{ items: Assignment[]; count: number }>(
      endpoints.assignments.multiAssign,
      payload
    ),
  completeDuty: (id: string, payload?: AdminCompleteDutyPayload) =>
    http.post<Assignment>(
      endpoints.assignments.complete(id),
      payload ?? {}
    ),
  addBreak: (
    id: string,
    payload: {
      start_date: string;
      end_date: string;
      start_time?: string | null;
      end_time?: string | null;
      reason?: string | null;
    }
  ) => http.post<Assignment>(endpoints.assignments.addBreak(id), payload),
  removeBreak: (id: string, breakId: string) =>
    http.del<Assignment>(endpoints.assignments.removeBreak(id, breakId)),
};

export interface EmployeeFormOptions {
  categories: { label: string; value: string }[];
  genders: { label: string; value: string }[];
  statuses: { label: string; value: string }[];
  id_proof_types: { label: string; value: string; hint?: string }[];
  ratings: { label: string; value: string }[];
}

export const employeeService = {
  ...createCrudService<Employee>(endpoints.employees.root),
  options: () => http.get<EmployeeFormOptions>(endpoints.employees.options),
};

/** CRUD services for the config-driven resource modules. */
export const resourceServices = {
  services: createCrudService<Service>(endpoints.services.root),
  serviceCategories: createCrudService<Category>(endpoints.services.categories),
  equipment: createCrudService<Equipment>(endpoints.equipment.root),
  equipmentCategories: createCrudService<Category>(endpoints.equipment.categories),
  blogs: createCrudService<Blog>(endpoints.blogs.root),
  blogCategories: createCrudService<Category>(endpoints.blogs.categories),
  videos: createCrudService<Video>(endpoints.videos.root),
  testimonials: createCrudService<Testimonial>(endpoints.testimonials.root),
  faqs: createCrudService<FAQ>(endpoints.faqs.root),
  staff: createCrudService<StaffMember>(endpoints.staff.root),
  locations: locationService,
  employees: employeeService,
  customers: createCrudService<Customer>(endpoints.customers.root),
  assignments: assignmentService,
  expenses: createCrudService<Expense>(endpoints.expenses.root),
  payments: createCrudService<Payment>(endpoints.payments.root),
};
