export type AccountantExportCategory = "pharmacy" | "reception" | "procedure";

export const ACCOUNTANT_CATEGORY_EXPORTS: {
  category: AccountantExportCategory;
  label: string;
}[] = [
  { category: "pharmacy", label: "Export Pharmacy CSV" },
  { category: "reception", label: "Export Reception CSV" },
  { category: "procedure", label: "Export Procedure CSV" },
];

export type AccountantExportFilter = {
  q?: string | null;
  status?: string;
  method?: string;
  activeDate: "Today" | "7 days" | "30 days" | "Custom";
  dateRange?: { from?: Date; to?: Date };
  date?: Date;
  doctor?: string[];
  therapist?: string;
  billType?: string;
  patientVisitor?: string;
};

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function subDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() - days);
  return next;
}

/** Same date window the billing list and the existing exports already use. */
export function accountantExportBounds(
  filter: Pick<AccountantExportFilter, "activeDate" | "dateRange" | "date">,
  now = new Date(),
): { start: Date; end: Date } {
  if (filter.activeDate === "7 days") {
    return { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
  }
  if (filter.activeDate === "30 days") {
    return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
  }
  if (filter.activeDate === "Custom") {
    const from = filter.dateRange?.from || filter.date || now;
    const to = filter.dateRange?.to || from;
    return { start: startOfDay(from), end: endOfDay(to) };
  }
  return { start: startOfDay(now), end: endOfDay(now) };
}

export function accountantCategoryExportPath(
  category: AccountantExportCategory,
  filter: AccountantExportFilter,
  now = new Date(),
): string {
  const params = new URLSearchParams();
  params.set("category", category);

  const search = filter.q?.trim();
  if (search) params.set("q", search);
  if (filter.method && filter.method !== "all") params.set("method", filter.method);
  if (filter.patientVisitor && filter.patientVisitor !== "all") {
    params.set("patientVisitor", filter.patientVisitor);
  }
  if (filter.status && filter.status !== "all") params.set("status", filter.status);
  if (filter.billType && filter.billType !== "all") params.set("billType", filter.billType);
  const therapist = filter.therapist?.trim();
  if (therapist) params.set("therapist", therapist);
  for (const doctor of filter.doctor ?? []) {
    const name = doctor.trim();
    if (name) params.append("doctor", name);
  }

  const { start, end } = accountantExportBounds(filter, now);
  params.set("startDate", start.toISOString());
  params.set("endDate", end.toISOString());

  return `/admin/billing/export-csv?${params.toString()}`;
}

export function fallbackExportFilename(category: AccountantExportCategory, now = new Date()): string {
  const label = category.charAt(0).toUpperCase() + category.slice(1);
  return `Hospital_${label}_Billing_${now.toISOString().slice(0, 10)}.csv`;
}

export function filenameFromContentDisposition(
  header: string | undefined,
  fallback: string,
): string {
  const match = /filename="([^"]+)"/i.exec(header || "");
  return match?.[1] || fallback;
}

/** Header-only CSV means the filters matched no invoices. */
export function csvHasDataRows(text: string): boolean {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  return lines.length > 1;
}
