import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  MailWarning,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import {
  locationService,
  type BranchManagerAssignPayload,
  type BranchManagerAssignResponse,
} from "@/services/resources";
import { describeError } from "@/services/api/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function generateBranchPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [
    pick(upper),
    pick(upper),
    pick(lower),
    pick(lower),
    pick(lower),
    pick(digits),
    pick(digits),
    pick(upper),
    pick(lower),
    pick(digits),
  ];
  return chars.sort(() => Math.random() - 0.5).join("");
}

export interface AssignBranchManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultBranchId?: string | null;
}

export function AssignBranchManagerDialog({
  open,
  onOpenChange,
  defaultBranchId = null,
}: AssignBranchManagerDialogProps) {
  const qc = useQueryClient();
  const [locationId, setLocationId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    response: BranchManagerAssignResponse;
    plainPassword: string;
  } | null>(null);

  const branchesQuery = useQuery({
    queryKey: ["locations", "assign-manager-dropdown"],
    queryFn: () =>
      locationService.list({ page_size: 100, sort_by: "order", sort_order: "asc" }),
    enabled: open,
  });

  const branches = branchesQuery.data?.items ?? [];

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setCopied(false);
    setName("");
    setEmail("");
    setPassword("");
    setPhone("");
    setShowPassword(false);
    setLocationId(defaultBranchId || "");
  }, [open, defaultBranchId]);

  const mutation = useMutation({
    mutationFn: (payload: BranchManagerAssignPayload) =>
      locationService.assignManager(payload),
    onSuccess: (response, variables) => {
      qc.invalidateQueries({ queryKey: ["locations"] });
      qc.invalidateQueries({ queryKey: ["users"] });
      setResult({ response, plainPassword: variables.password });
      toast.success(
        response.email_sent
          ? `Manager assigned & credentials emailed to ${response.user.email}`
          : `Manager assigned to ${response.location.name}`
      );
    },
    onError: (err) => {
      toast.error(describeError(err));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationId) {
      toast.error("Please select a branch");
      return;
    }
    if (name.trim().length < 2) {
      toast.error("Please enter manager's full name");
      return;
    }
    if (!email.trim()) {
      toast.error("Please enter manager's email ID");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    const loginUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/login`
        : undefined;

    mutation.mutate({
      location_id: locationId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      phone: phone.trim() || undefined,
      login_url: loginUrl,
    });
  };

  const handleCopyCredentials = async () => {
    if (!result) return;
    const { response, plainPassword } = result;
    const loginUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/login`
        : "https://srikrishna-seva-niketan-admin.vercel.app/login";
    const message = [
      `Branch Manager Access — ${response.location.name} (${response.location.code})`,
      `Name: ${response.user.name}`,
      `Login URL: ${loginUrl}`,
      `Email ID: ${response.user.email}`,
      `Password: ${plainPassword}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success("Credentials copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically — please copy manually");
    }
  };

  const resetForAnother = () => {
    setResult(null);
    setCopied(false);
    setName("");
    setEmail("");
    setPassword("");
    setPhone("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            {result ? "Branch Manager Assigned" : "Assign Branch Manager"}
          </DialogTitle>
          <DialogDescription>
            {result
              ? "The Branch Manager account is active immediately and scoped only to their assigned branch."
              : "Choose a branch and set the manager's login credentials. An email with login details will be sent automatically."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center gap-2.5">
                {result.response.email_sent ? (
                  <MailCheck className="h-4 w-4 text-emerald-500" />
                ) : (
                  <MailWarning className="h-4 w-4 text-amber-500" />
                )}
                <span className="text-sm font-medium">
                  {result.response.email_sent
                    ? `Login details emailed to ${result.response.user.email}`
                    : "Email service not configured — copy credentials below"}
                </span>
              </div>
              <Badge
                variant={result.response.email_sent ? "default" : "secondary"}
                className="shrink-0"
              >
                {result.response.email_sent ? "Email Sent" : "Manual Share"}
              </Badge>
            </div>

            <div className="rounded-lg border p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Branch</span>
                <span className="font-medium">
                  {result.response.location.name}{" "}
                  <span className="font-mono text-xs text-muted-foreground">
                    ({result.response.location.code})
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Manager</span>
                <span className="font-medium">{result.response.user.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Role Scope</span>
                <Badge variant="outline" className="gap-1">
                  <ShieldCheck className="h-3 w-3 text-primary" />
                  Branch Manager
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Email ID</span>
                <span className="font-mono text-xs font-semibold">
                  {result.response.user.email}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Password</span>
                <span className="font-mono text-xs font-semibold text-primary">
                  {result.plainPassword}
                </span>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={handleCopyCredentials}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Credentials
                  </>
                )}
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" onClick={resetForAnother}>
                  Assign Another
                </Button>
                <Button type="button" onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </div>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="bm-branch">
                Select Branch <span className="text-destructive">*</span>
              </Label>
              <Select
                value={locationId}
                onValueChange={setLocationId}
                disabled={branchesQuery.isLoading}
              >
                <SelectTrigger id="bm-branch">
                  <SelectValue
                    placeholder={
                      branchesQuery.isLoading
                        ? "Loading available branches..."
                        : "Choose a branch..."
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{branch.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {branch.code}
                        </span>
                        {!branch.is_active && (
                          <span className="text-xs text-amber-500">
                            (Inactive)
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {branches.length === 0 && !branchesQuery.isLoading && (
                <p className="text-xs text-amber-500">
                  No branches found. Please create a branch first using "+ New Branch".
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bm-name">
                  Manager Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="bm-name"
                  placeholder="e.g. Rohan Das"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bm-phone">Phone (Optional)</Label>
                <Input
                  id="bm-phone"
                  placeholder="+91 98xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bm-email">
                Email ID <span className="text-destructive">*</span>
              </Label>
              <Input
                id="bm-email"
                type="email"
                placeholder="manager@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Used to log in and receive the onboarding email.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="bm-password">
                  Password <span className="text-destructive">*</span>
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-primary"
                  onClick={() => {
                    setPassword(generateBranchPassword());
                    setShowPassword(true);
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  Generate
                </Button>
              </div>
              <div className="relative">
                <Input
                  id="bm-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={mutation.isPending || branches.length === 0}
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Assigning & Sending...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    Assign Manager & Send Email
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
