import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import {
  CalendarDays,
  Download,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { http } from "@/services/api/http";
import { endpoints } from "@/services/api/endpoints";
import { financeService, type ExpenseItem } from "@/services/finance.service";
import type { Employee, Location } from "@/types/models";
import { AddExpenseDialog } from "@/components/finance/AddExpenseDialog";
import { downloadAuthFile } from "@/lib/download";
import {
  currentMonthIST,
  currentMonthRangeIST,
  formatSlashDateIST,
  nowIST,
} from "@/lib/ist-datetime";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const inr = (n?: number | null) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

export function ExpensesPage() {
  const { user, hasPermission } = useAuth();
  const can = hasPermission;
  const qc = useQueryClient();
  const monthRange = useMemo(() => currentMonthRangeIST(), []);

  const [startDate, setStartDate] = useState(monthRange.start);
  const [endDate, setEndDate] = useState(monthRange.end);
  const [quickMonth, setQuickMonth] = useState(currentMonthIST());
  const [branch, setBranch] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"daily" | "vouchers">("daily");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseItem | null>(null);

  const validRange = !!startDate && !!endDate && endDate >= startDate;
  const locParam = branch !== "all" ? branch : undefined;

  const { data: locData } = useQuery({
    queryKey: ["locations-all"],
    queryFn: () => http.list<Location>(endpoints.locations.root, { page_size: 100 }),
    enabled: !!user?.is_superuser,
    staleTime: 300_000,
  });
  const locations = locData?.items ?? [];

  const { data: empData } = useQuery({
    queryKey: ["verified-staff-all"],
    queryFn: () => http.list<Employee>(endpoints.employees.root, { page_size: 200 }),
    staleTime: 60_000,
  });
  const employees = (empData?.items ?? []).filter(
    (e) => (e.verification_status ?? "verified") === "verified"
  );

  const ledgerQ = useQuery({
    queryKey: ["expenses-summary", startDate, endDate, branch, categoryFilter, search],
    queryFn: () =>
      financeService.expenseLedger({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        location_id: locParam,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        search: search || undefined,
      }),
    enabled: validRange,
    staleTime: 5_000,
  });

  const deleteMut = useMutation({
    mutationFn: financeService.deleteExpense,
    onSuccess: () => {
      toast.success("Expense deleted");
      qc.invalidateQueries({ queryKey: ["expenses-summary"] });
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["payment-history"] });
      qc.invalidateQueries({ queryKey: ["report"] });
      qc.invalidateQueries({ queryKey: ["reports"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: Error) => toast.error(err.message || "Delete failed"),
  });

  const applyMonthPreset = (ym: string) => {
    if (!ym) return;
    setQuickMonth(ym);
    const [y, m] = ym.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    setStartDate(`${ym}-01`);
    setEndDate(`${ym}-${String(lastDay).padStart(2, "0")}`);
  };

  const applyRangePreset = (preset: "this_month" | "last_15" | "last_30" | "last_month") => {
    const today = nowIST();
    if (preset === "this_month") {
      const r = currentMonthRangeIST();
      setStartDate(r.start);
      setEndDate(r.end);
      setQuickMonth(r.start.slice(0, 7));
    } else if (preset === "last_15") {
      setStartDate(today.minus({ days: 14 }).toISODate() || "");
      setEndDate(today.toISODate() || "");
      setQuickMonth("");
    } else if (preset === "last_30") {
      setStartDate(today.minus({ days: 29 }).toISODate() || "");
      setEndDate(today.toISODate() || "");
      setQuickMonth("");
    } else if (preset === "last_month") {
      const prev = today.minus({ months: 1 });
      setStartDate(prev.startOf("month").toISODate() || "");
      setEndDate(prev.endOf("month").toISODate() || "");
      setQuickMonth(prev.toFormat("yyyy-MM"));
    }
  };

  const s = ledgerQ.data?.summary;
  const items = ledgerQ.data?.items ?? [];
  const dailyRows = ledgerQ.data?.daily_breakdown ?? [];
  const categories = Object.keys(s?.by_category ?? {}).filter((c) => c !== "engagement expense");

  return (
    <div className="space-y-6">
      <Helmet>
        <title>Expenses</title>
      </Helmet>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-amber-500" />
            Expenses &amp; Daily Cost Ledger (খরচার হিসাব)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track date-wise office rent, fuel, bus fare, electricity, staff food &amp; per-duty expenses. Feeds Profit &amp; Loss, Reports, and Payment History.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void downloadAuthFile(
                "/expenses/ledger/pdf",
                {
                  start_date: startDate || undefined,
                  end_date: endDate || undefined,
                  location_id: locParam,
                  category: categoryFilter !== "all" ? categoryFilter : undefined,
                  search: search || undefined,
                },
                `expense_statement_${startDate}_to_${endDate}.pdf`
              )
            }
          >
            <Download className="mr-1.5 h-4 w-4" /> Export Statement PDF
          </Button>
          {can("expenses:create") && (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Add Expense
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-border bg-card p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voucher, category, staff, note..."
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">From</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setQuickMonth("");
              }}
              className="w-[155px]"
            />
            <span className="text-xs font-medium text-muted-foreground">To</span>
            <Input
              type="date"
              min={startDate}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setQuickMonth("");
              }}
              className="w-[155px]"
            />
          </div>
          <Input
            type="month"
            value={quickMonth}
            onChange={(e) => applyMonthPreset(e.target.value)}
            className="w-[175px]"
          />
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[165px]">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {user?.is_superuser && locations.length > 0 && (
            <Select value={branch} onValueChange={setBranch}>
              <SelectTrigger className="w-[165px]">
                <SelectValue placeholder="All branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All branches</SelectItem>
                {locations.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>Quick Range:</span>
            <Button type="button" variant="outline" size="sm" className="h-6 px-2.5 text-[11px]" onClick={() => applyRangePreset("this_month")}>
              This Month
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-6 px-2.5 text-[11px]" onClick={() => applyRangePreset("last_15")}>
              Last 15 Days
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-6 px-2.5 text-[11px]" onClick={() => applyRangePreset("last_30")}>
              Last 30 Days
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-6 px-2.5 text-[11px]" onClick={() => applyRangePreset("last_month")}>
              Previous Month
            </Button>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={viewMode === "daily" ? "default" : "outline"}
              className="h-7 text-xs"
              onClick={() => setViewMode("daily")}
            >
              <CalendarDays className="mr-1 h-3.5 w-3.5" /> Date-wise View
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === "vouchers" ? "default" : "outline"}
              className="h-7 text-xs"
              onClick={() => setViewMode("vouchers")}
            >
              All Vouchers ({items.length})
            </Button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Operating / Office / Travel Expenses</p>
          <p className="mt-1 text-2xl font-bold text-amber-500">{inr(s?.operating_total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{s?.count ?? 0} voucher entries</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Per-Assignment Duty Expenses</p>
          <p className="mt-1 text-2xl font-bold text-indigo-400">
            {inr((s?.duty_expense_total ?? 0) + (s?.ongoing_duty_expense_total ?? 0))}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {s?.duty_count ?? 0} duties · Closed: {inr(s?.duty_expense_total)} · Ongoing: {inr(s?.ongoing_duty_expense_total)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Combined Total Expenses (মোট খরচা)</p>
          <p className="mt-1 text-2xl font-bold text-rose-500">{inr(s?.combined_total)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatSlashDateIST(startDate)} – {formatSlashDateIST(endDate)}
          </p>
        </div>
      </div>

      {/* Date-wise OR All Vouchers View */}
      {ledgerQ.isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : viewMode === "daily" ? (
        <div className="space-y-3">
          {dailyRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              No expenses recorded in this date range.
            </div>
          ) : (
            dailyRows.map((day) => (
              <div key={day.date} className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 px-4 py-2.5 border-b border-border">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-amber-500" />
                    <span className="font-semibold text-sm">{formatSlashDateIST(day.date)}</span>
                    <Badge variant="secondary" className="text-[11px]">{day.count} entries</Badge>
                  </div>
                  <div className="text-sm font-bold text-rose-500 tabular-nums">
                    Day Total: {inr(day.total_amount)}
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {day.items.map((it) => {
                    const fullItem = items.find((x) => x.id === it.id);
                    return (
                      <div key={`${it.source}-${it.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-amber-500 text-xs">{it.voucher_no}</span>
                            <span className="font-medium capitalize">{it.category}</span>
                            {it.employee_name && (
                              <Badge variant="outline" className="text-[11px]">{it.employee_name}</Badge>
                            )}
                          </div>
                          {it.note && <p className="text-xs text-muted-foreground">{it.note}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-rose-500 tabular-nums">{inr(it.amount)}</span>
                          {it.source === "operating" && fullItem && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() =>
                                  void downloadAuthFile(
                                    `/expenses/${fullItem.id}/voucher-pdf`,
                                    {},
                                    `${fullItem.voucher_no || "expense-voucher"}.pdf`
                                  )
                                }
                              >
                                <Download className="mr-1 h-3 w-3" /> Slip PDF
                              </Button>
                              {can("expenses:update") && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2"
                                  onClick={() => {
                                    setEditing(fullItem);
                                    setDialogOpen(true);
                                  }}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {can("expenses:delete") && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-rose-500"
                                  onClick={() => deleteMut.mutate(fullItem.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Voucher</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Staff / Branch</th>
                  <th className="px-3 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((ex) => {
                  const isOperating = (ex.source ?? "operating") === "operating";
                  return (
                    <tr key={ex.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 tabular-nums">{formatSlashDateIST(ex.date)}</td>
                      <td className="px-3 py-3 font-semibold text-amber-500">{ex.voucher_no || "EXP"}</td>
                      <td className="px-3 py-3">
                        <Badge variant="secondary" className="capitalize">{ex.category}</Badge>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <p className="font-medium">{ex.employee_name || "Office / General"}</p>
                        <p className="text-muted-foreground">{ex.location_name || "Branch"}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted-foreground">{ex.note || "—"}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-500 tabular-nums">{inr(ex.amount)}</td>
                      <td className="px-3 py-3 text-right space-x-1">
                        {isOperating ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() =>
                                void downloadAuthFile(
                                  `/expenses/${ex.id}/voucher-pdf`,
                                  {},
                                  `${ex.voucher_no || "expense-voucher"}.pdf`
                                )
                              }
                            >
                              <Download className="mr-1 h-3 w-3" /> Slip PDF
                            </Button>
                            {can("expenses:update") && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2"
                                onClick={() => {
                                  setEditing(ex);
                                  setDialogOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {can("expenses:delete") && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-rose-500"
                                onClick={() => deleteMut.mutate(ex.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </>
                        ) : ex.assignment_id && !ex.is_ongoing ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() =>
                              void downloadAuthFile(
                                `/assignments/${ex.assignment_id}/bill-pdf`,
                                {},
                                `bill_${ex.customer_name || "client"}.pdf`
                              )
                            }
                          >
                            <Download className="mr-1 h-3 w-3" /> Bill PDF
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-cyan-400 border-cyan-500/30">
                            Running
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      No operating expenses found for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AddExpenseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        locations={locations}
        employees={employees}
        isSuperuser={user?.is_superuser}
        defaultLocationId={branch !== "all" ? branch : undefined}
        editingExpense={editing}
      />
    </div>
  );
}
