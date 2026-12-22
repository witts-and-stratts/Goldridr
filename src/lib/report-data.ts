import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";

export interface ReportRange {
  from?: string;
  to?: string;
}

export interface ReportBooking {
  reference: string;
  leg?: "outbound" | "return";
  date: string;
  time?: string;
  name: string;
  email: string;
  status: string;
  tripType: string;
  chauffeurId?: string | null;
  roundTrip?: { leg?: "outbound" | "return"; bookingReference: string; legChargeCents: number; totalCents?: number } | null;
  tripDetails?: {
    estimatedTotal?: number;
    estimatedPrice?: number;
    pickupLocation?: string;
    dropoffLocation?: string;
    pickup?: string;
    destination?: string;
  } | null;
  createdAt?: string;
}

export interface ReportPayment {
  id: number;
  bookingReference: string;
  amountCents: number;
  method: string;
  status: string;
  refundedCents?: number;
  createdAt?: string;
  paidAt?: string | null;
  tripDate?: string;
}

export interface ReportInvoice {
  number: string;
  status: string;
  amountCents: number;
  refundedCents?: number;
  tripDate?: string;
  issuedAt?: string;
}

export interface ReportDiscountUsage {
  tripDate: string;
  bookingStatus: string;
  discountAmountCents: number;
  finalAmountCents: number;
}

export interface ReportDiscountCode {
  code: string;
  label: string;
  usages?: ReportDiscountUsage[];
}

export interface ReportChauffeur {
  id: string;
  name: string;
}

export type BucketGranularity = "day" | "week" | "month";

export interface ReportBucket {
  key: string;
  label: string;
  fullLabel: string;
  bookedCents: number;
  collectedCents: number;
  trips: number;
}

export interface BreakdownItem {
  key: string;
  label: string;
  value: number;
  count: number;
  share: number;
}

export type PaymentState = "paid" | "partially_refunded" | "refunded" | "pending" | "failed" | "none";

export interface LedgerRow {
  reference: string;
  baseReference: string;
  leg?: "outbound" | "return";
  date: string;
  time: string;
  customerName: string;
  customerEmail: string;
  tripType: string;
  pickup: string;
  dropoff: string;
  route: string;
  chauffeurId?: string | null;
  chauffeurName: string;
  status: string;
  bookedCents: number;
  paymentState: PaymentState;
  paymentCents: number;
}

export interface ReportMetrics {
  tripCount: number;
  activeTripCount: number;
  cancelledCount: number;
  completedCount: number;
  cancellationRate: number;
  bookedValueCents: number;
  avgTripCents: number;
  settledCents: number;
  refundedCents: number;
  netRevenueCents: number;
  pendingCents: number;
  outstandingCents: number;
  openInvoices: number;
  paidPaymentCount: number;
  discountCents: number;
  discountUses: number;
}

export interface ReportSummary {
  metrics: ReportMetrics;
  granularity: BucketGranularity;
  series: ReportBucket[];
  bookingStatus: BreakdownItem[];
  bookedByService: BreakdownItem[];
  paymentMethods: BreakdownItem[];
  paymentStatus: BreakdownItem[];
  invoiceStatus: BreakdownItem[];
  topCustomers: Array<{ name: string; email: string; trips: number; bookedCents: number }>;
  topRoutes: Array<{ route: string; trips: number; bookedCents: number }>;
  chauffeurs: Array<{ id: string; name: string; trips: number; valueCents: number; share: number }>;
  discountCodes: Array<{ code: string; label: string; uses: number; discountCents: number; revenueCents: number }>;
  ledger: LedgerRow[];
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const INACTIVE_BOOKING_STATUSES = new Set(["cancelled", "rejected", "payment_expired"]);
const SETTLED_PAYMENT_STATUSES = new Set(["paid", "partially_refunded", "refunded"]);
const PENDING_PAYMENT_STATUSES = new Set(["pending", "awaiting_verification", "pending_payment", "payment_review"]);
const PAID_BOOKING_STATUSES = new Set(["confirmed", "accepted", "completed"]);
const PAYMENT_STATE_PRIORITY: Record<PaymentState, number> = {
  paid: 5,
  partially_refunded: 4,
  pending: 3,
  refunded: 2,
  failed: 1,
  none: 0,
};
const PAYMENT_STATUS_ORDER = ["paid", "partially_refunded", "pending", "awaiting_verification", "refunded", "failed", "expired"];
const INVOICE_STATUS_ORDER = ["open", "paid", "partially_refunded", "refunded", "expired", "void"];

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(value?: string | null): Date | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  if (!DAY_RE.test(day)) return null;
  const [year, month, date] = day.split("-").map(Number);
  const parsed = new Date(year, month - 1, date);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date ? parsed : null;
}

function normalizeDay(value?: string | null): string | null {
  const parsed = parseISODate(value);
  return parsed ? toISODate(parsed) : null;
}

export function dayInRange(day: string | null | undefined, range: ReportRange): boolean {
  if (!day) return false;
  const from = range.from?.slice(0, 10);
  const to = range.to?.slice(0, 10);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

export function bookingValueCents(booking: Pick<ReportBooking, "roundTrip" | "tripDetails">): number {
  if (booking.roundTrip) return Math.max(0, Math.round(booking.roundTrip.legChargeCents || 0));
  const amount = Number(booking.tripDetails?.estimatedTotal || booking.tripDetails?.estimatedPrice || 0);
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount * 100)) : 0;
}

export function isInactiveBooking(status: string): boolean {
  return INACTIVE_BOOKING_STATUSES.has(status.trim().toLowerCase());
}

export function reportStatusLabel(status: string): string {
  return statusLabel(status);
}

function statusLabel(status: string): string {
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!normalized) return "Unknown";
  const sentence = normalized.replaceAll("_", " ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function tripTypeLabel(tripType: string): string {
  const key = tripType.trim().toLowerCase();
  if (key === "airport") return "Airport";
  if (key === "city") return "City";
  if (key === "hourly") return "Hourly";
  return statusLabel(key || "trip");
}

export function methodLabel(method: string): string {
  return {
    card: "Card",
    apple_pay: "Apple Pay",
    cash_app: "Cash App Pay",
    venmo: "Venmo",
    zelle: "Zelle",
    cash: "Cash",
    bank_transfer: "Bank transfer",
    other: "Other",
  }[method.trim().toLowerCase()] || statusLabel(method);
}

export function paymentStateLabel(state: PaymentState): string {
  return {
    paid: "Paid",
    partially_refunded: "Partially refunded",
    refunded: "Refunded",
    pending: "Pending",
    failed: "Failed or expired",
    none: "No payment",
  }[state];
}

function shortPlace(value?: string): string {
  const first = (value || "").split(",")[0]?.trim() || "";
  return first;
}

function refundedCentsOf(payment: ReportPayment): number {
  const explicit = Math.max(0, Math.round(payment.refundedCents || 0));
  if (explicit > 0) return explicit;
  return payment.status.trim().toLowerCase() === "refunded" ? Math.max(0, Math.round(payment.amountCents)) : 0;
}

function resolvePaymentDay(payment: ReportPayment, bookingDays: Map<string, string>): string | null {
  return (
    normalizeDay(payment.tripDate) ||
    bookingDays.get(payment.bookingReference) ||
    normalizeDay(payment.paidAt) ||
    normalizeDay(payment.createdAt)
  );
}

function paymentStateOf(payment: ReportPayment): PaymentState {
  const status = payment.status.trim().toLowerCase();
  if (status === "paid") return refundedCentsOf(payment) > 0 ? "partially_refunded" : "paid";
  if (status === "partially_refunded") return "partially_refunded";
  if (status === "refunded") return "refunded";
  if (PENDING_PAYMENT_STATUSES.has(status)) return "pending";
  if (status === "failed" || status === "expired") return "failed";
  return "pending";
}

function paymentAmountCents(payment: ReportPayment, state: PaymentState): number {
  const amount = Math.max(0, Math.round(payment.amountCents));
  if (state === "paid" || state === "partially_refunded" || state === "refunded") {
    return Math.max(0, amount - refundedCentsOf(payment));
  }
  return amount;
}

function bucketStart(day: string, granularity: BucketGranularity): string {
  const date = parseISODate(day);
  if (!date) return day;
  if (granularity === "day") return toISODate(date);
  if (granularity === "week") return toISODate(startOfWeek(date, { weekStartsOn: 1 }));
  return toISODate(startOfMonth(date));
}

function granularityFor(startDay: string, endDay: string): BucketGranularity {
  const start = parseISODate(startDay);
  const end = parseISODate(endDay);
  if (!start || !end) return "month";
  const span = differenceInCalendarDays(end, start) + 1;
  if (span <= 14) return "day";
  if (span <= 84) return "week";
  return "month";
}

function buildBuckets(days: string[], range: ReportRange, granularity: BucketGranularity): ReportBucket[] {
  const sorted = [...days].filter(Boolean).sort();
  const firstDataDay = sorted[0];
  const lastDataDay = sorted[sorted.length - 1];
  const startDay = range.from?.slice(0, 10) || firstDataDay;
  let endDay = range.to?.slice(0, 10) || lastDataDay;
  if (!startDay || !endDay) return [];
  if (endDay < startDay) endDay = startDay;

  const start = parseISODate(startDay);
  const end = parseISODate(endDay);
  if (!start || !end) return [];

  let cursor = parseISODate(bucketStart(startDay, granularity));
  if (!cursor) return [];
  const spansYears = start.getFullYear() !== end.getFullYear();
  const isMonth = granularity === "month";
  const isWeek = granularity === "week";
  const buckets: ReportBucket[] = [];

  for (let guard = 0; cursor && toISODate(cursor) <= endDay && guard < 800; guard++) {
    buckets.push({
      key: toISODate(cursor),
      label: isMonth ? format(cursor, spansYears ? "MMM yy" : "MMM") : format(cursor, "MMM d"),
      fullLabel: isMonth
        ? format(cursor, "MMMM yyyy")
        : isWeek
          ? `Week of ${format(cursor, "MMM d, yyyy")}`
          : format(cursor, "EEE, MMM d, yyyy"),
      bookedCents: 0,
      collectedCents: 0,
      trips: 0,
    });
    cursor = isMonth ? addMonths(cursor, 1) : isWeek ? addWeeks(cursor, 1) : addDays(cursor, 1);
  }
  return buckets;
}

function breakdown(
  entries: Array<{ key: string; label?: string; value: number }>,
  total: number,
): BreakdownItem[] {
  const grouped = new Map<string, { label: string; value: number; count: number }>();
  for (const entry of entries) {
    const current = grouped.get(entry.key) || { label: entry.label || entry.key, value: 0, count: 0 };
    current.value += entry.value;
    current.count += 1;
    grouped.set(entry.key, current);
  }
  return [...grouped.entries()]
    .map(([key, item]) => ({
      key,
      label: item.label,
      value: item.value,
      count: item.count,
      share: total > 0 ? item.value / total : 0,
    }))
    .sort((a, b) => b.value - a.value || b.count - a.count || a.label.localeCompare(b.label));
}

export function computeReport({
  bookings,
  payments,
  invoices,
  discounts = [],
  chauffeurs = [],
  range,
}: {
  bookings: ReportBooking[];
  payments: ReportPayment[];
  invoices: ReportInvoice[];
  discounts?: ReportDiscountCode[];
  chauffeurs?: ReportChauffeur[];
  range: ReportRange;
}): ReportSummary {
  const chauffeurNames = new Map(chauffeurs.map((chauffeur) => [chauffeur.id, chauffeur.name]));

  // Payments and invoices belong to a booking; the base reference links a return leg back to its booking.
  const bookingDays = new Map<string, string>();
  for (const booking of bookings) {
    const base = booking.roundTrip?.bookingReference || booking.reference;
    const day = normalizeDay(booking.date);
    if (!day) continue;
    const isReturn = booking.leg === "return" || booking.roundTrip?.leg === "return";
    if (!bookingDays.has(base) || !isReturn) bookingDays.set(base, day);
  }

  const filteredBookings = bookings
    .map((booking) => ({ booking, day: normalizeDay(booking.date) }))
    .filter((entry): entry is { booking: ReportBooking; day: string } => dayInRange(entry.day, range));

  const filteredPayments = payments
    .map((payment) => ({ payment, day: resolvePaymentDay(payment, bookingDays) }))
    .filter((entry): entry is { payment: ReportPayment; day: string } => dayInRange(entry.day, range));

  const filteredInvoices = invoices
    .map((invoice) => ({
      invoice,
      day: normalizeDay(invoice.tripDate) || normalizeDay(invoice.issuedAt),
    }))
    .filter((entry): entry is { invoice: ReportInvoice; day: string } => dayInRange(entry.day, range));

  // Per-booking payment summary for the ledger and CSV.
  const paymentSummary = new Map<string, { state: PaymentState; cents: number; id: number }>();
  for (const { payment } of filteredPayments) {
    const state = paymentStateOf(payment);
    const cents = paymentAmountCents(payment, state);
    const current = paymentSummary.get(payment.bookingReference);
    if (
      !current ||
      PAYMENT_STATE_PRIORITY[state] > PAYMENT_STATE_PRIORITY[current.state] ||
      (PAYMENT_STATE_PRIORITY[state] === PAYMENT_STATE_PRIORITY[current.state] && payment.id > current.id)
    ) {
      paymentSummary.set(payment.bookingReference, { state, cents, id: payment.id });
    }
  }

  let activeTripCount = 0;
  let cancelledCount = 0;
  let completedCount = 0;
  let bookedValueCents = 0;
  let settledCents = 0;
  let refundedCents = 0;
  let pendingCents = 0;
  let paidPaymentCount = 0;

  const statusEntries: Array<{ key: string; label: string; value: number }> = [];
  const serviceEntries: Array<{ key: string; label: string; value: number }> = [];
  const methodEntries: Array<{ key: string; label: string; value: number }> = [];
  const paymentStatusEntries: Array<{ key: string; label: string; value: number }> = [];
  const invoiceEntries: Array<{ key: string; label: string; value: number }> = [];
  const customerMap = new Map<string, { name: string; email: string; trips: number; bookedCents: number }>();
  const routeMap = new Map<string, { route: string; trips: number; bookedCents: number }>();
  const chauffeurMap = new Map<string, { id: string; name: string; trips: number; valueCents: number }>();

  const ledger: LedgerRow[] = [];

  for (const { booking, day } of filteredBookings) {
    const status = booking.status.trim().toLowerCase();
    const inactive = INACTIVE_BOOKING_STATUSES.has(status);
    const valueCents = bookingValueCents(booking);
    const baseReference = booking.roundTrip?.bookingReference || booking.reference;
    const leg = booking.roundTrip ? booking.leg || booking.roundTrip.leg : booking.leg;
    const pickup = booking.tripDetails?.pickupLocation || booking.tripDetails?.pickup || "";
    const dropoff = booking.tripDetails?.dropoffLocation || booking.tripDetails?.destination || "";
    const pickupShort = shortPlace(pickup);
    const dropoffShort = shortPlace(dropoff);
    const route = [pickupShort, dropoffShort].filter(Boolean).join(" → ");
    const chauffeurId = booking.chauffeurId || null;
    const chauffeurName = chauffeurId ? chauffeurNames.get(chauffeurId) || "Unknown chauffeur" : "Unassigned";
    const payment = paymentSummary.get(baseReference) || { state: "none" as PaymentState, cents: 0, id: 0 };

    ledger.push({
      reference: booking.reference,
      baseReference,
      leg,
      date: day,
      time: booking.time || "",
      customerName: booking.name,
      customerEmail: booking.email,
      tripType: booking.tripType,
      pickup,
      dropoff,
      route: route || "—",
      chauffeurId,
      chauffeurName,
      status,
      bookedCents: valueCents,
      paymentState: payment.state,
      paymentCents: leg === "return" ? 0 : payment.cents,
    });

    statusEntries.push({ key: status, label: statusLabel(status), value: 1 });
    if (inactive) {
      if (status === "cancelled" || status === "rejected") cancelledCount += 1;
      continue;
    }

    activeTripCount += 1;
    if (status === "completed") completedCount += 1;
    bookedValueCents += valueCents;
    serviceEntries.push({ key: booking.tripType.toLowerCase() || "other", label: tripTypeLabel(booking.tripType), value: valueCents });

    const emailKey = (booking.email || booking.name).trim().toLowerCase();
    if (emailKey) {
      const customer = customerMap.get(emailKey) || {
        name: booking.name,
        email: booking.email,
        trips: 0,
        bookedCents: 0,
      };
      customer.trips += 1;
      customer.bookedCents += valueCents;
      customerMap.set(emailKey, customer);
    }

    if (route) {
      const existingRoute = routeMap.get(route) || { route, trips: 0, bookedCents: 0 };
      existingRoute.trips += 1;
      existingRoute.bookedCents += valueCents;
      routeMap.set(route, existingRoute);
    }

    const chauffeurKey = chauffeurId || "unassigned";
    const existingChauffeur = chauffeurMap.get(chauffeurKey) || {
      id: chauffeurKey,
      name: chauffeurName,
      trips: 0,
      valueCents: 0,
    };
    existingChauffeur.trips += 1;
    existingChauffeur.valueCents += valueCents;
    chauffeurMap.set(chauffeurKey, existingChauffeur);
  }

  for (const { payment } of filteredPayments) {
    const status = payment.status.trim().toLowerCase();
    const amount = Math.max(0, Math.round(payment.amountCents));
    if (SETTLED_PAYMENT_STATUSES.has(status)) {
      const refunded = refundedCentsOf(payment);
      settledCents += amount;
      refundedCents += refunded;
      paidPaymentCount += 1;
      methodEntries.push({
        key: payment.method.toLowerCase() || "other",
        label: methodLabel(payment.method),
        value: Math.max(0, amount - refunded),
      });
    } else if (PENDING_PAYMENT_STATUSES.has(status)) {
      pendingCents += amount;
    }
    paymentStatusEntries.push({
      key: status,
      label: statusLabel(status),
      value: amount,
    });
  }

  let outstandingCents = 0;
  let openInvoices = 0;
  let invoicedCents = 0;
  for (const { invoice } of filteredInvoices) {
    const status = invoice.status.trim().toLowerCase();
    const amount = Math.max(0, Math.round(invoice.amountCents));
    invoicedCents += amount;
    invoiceEntries.push({ key: status, label: statusLabel(status), value: amount });
    if (status === "open") {
      openInvoices += 1;
      outstandingCents += Math.max(0, amount - Math.max(0, Math.round(invoice.refundedCents || 0)));
    }
  }
  invoiceEntries.sort((a, b) => {
    const orderA = INVOICE_STATUS_ORDER.indexOf(a.key);
    const orderB = INVOICE_STATUS_ORDER.indexOf(b.key);
    return (orderA === -1 ? 99 : orderA) - (orderB === -1 ? 99 : orderB) || b.value - a.value;
  });
  paymentStatusEntries.sort((a, b) => {
    const orderA = PAYMENT_STATUS_ORDER.indexOf(a.key);
    const orderB = PAYMENT_STATUS_ORDER.indexOf(b.key);
    return (orderA === -1 ? 99 : orderA) - (orderB === -1 ? 99 : orderB) || b.value - a.value;
  });

  let discountCents = 0;
  let discountUses = 0;
  const discountCodes = discounts
    .map((code) => {
      let uses = 0;
      let codeDiscountCents = 0;
      let revenueCents = 0;
      for (const usage of code.usages || []) {
        const day = normalizeDay(usage.tripDate);
        if (!dayInRange(day, range)) continue;
        uses += 1;
        codeDiscountCents += Math.max(0, Math.round(usage.discountAmountCents || 0));
        if (PAID_BOOKING_STATUSES.has(usage.bookingStatus.trim().toLowerCase())) {
          revenueCents += Math.max(0, Math.round(usage.finalAmountCents || 0));
        }
      }
      discountCents += codeDiscountCents;
      discountUses += uses;
      return { code: code.code, label: code.label, uses, discountCents: codeDiscountCents, revenueCents };
    })
    .filter((code) => code.uses > 0)
    .sort((a, b) => b.discountCents - a.discountCents || b.uses - a.uses);

  const days = [
    ...filteredBookings.map((entry) => entry.day),
    ...filteredPayments.map((entry) => entry.day),
    ...filteredInvoices.map((entry) => entry.day),
  ];
  const effectiveRange: ReportRange = {
    from: range.from?.slice(0, 10) || [...days].sort()[0],
    to: range.to?.slice(0, 10) || [...days].sort().slice(-1)[0],
  };
  const granularity = effectiveRange.from && effectiveRange.to
    ? granularityFor(effectiveRange.from, effectiveRange.to)
    : "month";
  const series = buildBuckets(days, { from: effectiveRange.from, to: effectiveRange.to }, granularity);
  const bucketMap = new Map(series.map((bucket) => [bucket.key, bucket]));

  for (const { booking, day } of filteredBookings) {
    if (INACTIVE_BOOKING_STATUSES.has(booking.status.trim().toLowerCase())) continue;
    const bucket = bucketMap.get(bucketStart(day, granularity));
    if (!bucket) continue;
    bucket.bookedCents += bookingValueCents(booking);
    bucket.trips += 1;
  }
  for (const { payment, day } of filteredPayments) {
    if (!SETTLED_PAYMENT_STATUSES.has(payment.status.trim().toLowerCase())) continue;
    const bucket = bucketMap.get(bucketStart(day, granularity));
    if (!bucket) continue;
    bucket.collectedCents += Math.max(0, Math.round(payment.amountCents) - refundedCentsOf(payment));
  }

  const topCustomers = [...customerMap.values()]
    .sort((a, b) => b.bookedCents - a.bookedCents || b.trips - a.trips || a.name.localeCompare(b.name))
    .slice(0, 6);

  const topRoutes = [...routeMap.values()]
    .sort((a, b) => b.bookedCents - a.bookedCents || b.trips - a.trips || a.route.localeCompare(b.route))
    .slice(0, 6);

  const parsedChauffeurs = [...chauffeurMap.values()]
    .map((chauffeur) => ({
      ...chauffeur,
      share: bookedValueCents > 0 ? chauffeur.valueCents / bookedValueCents : 0,
    }))
    .sort((a, b) => b.valueCents - a.valueCents || b.trips - a.trips || a.name.localeCompare(b.name))
    .slice(0, 6);

  const tripCount = filteredBookings.length;

  return {
    metrics: {
      tripCount,
      activeTripCount,
      cancelledCount,
      completedCount,
      cancellationRate: tripCount > 0 ? cancelledCount / tripCount : 0,
      bookedValueCents,
      avgTripCents: activeTripCount > 0 ? Math.round(bookedValueCents / activeTripCount) : 0,
      settledCents,
      refundedCents,
      netRevenueCents: Math.max(0, settledCents - refundedCents),
      pendingCents,
      outstandingCents,
      openInvoices,
      paidPaymentCount,
      discountCents,
      discountUses,
    },
    granularity,
    series,
    bookingStatus: breakdown(statusEntries, tripCount),
    bookedByService: breakdown(serviceEntries, bookedValueCents),
    paymentMethods: breakdown(methodEntries, settledCents - refundedCents),
    paymentStatus: breakdown(paymentStatusEntries, paymentStatusEntries.reduce((total, entry) => total + entry.value, 0)),
    invoiceStatus: breakdown(invoiceEntries, invoicedCents),
    topCustomers,
    topRoutes,
    chauffeurs: parsedChauffeurs,
    discountCodes: discountCodes.slice(0, 6),
    ledger,
  };
}

export function formatMoneyCents(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export function formatCompactMoney(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(cents / 100);
}

export function formatShare(share: number): string {
  if (!Number.isFinite(share) || share <= 0) return "0%";
  if (share < 0.01) return "<1%";
  return `${Math.round(share * 100)}%`;
}
