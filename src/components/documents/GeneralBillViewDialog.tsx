import { useEffect, useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { downloadAuthFile, fetchAuthBlob, printPdfBlob } from "@/lib/download";
import type { MonthlyBillGroup } from "@/services/billing.service";

interface Props {
  bill: MonthlyBillGroup | null;
  onClose: () => void;
  authorizedSignatureUrl?: string | null;
  periodParams?: {
    month?: string;
    start_date?: string;
    end_date?: string;
    location_id?: string;
  };
}

export function GeneralBillViewDialog({ bill, onClose, periodParams }: Props) {
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>("bill.pdf");
  const [loading, setLoading] = useState(false);

  const queryParams = bill
    ? {
        month: periodParams?.month,
        start_date: periodParams?.start_date ?? bill.start_date,
        end_date: periodParams?.end_date ?? bill.end_date,
        location_id: periodParams?.location_id ?? bill.location_id,
        customer_id: bill.customer_id,
      }
    : null;

  useEffect(() => {
    if (!bill || !queryParams) {
      setPdfBlob(null);
      setPdfUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setPdfBlob(null);
    setPdfUrl(null);

    fetchAuthBlob("/billing/monthly/pdf", { ...queryParams, inline: true })
      .then(({ blob, filename: serverName }) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfUrl(createdUrl);
        setFilename(serverName);
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Failed to load bill PDF from server");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [
    bill?.customer_id,
    bill?.start_date,
    bill?.end_date,
    bill?.location_id,
    periodParams?.month,
    periodParams?.start_date,
    periodParams?.end_date,
    periodParams?.location_id,
  ]);

  if (!bill) return null;

  const billLabel = bill.bill_no_formatted ? `#${bill.bill_no_formatted}` : "Auto-numbered";
  const periodLabel =
    periodParams?.start_date && periodParams?.end_date
      ? `${periodParams.start_date} to ${periodParams.end_date}`
      : bill.start_date && bill.end_date
      ? `${bill.start_date} to ${bill.end_date}`
      : periodParams?.month || "";

  return (
    <Dialog open={!!bill} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto bg-background p-4 sm:p-6">
        <DialogHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b pb-3">
          <div>
            <DialogTitle>General Bill Preview — {bill.customer_name}</DialogTitle>
            <DialogDescription>
              Bill {billLabel}
              {periodLabel ? ` · Period: ${periodLabel}` : ""} · Server-generated official PDF
            </DialogDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <Button
              size="sm"
              variant="outline"
              disabled={!pdfBlob || loading}
              onClick={() => pdfBlob && printPdfBlob(pdfBlob)}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print Bill
            </Button>
            <Button
              size="sm"
              disabled={loading || !queryParams}
              onClick={() =>
                queryParams &&
                downloadAuthFile("/billing/monthly/pdf", queryParams, filename)
              }
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Download PDF
            </Button>
          </div>
        </DialogHeader>

        <div className="py-2">
          {loading ? (
            <div className="flex h-[70vh] items-center justify-center rounded-lg border bg-muted/20 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Generating official PDF from server…
            </div>
          ) : pdfUrl ? (
            <iframe
              src={pdfUrl}
              title={`Bill ${billLabel}`}
              className="h-[72vh] w-full rounded-lg border bg-white shadow-sm"
            />
          ) : (
            <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
              Unable to preview PDF. Try Download PDF above.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
