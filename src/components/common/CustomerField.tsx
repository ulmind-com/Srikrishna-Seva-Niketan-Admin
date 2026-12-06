import { useMemo, useState } from "react";
import type { Control } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { resourceServices } from "@/services/resources";
import { describeError } from "@/services/api/client";
import { fetchAllPages, loadBranchOptions } from "@/config/resources/branch-field";
import { AsyncSelect } from "@/components/common/AsyncSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Customer picker for the assignment form — shows customers across ALL branches
 * independently of the selected staff member's branch, so any staff can be assigned
 * to any customer regardless of branch.
 */
export function CustomerField({
  value,
  onChange,
  id,
}: {
  value?: string;
  onChange: (value: string) => void;
  id?: string;
  control?: Control<Record<string, unknown>>;
}) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    phone: string;
    billing_rate: string;
    location_id: string;
  }>({
    name: "",
    phone: "",
    billing_rate: "",
    location_id: "",
  });

  const customersQ = useQuery({
    queryKey: ["assignment-customers-raw"],
    queryFn: () => fetchAllPages(resourceServices.customers.list),
    staleTime: 60_000,
  });
  const branches = useQuery({
    queryKey: ["field-options", "branches"],
    queryFn: loadBranchOptions,
    staleTime: 60_000,
  });

  const branchName = (lid?: string | null) =>
    branches.data?.find((b) => b.value === lid)?.label ?? "";

  const allCustomers = useMemo(() => customersQ.data ?? [], [customersQ.data]);

  const options = useMemo(() => {
    return allCustomers
      .map((c) => ({
        label: [`${c.name} (${c.code})`, branchName(c.location_id)]
          .filter(Boolean)
          .join(" · "),
        value: c.id,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allCustomers, branches.data]);

  const effectiveLocationId =
    form.location_id || branches.data?.[0]?.value || "";

  const createMutation = useMutation({
    mutationFn: () =>
      resourceServices.customers.create({
        name: form.name.trim(),
        phone: form.phone.trim(),
        billing_rate: form.billing_rate ? Number(form.billing_rate) : undefined,
        location_id: effectiveLocationId || undefined,
      } as never),
    onSuccess: (customer) => {
      qc.invalidateQueries({ queryKey: ["assignment-customers-raw"] });
      qc.invalidateQueries({ queryKey: ["field-options", "customer-options"] });
      onChange(customer.id);
      setAdding(false);
      setForm({ name: "", phone: "", billing_rate: "", location_id: "" });
      toast.success("Customer added");
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const canCreate =
    form.name.trim().length >= 2 &&
    form.phone.trim().length >= 4 &&
    Boolean(effectiveLocationId);

  if (adding) {
    return (
      <div className="rounded-xl border border-border bg-muted/30 p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium">New customer</p>
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Cancel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <div>
            <Label className="text-xs">Name</Label>
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Customer's full name"
            />
          </div>
          <div>
            <Label className="text-xs">Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="Mobile number"
            />
          </div>
          <div>
            <Label className="text-xs">Contract Amount (₹)</Label>
            <Input
              type="number"
              value={form.billing_rate}
              onChange={(e) => setForm((f) => ({ ...f, billing_rate: e.target.value }))}
              placeholder="e.g. 13500"
            />
          </div>
          <div>
            <Label className="text-xs">Branch</Label>
            <select
              value={effectiveLocationId}
              onChange={(e) =>
                setForm((f) => ({ ...f, location_id: e.target.value }))
              }
              className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {!branches.data?.length && (
                <option value="">Loading branches…</option>
              )}
              {(branches.data ?? []).map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => createMutation.mutate()}
              disabled={!canCreate || createMutation.isPending}
            >
              {createMutation.isPending ? "Adding…" : "Add customer"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAdding(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <AsyncSelect
        id={id}
        value={value}
        onChange={onChange}
        options={options}
        isLoading={customersQ.isLoading}
        isError={customersQ.isError}
        onRetry={() => void customersQ.refetch()}
        placeholder="Select customer…"
        emptyMessage="No customers yet — add one below."
      />
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        <Plus className="h-3.5 w-3.5" /> New customer
      </button>
    </div>
  );
}
