import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Download, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { resourceServices } from "@/services/resources";
import { Button } from "@/components/ui/button";
import { downloadAuthFile, fetchAuthBlob, printPdfBlob } from "@/lib/download";

/**
 * Customer bill page backed by server-side ReportLab PDF generation.
 */
export function CustomerBillPage() {
  const { id = "" } = useParams();
  const [searchParams] = useSearchParams();
  const autoPrint = searchParams.get("print") === "1";
  const printedRef = useRef(false);

  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>("customer_bill.pdf");
  const [pdfLoading, setPdfLoading] = useState(false);

  const { data: assignment, isLoading } = useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: () => resourceServices.assignments.get(id),
    enabled: Boolean(id),
  });

  const customerId = assignment?.customer_id;
  const { data: customer } = useQuery({
    queryKey: ["customers", "detail", customerId],
    queryFn: () => resourceServices.customers.get(customerId as string),
    enabled: Boolean(customerId),
  });

  const canGenerateBill = Boolean(
    assignment &&
      (assignment.end_date ||
        assignment.status === "completed" ||
        assignment.status === "replaced")
  );

  useEffect(() => {
    if (!id || !canGenerateBill) {
      setPdfBlob(null);
      setPdfUrl(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setPdfLoading(true);

    fetchAuthBlob(`/assignments/${id}/bill-pdf`, { inline: true })
      .then(({ blob, filename: serverName }) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfUrl(createdUrl);
        setFilename(serverName);
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Failed to generate customer bill PDF");
        }
      })
      .finally(() => {
        if (!cancelled) setPdfLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [id, canGenerateBill]);

  useEffect(() => {
    if (!autoPrint || printedRef.current || !pdfBlob) return;
    printedRef.current = true;
    const t = window.setTimeout(() => printPdfBlob(pdfBlob), 350);
    return () => window.clearTimeout(t);
  }, [autoPrint, pdfBlob]);

  if (isLoading) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!assignment || !customer) {
    return (
      <div className="space-y-4">
        <BackLink />
        <p className="text-muted-foreground">
          {assignment ? "Loading customer…" : "Engagement not found."}
        </p>
      </div>
    );
  }

  if (!canGenerateBill) {
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm">
          <p className="font-semibold text-amber-300">
            Work is still ongoing — bill not generated yet (কাজ এখনও শেষ হয়নি)
          </p>
          <p className="mt-1 text-muted-foreground">
            A bill can only be generated once an End Date is set or the assignment is marked Completed / Replaced.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Helmet>
        <title>Bill — {customer.name}</title>
      </Helmet>

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <BackLink />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            disabled={!pdfBlob || pdfLoading}
            onClick={() => pdfBlob && printPdfBlob(pdfBlob)}
          >
            <Printer className="mr-2 h-4 w-4" />
            Print Bill
          </Button>
          <Button
            disabled={pdfLoading}
            onClick={() => downloadAuthFile(`/assignments/${id}/bill-pdf`, {}, filename)}
          >
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      <div className="rounded-2xl bg-muted/40 p-3 sm:p-5">
        {pdfLoading ? (
          <div className="flex h-[75vh] items-center justify-center rounded-lg border bg-card text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading bill PDF…
          </div>
        ) : pdfUrl ? (
          <iframe
            src={pdfUrl}
            title={`Bill — ${customer.name}`}
            className="h-[78vh] w-full rounded-lg border bg-white shadow-lg"
          />
        ) : (
          <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            Unable to preview PDF. Click Download PDF above.
          </div>
        )}
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/reports"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Back to Reports
    </Link>
  );
}
