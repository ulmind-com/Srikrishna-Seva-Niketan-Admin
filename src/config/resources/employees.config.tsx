import { Link } from "react-router-dom";
import { UserPlus, IdCard } from "lucide-react";
import type { Employee } from "@/types/models";
import { resourceServices } from "@/services/resources";
import type { ResourceConfig } from "@/components/resource/types";
import { Badge } from "@/components/ui/badge";
import { BranchName } from "@/components/common/BranchName";
import { BoolCell, DateCell, MediaCell } from "./cells";
import { branchField } from "./branch-field";

const STATUS_VARIANT: Record<string, "success" | "secondary" | "warning" | "danger"> = {
  available: "success",
  assigned: "secondary",
  on_leave: "warning",
  inactive: "danger",
};

export const employeesConfig: ResourceConfig<Employee> = {
  name: "Employee",
  titlePlural: "Staff Register",
  description:
    "Register and manage field staff — nurses, aayas, attendants, physios. Generate printable ID cards.",
  icon: <UserPlus />,
  service: resourceServices.employees,
  queryKey: "employees",
  permission: "employees",
  defaultSort: "created_at",
  formWidth: "xl",
  getRowTitle: (row) => row.name,
  // Staff Register shows verified staff only by default; those still under
  // verification live in Staff Verification until approved. Admins can switch
  // the Verification filter to see pending/all.
  defaultFilters: { verification_status: "verified" },
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { label: "Available", value: "available" },
        { label: "Assigned", value: "assigned" },
        { label: "On Leave", value: "on_leave" },
        { label: "Inactive", value: "inactive" },
      ],
    },
    {
      key: "category",
      label: "Category",
      options: [
        { label: "Nurse", value: "nurse" },
        { label: "Aaya", value: "aaya" },
        { label: "Attendant", value: "attendant" },
        { label: "Physio", value: "physio" },
        { label: "Other", value: "other" },
      ],
    },
    {
      key: "verification_status",
      label: "Verification",
      options: [
        { label: "Verified Only", value: "verified" },
        { label: "Pending Review", value: "pending" },
      ],
    },
  ],
  columns: [
    {
      header: "Staff",
      cell: (r) => (
        <MediaCell
          image={r.photo}
          title={r.name}
          subtitle={r.code}
          verified={r.verification_status === "verified"}
        />
      ),
    },
    {
      header: "Category",
      cell: (r) => (
        <Badge variant="secondary" className="capitalize">
          {r.category === "other" && r.other_category ? r.other_category : r.category}
        </Badge>
      ),
    },
    { header: "Phone", cell: (r) => <span className="text-sm">{r.phone}</span> },
    {
      header: "Branch",
      cell: (r) => <BranchName id={r.location_id} className="text-sm" />,
    },
    {
      header: "Status",
      cell: (r) => (
        <Badge variant={STATUS_VARIANT[r.status] ?? "outline"} className="capitalize">
          {r.status.replace("_", " ")}
        </Badge>
      ),
    },
    {
      header: "ID Card",
      cell: (r) => (
        <Link
          to={`/employees/${r.id}/documents`}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <IdCard className="h-3.5 w-3.5" /> View
        </Link>
      ),
    },
    { header: "Active", cell: (r) => <BoolCell value={r.is_active} /> },
    { header: "Updated", cell: (r) => <DateCell value={r.updated_at} /> },
  ],
  fields: [
    { name: "name", label: "Full Name", type: "text", required: true, section: "Personal", colSpan: 2 },
    { name: "phone", label: "Mobile Number", type: "text", required: true, section: "Personal" },
    { name: "alt_phone", label: "Alternate Number (বিকল্প নম্বর)", type: "text", section: "Personal" },
    {
      name: "email",
      label: "Email Address (ইমেল ঠিকানা)",
      type: "email",
      section: "Personal",
      helper: "Optional — enables staff portal mobile app login",
    },
    {
      name: "dob",
      label: "Date of Birth (জন্ম তারিখ)",
      type: "date",
      section: "Personal",
    },
    {
      name: "gender",
      label: "Gender",
      type: "select",
      section: "Personal",
      dynamicOptions: {
        queryKey: "employee-options:genders",
        fetch: async () => (await resourceServices.employees.options()).genders,
      },
    },
    {
      name: "category",
      label: "Category",
      type: "select",
      required: true,
      defaultValue: "nurse",
      section: "Personal",
      dynamicOptions: {
        queryKey: "employee-options:categories",
        fetch: async () => (await resourceServices.employees.options()).categories,
      },
    },
    {
      name: "other_category",
      label: "Specify Other Category / Role",
      type: "text",
      placeholder: "e.g. Ward Boy, Cook, Caregiver",
      section: "Personal",
      showWhen: { field: "category", in: ["other"] },
    },
    branchField(),
    { name: "experience", label: "Total Experience", type: "text", placeholder: "e.g. 3 years", section: "Professional Details" },
    {
      name: "previous_employer",
      label: "Previous Employer (পূর্ববর্তী নিয়োগকর্তা)",
      type: "text",
      placeholder: "Hospital / agency / family (optional)",
      section: "Professional Details",
    },
    {
      name: "work_history",
      label: "Nature of work handled (কাজের ধরন)",
      type: "textarea",
      placeholder: "Describe patients cared for, duties handled, shifts worked (optional)...",
      section: "Professional Details",
      colSpan: 2,
    },
    { name: "address", label: "Address", type: "textarea", section: "Address", colSpan: 2 },
    { name: "city", label: "City", type: "text", section: "Address" },
    { name: "pincode", label: "Pincode", type: "text", section: "Address" },
    {
      name: "id_proof_type",
      label: "ID Proof Type (পরিচয়পত্রের ধরন)",
      type: "select",
      section: "Documents",
      dynamicOptions: {
        queryKey: "employee-options:id_proof_types",
        fetch: async () =>
          (await resourceServices.employees.options()).id_proof_types.map((t) => ({
            label: t.label,
            value: t.value,
          })),
      },
    },
    {
      name: "id_proof_number",
      label: "ID Proof Number (পরিচয়পত্র নম্বর)",
      type: "text",
      placeholder: "e.g. Aadhaar / Voter ID / PAN number",
      section: "Documents",
    },
    {
      name: "documents",
      label: "Identity Documents (Uploads)",
      type: "documents",
      folder: "ssn/employees/id-proof",
      section: "Documents",
      colSpan: 2,
      helper: "Optional — upload one or more ID proof photos/PDFs (Aadhaar, Voter ID, PAN, etc.).",
    },
    { name: "photo", label: "Photo (current)", type: "image", folder: "ssn/employees/photos", section: "Documents" },
    { name: "signature", label: "Signature / Thumb Impression", type: "image", folder: "ssn/employees/signatures", section: "Documents" },
    {
      name: "status",
      label: "Status",
      type: "select",
      defaultValue: "available",
      section: "Employment",
      dynamicOptions: {
        queryKey: "employee-options:statuses",
        fetch: async () => (await resourceServices.employees.options()).statuses,
      },
    },
    { name: "daily_rate", label: "Daily Rate / Payout (₹)", type: "number", min: 0, section: "Employment" },
    {
      name: "join_date",
      label: "Date of Joining (যোগদানের তারিখ)",
      type: "date",
      section: "Employment",
      helper: "Prints as Date of Joining on the staff agreement. Defaults to today if left blank.",
    },
    {
      name: "rating",
      label: "Rating",
      type: "select",
      defaultValue: "5",
      section: "Employment",
      dynamicOptions: {
        queryKey: "employee-options:ratings",
        fetch: async () => (await resourceServices.employees.options()).ratings,
      },
    },
    { name: "notes", label: "Notes", type: "textarea", section: "Employment", colSpan: 2 },
    { name: "is_active", label: "Active", type: "switch", defaultValue: true, section: "Employment" },
  ],
};
