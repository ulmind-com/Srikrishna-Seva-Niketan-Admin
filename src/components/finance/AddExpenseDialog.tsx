import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { downloadAuthFile } from "@/lib/download";
import { todayIST } from "@/lib/ist-datetime";
import {
  financeService,
  type ExpenseItem,
  type PaymentMode,
} from "@/services/finance.service";
import type { Employee, Location } from "@/types/models";

const CATEGORY_PRESETS = [
  "Office Rent",
  "Electricity Bill",
  "Fuel / Petrol",
  "Bus Fare / Travel",
  "Staff Food / Tiffin",
  "Office Supplies",
  "Personal / Misc",
  "Maintenance",
];

const MODE_OPTIONS: { value: PaymentMode; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI / QR" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "card", label: "Card" },
  { value: "cheque", label: "Cheque" },
];

interface AddExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locations: Location[];
  employees: Employee[];
  isSuperuser?: boolean;
  defaultLocationId?: string;
  editingExpense?: ExpenseItem | null;
  onSuccess?: () => void;
}

export function AddExpenseDialog({
  open,
  onOpenChange,
  locations,
  employees,
  isSuperuser,
  defaultLocationId,
  editingExpense,
  onSuccess,
}: AddExpenseDialogProps) {
  const qc = useQueryClient();
  const [category, setCategory] = useState("Office Rent");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIST());
  const [mode, setMode] = useState<PaymentMode>("cash");
  const [txnId, setTxnId] = useState("");
  const [employeeId, setEmployeeId] = useState("none");
  const [locationId, setLocationId] = useState(defaultLocationId || "");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setCategory(editingExpense.category || "Office Rent");
      setAmount(String(editingExpense.amount ?? ""));
      setDate(editingExpense.date || todayIST());
      setMode((editingExpense.mode as PaymentMode) || "cash");
      setTxnId(editingExpense.transaction_id || "");
      setEmployeeId(editingExpense.employee_id || "none");
      setLocationId(editingExpense.location_id || defaultLocationId || "");
      setNote(editingExpense.note || "");
    } else {
      setCategory("Office Rent");
      setAmount("");
      setDate(todayIST());
      setMode("cash");
      setTxnId("");
      setEmployeeId("none");
      setLocationId(defaultLocationId || locations[0]?.id || "");
      setNote("");
    }
  }, [open, editingExpense, defaultLocationId, locations]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["expenses-summary"] });
    qc.invalidateQueries({ queryKey: ["expenses"] });
    qc.invalidateQueries({ queryKey: ["payment-history"] });
    qc.invalidateQueries({ queryKey: ["report"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMut = useMutation({
    mutationFn: financeService.createExpense,
    onSuccess: (created) => {
      toast.success(
        `Expense recorded (${created.voucher_no || "EXP"}) · ₹${(created.amount ?? 0).toLocaleString("en-IN")}`
      );
      void downloadAuthFile(
        `/expenses/${created.id}/voucher-pdf`,
        {},
        `${created.voucher_no || "expense-voucher"}.pdf`
      );
      invalidateAll();
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message || "Failed to record expense"),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof financeService.createExpense>[0] }) =>
      financeService.updateExpense(id, payload),
    onSuccess: () => {
      toast.success("Expense updated");
      invalidateAll();
      onSuccess?.();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message || "Failed to update expense"),
  });

  const busy = createMut.isPending || updateMut.isPending;

  const submit = () => {
    const numAmt = Number(amount);
    if (!category.trim() || !Number.isFinite(numAmt) || numAmt <= 0) {
      toast.error("Please enter category and valid amount");
      return;
    }
    const payload = {
      category: category.trim(),
      amount: Math.round(numAmt),
      date: date || undefined,
      mode,
      transaction_id: txnId.trim() || undefined,
      employee_id: employeeId !== "none" ? employeeId : undefined,
      location_id: isSuperuser && locationId ? locationId : undefined,
      note: note.trim() || undefined,
    };
    if (editingExpense) {
      updateMut.mutate({ id: editingExpense.id, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingExpense ? "Edit Expense Entry" : "Record Operating / Staff Expense"}</DialogTitle>
          <DialogDescription>
            Record office rent, electricity, fuel, bus fare, staff food, or personal expenses. Feeds Reports, Net Profit, and generates an official Voucher PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Quick Category</Label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCategory(preset)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    category.toLowerCase() === preset.toLowerCase()
                      ? "border-amber-500 bg-amber-500/15 text-amber-500"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Category Head *</Label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Bus Fare, Fuel, Rent"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Amount (₹) *</Label>
              <Input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Expense Date *</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Mode</Label>
              <Select value={mode} onValueChange={(v) => setMode(v as PaymentMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Staff Member (Optional)</Label>
              <Select value={employeeId} onValueChange={setEmployeeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Office / General" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="none">Office / General (No Staff)</SelectItem>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name} ({e.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isSuperuser && locations.length > 0 ? (
              <div className="space-y-1.5">
                <Label>Branch Office</Label>
                <Select value={locationId} onValueChange={setLocationId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Txn / Bill Ref No</Label>
                <Input
                  value={txnId}
                  onChange={(e) => setTxnId(e.target.value)}
                  placeholder="Optional ref no"
                />
              </div>
            )}
          </div>

          {isSuperuser && locations.length > 0 && (
            <div className="space-y-1.5">
              <Label>Txn / Bill Ref No</Label>
              <Input
                value={txnId}
                onChange={(e) => setTxnId(e.target.value)}
                placeholder="Optional UPI / voucher / bill reference"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Details / Note</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Petrol for patient visit / Tiffin / Monthly electricity"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={busy || !amount || Number(amount) <= 0} onClick={submit}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {editingExpense ? "Save Changes" : "Record Expense & Download Slip"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
