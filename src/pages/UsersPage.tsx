import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Helmet } from "react-helmet-async";
import {
  Users as UsersIcon,
  Plus,
  Pencil,
  Trash2,
  MoreHorizontal,
  MapPin,
  Globe,
  Key,
  Eye,
  EyeOff,
  Sparkles,
  Check,
  X,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import type { ListParams } from "@/types/api";
import type { User } from "@/types/models";
import { userService, type UserCreatePayload } from "@/services/user.service";
import { resourceServices } from "@/services/resources";
import { describeError } from "@/services/api/client";
import { useAuth } from "@/contexts/AuthContext";
import { env } from "@/config/env";
import { formatDate, humanize, initials } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { SearchInput } from "@/components/common/SearchInput";
import { Pagination } from "@/components/common/Pagination";
import { TableSkeleton } from "@/components/common/TableSkeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/common/StatusBadge";

interface UserForm {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: string;
  is_active: boolean;
  is_superuser: boolean;
}

export function UsersPage() {
  const qc = useQueryClient();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission("users:create");
  const canUpdate = hasPermission("users:update");
  const canDelete = hasPermission("users:delete");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  // Password visibility & generator
  const [showPassword, setShowPassword] = useState(false);

  const params: ListParams = useMemo(
    () => ({ page, page_size: pageSize, search: search || undefined }),
    [page, pageSize, search]
  );

  const { data, isLoading } = useQuery({
    queryKey: ["users", "list", params],
    queryFn: () => userService.list(params),
  });
  const { data: roles } = useQuery({
    queryKey: ["users", "roles"],
    queryFn: () => userService.roles(),
  });
  const { data: locationsData } = useQuery({
    queryKey: ["locations", "all"],
    queryFn: () => resourceServices.locations.list({ page_size: 100 }),
  });
  const branches = locationsData?.items ?? [];

  const defaultRoleSlug =
    roles?.find((r) => r.slug !== "manager")?.slug ?? roles?.[0]?.slug ?? "admin";

  const form = useForm<UserForm>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: "",
      role: defaultRoleSlug,
      is_active: true,
      is_superuser: false,
    },
  });

  const generatePassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyz";
    const uppers = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const digits = "23456789";
    const specials = "@#$%&*";
    const pick = (str: string) => str[Math.floor(Math.random() * str.length)];
    const pass = [
      pick(uppers),
      pick(chars),
      pick(digits),
      pick(specials),
      ...Array.from({ length: 6 }, () => pick(chars + uppers + digits)),
    ]
      .sort(() => 0.5 - Math.random())
      .join("");
    const finalPass = `${pass}1!`;
    form.setValue("password", finalPass);
    setShowPassword(true);
    toast.success("Generated strong password");
  };

  const openCreate = () => {
    setEditing(null);
    setShowPassword(false);
    form.reset({
      name: "",
      email: "",
      password: "",
      phone: "",
      role: defaultRoleSlug,
      is_active: true,
      is_superuser: false,
    });
    setDialogOpen(true);
  };

  const openEdit = (user: User) => {
    setEditing(user);
    setShowPassword(false);
    form.reset({
      name: user.name,
      email: user.email,
      password: "",
      phone: user.phone ?? "",
      role: user.role,
      is_active: user.is_active,
      is_superuser: user.is_superuser,
    });
    setDialogOpen(true);
  };

  const save = useMutation({
    mutationFn: (values: UserForm) => {
      if (editing) {
        const updatePayload: Partial<User> & { password?: string } = {
          name: values.name,
          phone: values.phone,
          role: values.role,
          is_active: values.is_active,
          is_superuser: values.is_superuser,
        };
        if (values.password && values.password.trim().length >= 8) {
          updatePayload.password = values.password.trim();
        }
        return userService.update(editing.id, updatePayload);
      }
      return userService.create({
        ...values,
        location_ids: [],
      } as UserCreatePayload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      toast.success(editing ? "User updated" : "User created successfully");
      setDialogOpen(false);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => userService.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["users"] });
      qc.invalidateQueries({ queryKey: ["locations"] });
      toast.success("User deleted");
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(describeError(err)),
  });

  const items = data?.items ?? [];
  const isSuperuserChecked = form.watch("is_superuser");

  // Live password rules — the backend rejects anything missing one of these,
  // so show them as they are met instead of failing on submit.
  const passwordValue = form.watch("password") ?? "";
  const passwordRules = [
    { label: "8+ characters", ok: passwordValue.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(passwordValue) },
    { label: "Lowercase letter", ok: /[a-z]/.test(passwordValue) },
    { label: "Number", ok: /[0-9]/.test(passwordValue) },
    { label: "Special character", ok: /[^A-Za-z0-9]/.test(passwordValue) },
  ];
  // When editing, an empty password means "unchanged" and is allowed.
  const passwordOk = passwordRules.every((r) => r.ok);
  const passwordValid = editing ? passwordValue === "" || passwordOk : passwordOk;

  return (
    <div className="space-y-6">
      <Helmet>
        <title>Users · {env.APP_NAME}</title>
      </Helmet>
      <PageHeader
        title="Users"
        description="Manage admin panel users, roles, and account status."
        icon={<UsersIcon />}
        actions={
          canCreate && (
            <Button onClick={openCreate} className="gap-2 shadow-sm">
              <Plus className="h-4 w-4" /> New User
            </Button>
          )
        }
      />

      <Card className="overflow-hidden border border-border shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card/50 p-4">
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder="Search by name or email…"
            className="w-full sm:max-w-xs"
          />
        </div>

        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent bg-muted/40">
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Assigned Branch(es)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last login</TableHead>
              {(canUpdate || canDelete) && (
                <TableHead className="text-right">Actions</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton rows={6} cols={6} />
            ) : items.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  <EmptyState icon={<UsersIcon />} title="No users found" />
                </TableCell>
              </TableRow>
            ) : (
              items.map((u) => {
                const isManager = u.role === "manager";
                const hasLocations = u.location_ids && u.location_ids.length > 0;
                return (
                  <TableRow key={u.id} className="transition-colors hover:bg-muted/30">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-border">
                          {u.avatar?.url && <AvatarImage src={u.avatar.url} />}
                          <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
                            {initials(u.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-foreground">{u.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={u.is_superuser ? "default" : isManager ? "secondary" : "outline"}
                        className={
                          u.is_superuser
                            ? "bg-primary text-primary-foreground font-semibold"
                            : isManager
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                            : ""
                        }
                      >
                        {u.is_superuser ? "Super Admin" : humanize(u.role)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {u.is_superuser ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary">
                          <Globe className="h-3 w-3" /> All Locations (Global)
                        </span>
                      ) : hasLocations ? (
                        <div className="flex flex-wrap gap-1.5 max-w-[280px]">
                          {u.location_ids.map((lid) => {
                            const branch = branches.find((b) => b.id === lid);
                            return (
                              <span
                                key={lid}
                                className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-xs font-medium text-foreground"
                              >
                                <MapPin className="h-3 w-3 text-primary" />
                                {branch ? branch.name : "Branch"}
                              </span>
                            );
                          })}
                        </div>
                      ) : isManager ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                          <ShieldAlert className="h-3 w-3" /> Unassigned (No Access)
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">All Branches</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={u.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {u.last_login_at ? formatDate(u.last_login_at) : "Never"}
                    </TableCell>
                    {(canUpdate || canDelete) && (
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canUpdate && (
                              <DropdownMenuItem onClick={() => openEdit(u)}>
                                <Pencil className="mr-2 h-4 w-4" /> Edit User
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem destructive onClick={() => setDeleteTarget(u)}>
                                <Trash2 className="mr-2 h-4 w-4" /> Delete Account
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>

        {items.length > 0 && (
          <Pagination
            meta={data?.pagination}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPage(1);
              setPageSize(s);
            }}
          />
        )}
      </Card>

      {/* Create / Edit User Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={form.handleSubmit((v) => save.mutate(v))}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {editing ? <Pencil className="h-5 w-5 text-primary" /> : <Plus className="h-5 w-5 text-primary" />}
                {editing ? "Edit User" : "Create User Account"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update user profile, role, or reset the login password."
                  : "Create credentials for an administrator or system user."}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input placeholder="e.g. Rahul Sharma" {...form.register("name", { required: true })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email (Login ID) *</Label>
                  <Input
                    type="email"
                    placeholder="manager@srikrishnanursing.com"
                    disabled={Boolean(editing)}
                    {...form.register("email", { required: true })}
                  />
                </div>
              </div>

              {/* Password field with Generator & Eye Toggle */}
              <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/20 p-3.5">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Key className="h-3.5 w-3.5 text-primary" />
                    {editing ? "Reset Password (leave empty to keep current)" : "Login Password *"}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={generatePassword}
                    className="h-7 text-xs text-primary hover:text-primary/90 hover:bg-primary/10 gap-1 px-2"
                  >
                    <Sparkles className="h-3 w-3" /> Generate Strong
                  </Button>
                </div>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={editing ? "•••••••• (unchanged)" : "Enter login password (min 8 chars)"}
                    className="pr-10 font-mono text-sm"
                    {...form.register("password", { required: !editing })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {(!editing || passwordValue !== "") && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                    {passwordRules.map((r) => (
                      <span
                        key={r.label}
                        className={`inline-flex items-center gap-1 text-[11px] ${
                          r.ok ? "text-success" : "text-muted-foreground"
                        }`}
                      >
                        {r.ok ? (
                          <Check className="h-3 w-3 stroke-[3]" />
                        ) : (
                          <X className="h-3 w-3" />
                        )}
                        {r.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Phone Number</Label>
                  <Input placeholder="+91 98765 43210" {...form.register("phone")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Role *</Label>
                  <Select
                    value={form.watch("role")}
                    onValueChange={(v) => form.setValue("role", v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(roles ?? []).map((r) => (
                        <SelectItem key={r.slug} value={r.slug}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center justify-between rounded-xl border border-border bg-card p-3.5 cursor-pointer">
                  <div>
                    <span className="text-sm font-medium">Active Account</span>
                    <p className="text-xs text-muted-foreground">Allows login access</p>
                  </div>
                  <Switch
                    checked={form.watch("is_active")}
                    onCheckedChange={(v) => form.setValue("is_active", v)}
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-border bg-card p-3.5 cursor-pointer">
                  <div>
                    <span className="text-sm font-medium">Super Admin</span>
                    <p className="text-xs text-muted-foreground">Unrestricted global access</p>
                  </div>
                  <Switch
                    checked={isSuperuserChecked}
                    onCheckedChange={(v) => form.setValue("is_superuser", v)}
                  />
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={save.isPending} disabled={!passwordValid}>
                {editing ? "Save Changes" : "Create Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete user?"
        description={`"${deleteTarget?.name}" will lose all system access immediately.`}
        loading={remove.isPending}
        onConfirm={() => deleteTarget && remove.mutate(deleteTarget.id)}
      />
    </div>
  );
}
