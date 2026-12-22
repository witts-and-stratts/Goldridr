import assert from "node:assert/strict";
import test from "node:test";
import {
  computeReport,
  dayInRange,
  formatShare,
  paymentStateLabel,
  type ReportBooking,
  type ReportInvoice,
  type ReportPayment,
} from "../src/lib/report-data";

const baseBooking = {
  time: "09:00",
  name: "Ada Rider",
  email: "ada@example.com",
  status: "confirmed",
  tripType: "airport",
  chauffeurId: "c1",
  tripDetails: {
    estimatedTotal: 500,
    pickupLocation: "Austin Airport, Presidential Blvd",
    dropoffLocation: "Downtown Hotel, Main St",
  },
};

const bookings: ReportBooking[] = [
  { ...baseBooking, reference: "GR-ONE", date: "2026-06-11" },
  {
    ...baseBooking,
    reference: "GR-RT",
    leg: "outbound",
    date: "2026-06-12",
    roundTrip: { leg: "outbound", bookingReference: "GR-RT", legChargeCents: 30000, totalCents: 50000 },
  },
  {
    ...baseBooking,
    reference: "GR-RT-R",
    leg: "return",
    date: "2026-06-14",
    roundTrip: { leg: "return", bookingReference: "GR-RT", legChargeCents: 20000, totalCents: 50000 },
  },
  { ...baseBooking, reference: "GR-CAN", date: "2026-06-15", status: "cancelled", name: "Cancel Person", email: "cancel@example.com" },
  { ...baseBooking, reference: "GR-OUT", date: "2026-05-30" },
];

const payments: ReportPayment[] = [
  { id: 1, bookingReference: "GR-ONE", amountCents: 50000, method: "card", status: "paid", tripDate: "2026-06-11", refundedCents: 0 },
  { id: 2, bookingReference: "GR-RT", amountCents: 30000, method: "zelle", status: "partially_refunded", tripDate: "2026-06-12", refundedCents: 10000 },
  { id: 3, bookingReference: "GR-RT-R", amountCents: 20000, method: "zelle", status: "paid", tripDate: "2026-06-12" },
  { id: 4, bookingReference: "GR-CAN", amountCents: 25000, method: "card", status: "pending", tripDate: "2026-06-15" },
  { id: 5, bookingReference: "GR-ONE", amountCents: 10000, method: "card", status: "failed", tripDate: "2026-06-11" },
];

const invoices: ReportInvoice[] = [
  { number: "INV-1", status: "open", amountCents: 40000, tripDate: "2026-06-11" },
  { number: "INV-2", status: "paid", amountCents: 50000, tripDate: "2026-06-12" },
  { number: "INV-3", status: "open", amountCents: 10000, refundedCents: 2500, tripDate: "2026-06-14" },
  { number: "INV-4", status: "paid", amountCents: 99900, tripDate: "2026-04-01" },
];

const discounts = [
  {
    code: "SAVE10",
    label: "Ten percent",
    usages: [
      { tripDate: "2026-06-11", bookingStatus: "confirmed", discountAmountCents: 5000, finalAmountCents: 45000 },
      { tripDate: "2026-06-15", bookingStatus: "cancelled", discountAmountCents: 2000, finalAmountCents: 20000 },
      { tripDate: "2026-04-01", bookingStatus: "completed", discountAmountCents: 9000, finalAmountCents: 91000 },
    ],
  },
];

test("dayInRange compares service days inclusively", () => {
  assert.equal(dayInRange("2026-06-01", { from: "2026-06-01", to: "2026-06-30" }), true);
  assert.equal(dayInRange("2026-06-30", { from: "2026-06-01", to: "2026-06-30" }), true);
  assert.equal(dayInRange("2026-07-01", { from: "2026-06-01", to: "2026-06-30" }), false);
  assert.equal(dayInRange("2026-06-11", {}), true);
});

test("computeReport totals trips, booked value, payments, invoices, and discounts for a period", () => {
  const summary = computeReport({
    bookings,
    payments,
    invoices,
    discounts,
    chauffeurs: [{ id: "c1", name: "James Mercer" }],
    range: { from: "2026-06-01", to: "2026-06-30" },
  });

  // 4 trips in June (one-way, both round-trip legs, cancelled); the May trip is excluded.
  assert.equal(summary.metrics.tripCount, 4);
  assert.equal(summary.metrics.activeTripCount, 3);
  assert.equal(summary.metrics.cancelledCount, 1);
  assert.equal(summary.metrics.cancellationRate, 0.25);
  assert.equal(summary.metrics.bookedValueCents, 100000);
  assert.equal(summary.metrics.avgTripCents, 33333);

  // Settled: 500 + 300 + 200 = 100000; refunded 10000; net 90000; pending 25000.
  assert.equal(summary.metrics.settledCents, 100000);
  assert.equal(summary.metrics.refundedCents, 10000);
  assert.equal(summary.metrics.netRevenueCents, 90000);
  assert.equal(summary.metrics.pendingCents, 25000);
  assert.equal(summary.metrics.paidPaymentCount, 3);

  assert.equal(summary.metrics.outstandingCents, 47500);
  assert.equal(summary.metrics.openInvoices, 2);

  assert.equal(summary.metrics.discountCents, 7000);
  assert.equal(summary.metrics.discountUses, 2);
  assert.deepEqual(summary.discountCodes, [
    { code: "SAVE10", label: "Ten percent", uses: 2, discountCents: 7000, revenueCents: 45000 },
  ]);

  const methods = Object.fromEntries(summary.paymentMethods.map((item) => [item.key, item.value]));
  assert.deepEqual(methods, { card: 50000, zelle: 40000 });

  const statuses = Object.fromEntries(summary.bookingStatus.map((item) => [item.key, item.count]));
  assert.deepEqual(statuses, { confirmed: 3, cancelled: 1 });
});

test("computeReport groups the series by week and attributes payments to the booking's trip date", () => {
  // Payment has no tripDate; it should fall back to the booking's outbound date.
  const paymentWithoutTripDate: ReportPayment = {
    id: 9,
    bookingReference: "GR-RT",
    amountCents: 25000,
    method: "cash",
    status: "paid",
    createdAt: "2026-07-05T12:00:00Z",
  };
  const summary = computeReport({
    bookings,
    payments: [...payments, paymentWithoutTripDate],
    invoices,
    range: { from: "2026-06-01", to: "2026-06-30" },
  });

  assert.equal(summary.granularity, "week");
  assert.equal(summary.metrics.settledCents, 125000);
  const seriesCollected = summary.series.reduce((total, bucket) => total + bucket.collectedCents, 0);
  const seriesBooked = summary.series.reduce((total, bucket) => total + bucket.bookedCents, 0);
  const seriesTrips = summary.series.reduce((total, bucket) => total + bucket.trips, 0);
  assert.equal(seriesCollected, 115000);
  assert.equal(seriesBooked, 100000);
  assert.equal(seriesTrips, 3);
});

test("computeReport builds the ledger with payment state only once for a round trip", () => {
  const summary = computeReport({
    bookings,
    payments,
    invoices,
    chauffeurs: [{ id: "c1", name: "James Mercer" }],
    range: { from: "2026-06-01", to: "2026-06-30" },
  });

  const oneWay = summary.ledger.find((row) => row.reference === "GR-ONE")!;
  assert.equal(oneWay.chauffeurName, "James Mercer");
  assert.equal(oneWay.paymentState, "paid");
  assert.equal(oneWay.paymentCents, 50000);
  assert.equal(oneWay.route, "Austin Airport → Downtown Hotel");
  assert.equal(oneWay.bookedCents, 50000);

  const outbound = summary.ledger.find((row) => row.reference === "GR-RT")!;
  const inbound = summary.ledger.find((row) => row.reference === "GR-RT-R")!;
  assert.equal(outbound.leg, "outbound");
  assert.equal(inbound.leg, "return");
  assert.equal(outbound.bookedCents, 30000);
  assert.equal(inbound.bookedCents, 20000);
  assert.equal(outbound.paymentState, "partially_refunded");
  assert.equal(inbound.paymentState, "partially_refunded");
  assert.equal(inbound.paymentCents, 0);

  assert.equal(summary.ledger.some((row) => row.reference === "GR-OUT"), false);
});

test("expired payment holds reduce active trips without counting as cancellations", () => {
  const summary = computeReport({
    bookings: [{ ...baseBooking, reference: "GR-EXP", date: "2026-06-20", status: "payment_expired" }],
    payments: [],
    invoices: [],
    range: { from: "2026-06-01", to: "2026-06-30" },
  });
  assert.equal(summary.metrics.tripCount, 1);
  assert.equal(summary.metrics.activeTripCount, 0);
  assert.equal(summary.metrics.cancelledCount, 0);
  assert.equal(summary.metrics.cancellationRate, 0);
  assert.equal(summary.metrics.bookedValueCents, 0);
  assert.equal(summary.bookingStatus[0]?.label, "Payment expired");
});

test("formatShare and paymentStateLabel handle edge values", () => {
  assert.equal(formatShare(0), "0%");
  assert.equal(formatShare(0.004), "<1%");
  assert.equal(formatShare(0.326), "33%");
  assert.equal(paymentStateLabel("none"), "No payment");
  assert.equal(paymentStateLabel("partially_refunded"), "Partially refunded");
});
