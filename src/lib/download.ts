import { toast } from "sonner";
import { rawClient } from "@/services/api/client";

type QueryParams = Record<string, string | number | boolean | undefined | null>;

function cleanParams(params?: QueryParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!params) return out;
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function filenameFromDisposition(header: string | undefined, fallback: string): string {
  if (!header) return fallback;
  const utfMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch {
      return utfMatch[1].trim();
    }
  }
  const match = header.match(/filename="?([^";]+)"?/i);
  return match?.[1]?.trim() || fallback;
}

async function extractErrorMessage(err: unknown, fallback: string): Promise<string> {
  const maybeErr = err as {
    response?: { data?: unknown };
    message?: string;
  };
  const data = maybeErr?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text) as { detail?: string; message?: string };
      if (parsed?.detail) return parsed.detail;
      if (parsed?.message) return parsed.message;
    } catch {
      // ignore non-JSON blob error body
    }
  }
  return maybeErr?.message || fallback;
}

export async function fetchAuthBlob(
  url: string,
  params?: QueryParams,
): Promise<{ blob: Blob; filename: string }> {
  const res = await rawClient.get<Blob>(url, {
    params: cleanParams(params),
    responseType: "blob",
  });
  const disposition = res.headers?.["content-disposition"] as string | undefined;
  return {
    blob: res.data,
    filename: filenameFromDisposition(disposition, "document.pdf"),
  };
}

export async function downloadAuthFile(
  url: string,
  params?: QueryParams,
  fallbackFilename = "document.pdf",
): Promise<boolean> {
  try {
    const { blob, filename } = await fetchAuthBlob(url, params);
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename || fallbackFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
    return true;
  } catch (err) {
    const msg = await extractErrorMessage(err, "Failed to download file");
    toast.error(msg);
    return false;
  }
}

export function printPdfBlob(blob: Blob): void {
  const objectUrl = URL.createObjectURL(blob);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.src = objectUrl;
  iframe.onload = () => {
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
      }
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    }, 250);
  };
  document.body.appendChild(iframe);
}
