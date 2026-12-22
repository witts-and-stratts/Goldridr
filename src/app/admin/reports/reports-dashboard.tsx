"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  CarFront,
  ChartColumnIncreasing,
  CircleAlert,
  CreditCard,
  Download,
  Loader2,
  ReceiptText,
  RefreshCw,
  Route,
  TicketPercent,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { DateRangePicker, type DateRangePreset, type DateRangeValue } from "@/components/admin-ui/date-range-picker";
import { Page, PageHeader, Section, Stats } from "@/components/admin-ui/page";
import { qk } from "@/lib/query-keys";
import {
  computeReport,
  formatMoneyCents,
  formatShare,
  parseISODate,
  paymentStateLabel,
  reportStatusLabel,
  toISODate,
  tripTypeLabel,
  type ReportBooking,
  type ReportDiscountCode,
  type ReportInvoice,
  type ReportPayment,
} from "@/lib/report-data";
import { useAdmin } from "../context";
import { BreakdownList } from "./components/breakdown-list";
import { ColumnChart } from "./components/column-chart";
import { DistributionChart } from "./components/distribution-chart";
import { ValueChart } from "./components/value-chart";
import styles from "./reports.module.css";
import { LedgerTable } from "./components/ledger-table";
import { RankedList } from "./components/ranked-list";
import { ReportPanel } from "./components/report-panel";

const BOOKING_STATUS_COLORS: Record<string, string> = {
  confirmed: "bg-[var(--chart-3)]",
  accepted: "bg-[var(--chart-3)]",
  completed: "bg-[var(--chart-3)]",
  pending_payment: "bg-warning",
  payment_review: "bg-warning",
  pending: "bg-warning",
  cancelled: "bg-muted-foreground/50",
  payment_expired: "bg-muted-foreground/50",
  rejected: "bg-destructive",
};

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  paid: "bg-[var(--chart-3)]",
  partially_refunded: "bg-info",
  pending: "bg-warning",
  awaiting_verification: "bg-warning",
  refunded: "bg-muted-foreground/60",
  failed: "bg-destructive",
  expired: "bg-muted-foreground/50",
};

const INVOICE_STATUS_COLORS: Record<string, string> = {
  open: "bg-warning",
  paid: "bg-[var(--chart-3)]",
  partially_refunded: "bg-info",
  refunded: "bg-muted-foreground/60",
  expired: "bg-muted-foreground/50",
  void: "bg-muted-foreground/40",
};

const GRANULARITY_LABEL = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
} as const;

function daysBack(today: string, days: number): { from: string; to: string } {
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return { from: start.toISOString().slice(0, 10), to: today };
}

function monthsBack(today: string, months: number, label: string): DateRangePreset {
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  const day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() - months);
  const lastDay = new Date(start);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  start.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return { label, from: start.toISOString().slice(0, 10), to: today };
}

function buildPresets(today: string): DateRangePreset[] {
  const end = new Date(`${today}T00:00:00Z`);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  const lastMonthStart = new Date(Date.UTC(year, month - 1, 1));
  const lastMonthEnd = new Date(Date.UTC(year, month, 0));
  return [
    { label: "Last 7 days", ...daysBack(today, 7) },
    { label: "Last 30 days", ...daysBack(today, 30) },
    { label: "Last 90 days", ...daysBack(today, 90) },
    { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
    { label: "Last month", from: iso(lastMonthStart), to: iso(lastMonthEnd) },
    monthsBack(today, 6, "Last 6 months"),
    { label: "Year to date", from: `${year}-01-01`, to: today },
    { label: "All time" },
  ];
}

function initialRange(): DateRangeValue {
  const today = toISODate(new Date());
  return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function ReportsDashboard() {
  const { chauffeurs } = useAdmin();
  const [range, setRange] = useState<DateRangeValue>(initialRange);
  const [today] = useState(() => toISODate(new Date()));
  const presets = useMemo(() => buildPresets(today), [today]);

  const bookingsQuery = useQuery({
    queryKey: qk.bookings(),
    queryFn: async () => {
      const response = await fetch("/api/admin/bookings");
      const data = await response.json();
      if (response.status === 401) {
        // The report page is admin-only; a chauffeur session sees the empty state.
        return [] as ReportBooking[];
      }
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to load bookings");
      return (data.bookings || []) as ReportBooking[];
    },
  });

  const paymentsQuery = useQuery({
    queryKey: qk.payments(),
    queryFn: async () => {
      const response = await fetch("/api/admin/payments");
      const data = await response.json();
      if (response.status === 401) return [] as ReportPayment[];
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to load payments");
      return (data.payments || []) as ReportPayment[];
    },
  });

  const invoicesQuery = useQuery({
    queryKey: qk.invoices(),
    queryFn: async () => {
      const response = await fetch("/api/admin/invoices");
      const data = await response.json();
      if (response.status === 401) return [] as ReportInvoice[];
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to load invoices");
      return (data.invoices || []) as ReportInvoice[];
    },
  });

  const discountsQuery = useQuery({
    queryKey: qk.discounts(),
    queryFn: async () => {
      const response = await fetch("/api/admin/discount-codes");
      const data = await response.json();
      if (response.status === 401) return [] as ReportDiscountCode[];
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to load discount codes");
      return (data.discountCodes || []) as ReportDiscountCode[];
    },
  });

  const loading =
    bookingsQuery.isPending || paymentsQuery.isPending || invoicesQuery.isPending || discountsQuery.isPending;
  const refreshing =
    bookingsQuery.isFetching || paymentsQuery.isFetching || invoicesQuery.isFetching || discountsQuery.isFetching;
  const failedQuery = [bookingsQuery, paymentsQuery, invoicesQuery, discountsQuery].find((query) => query.isError);

  const refresh = () => {
    void Promise.all([
      bookingsQuery.refetch(),
      paymentsQuery.refetch(),
      invoicesQuery.refetch(),
      discountsQuery.refetch(),
    ]);
  };

  const summary = useMemo(
    () =>
      computeReport({
        bookings: bookingsQuery.data ?? [],
        payments: paymentsQuery.data ?? [],
        invoices: invoicesQuery.data ?? [],
        discounts: discountsQuery.data ?? [],
        chauffeurs: chauffeurs.map((chauffeur) => ({ id: chauffeur.id, name: chauffeur.name })),
        range: { from: range.from, to: range.to },
      }),
    [bookingsQuery.data, paymentsQuery.data, invoicesQuery.data, discountsQuery.data, chauffeurs, range],
  );

  const metrics = summary.metrics;

  const exportCsv = () => {
    const rows = summary.ledger;
    if (!rows.length) {
      toast.info("No trips to export in this period");
      return;
    }
    const header = [
      "Reference",
      "Leg",
      "Date",
      "Time",
      "Customer",
      "Email",
      "Service",
      "Pickup",
      "Dropoff",
      "Chauffeur",
      "Status",
      "Booked",
      "Payment status",
      "Payment amount",
    ];
    const lines = [
      header,
      ...rows.map((row) => [
        row.reference,
        row.leg || "one-way",
        row.date,
        row.time,
        row.customerName,
        row.customerEmail,
        tripTypeLabel(row.tripType),
        row.pickup,
        row.dropoff,
        row.chauffeurName,
        reportStatusLabel(row.status),
        (row.bookedCents / 100).toFixed(2),
        paymentStateLabel(row.paymentState),
        (row.paymentCents / 100).toFixed(2),
      ]),
    ].map((columns) => columns.map(escapeCsv).join(","));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const span = range.from && range.to
      ? `${range.from}_to_${range.to}`
      : range.from
        ? `from_${range.from}`
        : "all-time";
    link.href = url;
    link.download = `goldridr-trip-report-${span}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} ${rows.length === 1 ? "trip" : "trips"} to CSV`);
  };

  const rangeFrom = parseISODate(range.from);
  const rangeTo = parseISODate(range.to);
  const subtitle = rangeFrom && rangeTo
    ? `${format(rangeFrom, "MMM d, yyyy")} – ${format(rangeTo, "MMM d, yyyy")} by service date.`
    : "All recorded trips, by service date.";

  return (
    <Page className={styles.reports}>
      <PageHeader
        title="Reports"
        description={<>Revenue, bookings, and operations for the selected period.<span className="mt-1 block text-xs">{subtitle}</span></>}
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} presets={presets} label="Report period" />
            <Button variant="outline" onClick={exportCsv} disabled={loading || summary.ledger.length === 0}>
              <Download />
              Export CSV
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              aria-label="Refresh report"
              title="Refresh report"
              onClick={refresh}
              disabled={refreshing}
            >
              {refreshing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            </Button>
          </>
        }
      />

      {failedQuery ? (
        <ReportPanel icon={CircleAlert} title="Report unavailable" description="One of the data sources could not be loaded.">
          <p className="max-w-2xl text-sm text-muted-foreground">
            {failedQuery.error instanceof Error ? failedQuery.error.message : "The report data could not be fetched."}
          </p>
          <Button variant="outline" className="mt-5" onClick={refresh} disabled={refreshing}>
            {refreshing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Try again
          </Button>
        </ReportPanel>
      ) : (
        <>
          <Stats
            className="border-y py-6 [&>div]:rounded-none [&>div]:bg-transparent [&>div]:px-0 [&>div]:py-0 lg:divide-x lg:[&>div:not(:first-child)]:pl-5"
            loading={loading}
            items={[
              {
                label: "Net revenue",
                value: formatMoneyCents(metrics.netRevenueCents),
                detail: loading
                  ? undefined
                  : `${formatMoneyCents(metrics.refundedCents)} refunded · ${formatMoneyCents(metrics.pendingCents)} pending`,
              },
              {
                label: "Booked value",
                value: formatMoneyCents(metrics.bookedValueCents),
                detail: loading
                  ? undefined
                  : `${metrics.activeTripCount} active ${metrics.activeTripCount === 1 ? "trip" : "trips"} · avg ${formatMoneyCents(metrics.avgTripCents)}`,
              },
              {
                label: "Outstanding",
                value: formatMoneyCents(metrics.outstandingCents),
                detail: loading
                  ? undefined
                  : `${metrics.openInvoices} open ${metrics.openInvoices === 1 ? "invoice" : "invoices"}`,
              },
              {
                label: "Cancellation rate",
                value: formatShare(metrics.cancellationRate),
                detail: loading
                  ? undefined
                  : `${metrics.cancelledCount} of ${metrics.tripCount} ${metrics.tripCount === 1 ? "trip" : "trips"}`,
              },
            ]}
          />

          <Section title="Revenue" description="Booked value against settled payments for trips in this period.">
            <div className="grid gap-10 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
              <ReportPanel
                className={styles.softPanel}
                icon={ChartColumnIncreasing}
                title="Booked vs collected"
                description={`${GRANULARITY_LABEL[summary.granularity]} totals by trip date. Hover or focus a column for its numbers.`}
              >
                <ColumnChart buckets={summary.series} loading={loading} />
              </ReportPanel>
              <ReportPanel
                icon={CreditCard}
                title="Payment methods"
                description="Net collected after refunds, by method."
              >
                <BreakdownList
                  items={summary.paymentMethods}
                  loading={loading}
                  empty="No settled payments in this period."
                  formatValue={(item) => formatMoneyCents(item.value)}
                  formatDetail={(item) => `${item.count} ${item.count === 1 ? "payment" : "payments"}`}
                />
                <dl className="mt-5 grid grid-cols-3 gap-3 border-t pt-4">
                  {[
                    { label: "Settled", value: metrics.settledCents },
                    { label: "Refunded", value: metrics.refundedCents },
                    { label: "Pending", value: metrics.pendingCents },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt className="text-xs text-muted-foreground">{item.label}</dt>
                      <dd className="mt-1 text-sm tabular-nums">
                        {loading ? "—" : formatMoneyCents(item.value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </ReportPanel>
            </div>
          </Section>

          <Section title="Bookings" description="Trip mix, payment attempts, and invoice health for the selected period.">
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
              <ReportPanel className={styles.softPanel} icon={CarFront} title="Booking status" description="Trips by current state.">
                <DistributionChart
                  totalValue={String(metrics.tripCount)}
                  totalLabel="Total trips"
                  items={summary.bookingStatus}
                  loading={loading}
                  empty="No trips in this period."
                  colorFor={(item) => BOOKING_STATUS_COLORS[item.key] || "bg-muted-foreground/50"}
                  formatValue={(item) => `${item.count} ${item.count === 1 ? "trip" : "trips"}`}
                  formatDetail={(item) => formatShare(item.share)}
                />
              </ReportPanel>
              <ReportPanel icon={ReceiptText} title="Invoice status" description="Invoiced value by status.">
                <ValueChart
                  label="Invoiced value by status"
                  items={summary.invoiceStatus}
                  loading={loading}
                  empty="No invoices in this period."
                  colorFor={(item) => INVOICE_STATUS_COLORS[item.key] || "bg-muted-foreground/50"}
                  formatValue={(item) => formatMoneyCents(item.value)}
                  formatDetail={(item) => `${item.count} ${item.count === 1 ? "invoice" : "invoices"}`}
                />
              </ReportPanel>
              <ReportPanel icon={ChartColumnIncreasing} title="Services" description="Booked value by trip type.">
                <DistributionChart
                  totalValue={formatMoneyCents(metrics.bookedValueCents)}
                  totalLabel="Booked value"
                  colorFor={(_, index) => ["bg-brand", "bg-info", "bg-[var(--chart-3)]"][index % 3]}
                  items={summary.bookedByService}
                  loading={loading}
                  empty="No active trips in this period."
                  formatValue={(item) => formatMoneyCents(item.value)}
                  formatDetail={(item) => `${item.count} ${item.count === 1 ? "trip" : "trips"}`}
                />
              </ReportPanel>
              <ReportPanel icon={Wallet} title="Payment status" description="Payment attempts by state.">
                <ValueChart
                  label="Payment value by status"
                  items={summary.paymentStatus}
                  loading={loading}
                  empty="No payments in this period."
                  colorFor={(item) => PAYMENT_STATUS_COLORS[item.key] || "bg-muted-foreground/50"}
                  formatValue={(item) => formatMoneyCents(item.value)}
                  formatDetail={(item) => `${item.count} ${item.count === 1 ? "attempt" : "attempts"}`}
                />
              </ReportPanel>
            </div>
          </Section>

          <Section title="Customers & operations" description="Who booked, where they went, and who drove.">
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
              <ReportPanel icon={Users} title="Top customers" description="By booked value in this period.">
                <RankedList
                  loading={loading}
                  empty="No customers in this period."
                  items={summary.topCustomers.map((customer, index) => ({
                    key: `${customer.email}-${index}`,
                    title: customer.name || "Unnamed customer",
                    subtitle: customer.email,
                    value: formatMoneyCents(customer.bookedCents),
                    meta: `${customer.trips} ${customer.trips === 1 ? "trip" : "trips"}`,
                  }))}
                />
              </ReportPanel>
              <ReportPanel className="md:order-3 md:col-span-2" icon={Route} title="Top routes" description="Most valuable pickup → drop-off pairs.">
                <RankedList
                  loading={loading}
                  empty="No routes recorded in this period."
                  routes
                  items={summary.topRoutes.map((route) => ({
                    key: route.route,
                    title: route.route,
                    value: formatMoneyCents(route.bookedCents),
                    meta: `${route.trips} ${route.trips === 1 ? "trip" : "trips"}`,
                  }))}
                />
              </ReportPanel>
              <ReportPanel className={styles.softPanel} icon={CarFront} title="Chauffeurs" description="Active trips and booked value by driver.">
                <RankedList
                  loading={loading}
                  empty="No assigned trips in this period."
                  items={summary.chauffeurs.map((chauffeur) => ({
                    key: chauffeur.id,
                    title: chauffeur.name,
                    subtitle: `${formatShare(chauffeur.share)} of booked value`,
                    value: formatMoneyCents(chauffeur.valueCents),
                    meta: `${chauffeur.trips} ${chauffeur.trips === 1 ? "trip" : "trips"}`,
                  }))}
                />
              </ReportPanel>
            </div>
          </Section>

          {loading || summary.discountCodes.length > 0 ? (
            <Section title="Discounts" description="Codes redeemed on trips in this period.">
              <ReportPanel
                icon={TicketPercent}
                title="Discount code performance"
                description={
                  loading
                    ? "Codes redeemed on trips in this period."
                    : `${formatMoneyCents(metrics.discountCents)} given across ${metrics.discountUses} ${metrics.discountUses === 1 ? "redemption" : "redemptions"}.`
                }
                bodyClassName="p-0"
              >
                {loading ? (
                  <div className="space-y-4 px-6 py-6" aria-hidden="true">
                    {Array.from({ length: 3 }, (_, index) => (
                      <div key={index} className="h-4 animate-pulse rounded bg-secondary" />
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead>
                        <tr className="border-y bg-card text-left text-xs text-muted-foreground">
                          <th className="h-11 pr-4 pl-6 font-normal">Code</th>
                          <th className="h-11 px-4 font-normal">Label</th>
                          <th className="h-11 px-4 text-right font-normal">Redemptions</th>
                          <th className="h-11 px-4 text-right font-normal">Discount given</th>
                          <th className="h-11 pr-6 pl-4 text-right font-normal">Confirmed value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {summary.discountCodes.map((code) => (
                          <tr key={code.code} className="hover:bg-secondary/40">
                            <td className="py-5 pr-4 pl-6 font-mono text-xs">{code.code}</td>
                            <td className="px-4 py-5 text-muted-foreground">{code.label}</td>
                            <td className="px-4 py-5 text-right tabular-nums">{code.uses}</td>
                            <td className="px-4 py-5 text-right tabular-nums">{formatMoneyCents(code.discountCents)}</td>
                            <td className="py-5 pr-6 pl-4 text-right tabular-nums">{formatMoneyCents(code.revenueCents)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ReportPanel>
            </Section>
          ) : null}

          <Section
            title={<>Trip ledger <span className="ml-2 rounded-md bg-secondary px-2 py-1 font-sans text-xs tabular-nums text-muted-foreground">{loading ? "—" : summary.ledger.length} trips</span></>}
            description="Explore each trip, its journey, and payment history."
            actions={<Button variant="outline" onClick={exportCsv} disabled={loading || summary.ledger.length === 0}><Download />Export CSV</Button>}
          >
            <LedgerTable rows={summary.ledger} loading={loading} />
          </Section>
        </>
      )}
    </Page>
  );
}
