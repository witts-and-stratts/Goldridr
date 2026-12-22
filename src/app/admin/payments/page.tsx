"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { Loader2, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/admin-ui/button";
import { ConfirmDialog } from "@/components/admin-ui/confirm-dialog";
import { Page, PageHeader } from "@/components/admin-ui/page";
import type { Payment, PaymentBooking, PaymentMethod, PaymentStatus } from "./types";
import { formatMoney } from "./utils";
import { SummaryCards } from "./components/summary-cards";
import { PaymentsTable } from "./components/payments-table";
import { RecordPaymentDialog } from "./components/record-payment-dialog";
import { PaymentTransactionDialog } from "./components/payment-transaction-dialog";
import { EmailDocumentDialog } from "@/app/admin/components/email-document-dialog";
import { RefundDialog, type RefundRequest } from "./components/refund-dialog";

export default function PaymentsPage() {
  const queryClient = useQueryClient();

  const { data: paymentsData, isPending: paymentsPending } = useQuery({
    queryKey: qk.payments(),
    queryFn: async () => {
      const res = await fetch("/api/admin/payments");
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load payments");
      return data.payments as Payment[];
    },
  });

  const { data: bookingsData } = useQuery({
    queryKey: qk.bookings(),
    queryFn: async () => {
      const res = await fetch("/api/admin/bookings");
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load bookings");
      // Payments belong to the booking, so a round trip's return ride is not offered separately.
      return (data.bookings as Array<PaymentBooking & { leg?: string }>).filter(booking => booking.leg !== "return");
    },
  });

  const payments = useMemo(() => paymentsData ?? [], [paymentsData]);
  const bookings = useMemo(() => bookingsData ?? [], [bookingsData]);
  const loading = paymentsPending;

  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailsPaymentId, setDetailsPaymentId] = useState<number | null>(null);
  const [refundPaymentId, setRefundPaymentId] = useState<number | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [pendingDeletePayment, setPendingDeletePayment] = useState<Payment | null>(null);
  const [bookingReference, setBookingReference] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [status, setStatus] = useState<PaymentStatus>("paid");
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");

  const summary = useMemo(() => {
    const paid = payments.filter(p => p.status === "paid" || p.status === "partially_refunded").reduce((t, p) => t + p.amountCents - (p.refundedCents || 0), 0);
    const pending = payments.filter(p => p.status === "pending").reduce((t, p) => t + p.amountCents, 0);
    const refunded = payments.reduce((t, p) => t + (p.refundedCents || (p.status === "refunded" ? p.amountCents : 0)), 0);
    return { paid, pending, refunded };
  }, [payments]);

  function resetForm() {
    setBookingReference("");
    setAmount("");
    setMethod("card");
    setStatus("paid");
    setTransactionReference("");
    setNotes("");
  }

  function selectBooking(reference: string) {
    const booking = bookings.find(candidate => candidate.reference === reference);
    if (booking?.status === "cancelled") return;
    setBookingReference(reference);
    const quote = booking?.tripDetails?.estimatedTotal ?? booking?.tripDetails?.estimatedPrice;
    setAmount(quote === undefined ? "" : quote.toFixed(2));
  }

  async function recordPayment(event: React.FormEvent) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!bookingReference || !Number.isFinite(numericAmount) || numericAmount < 0) {
      toast.error("Choose a booking and enter a valid amount");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingReference,
          amountCents: Math.round(numericAmount * 100),
          currency: "USD",
          method,
          status,
          transactionReference: transactionReference.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to record payment");
      toast.success(status === "paid" ? "Payment recorded and booking confirmed" : "Payment recorded");
      setDialogOpen(false);
      resetForm();
      await queryClient.invalidateQueries({ queryKey: qk.payments() });
      await queryClient.invalidateQueries({ queryKey: qk.bookings() });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to record payment");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(payment: Payment, nextStatus: PaymentStatus) {
    try {
      const response = await fetch("/api/admin/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: payment.id, status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Failed to update payment");
      queryClient.invalidateQueries({ queryKey: qk.payments() });
      toast.success(
        nextStatus === "paid"
          ? "Payment marked paid and booking confirmed"
          : `Payment marked ${nextStatus}`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update payment");
    }
  }

  function removePayment(payment: Payment) {
    setPendingDeletePayment(payment);
  }

  async function confirmRemovePayment() {
    if (!pendingDeletePayment) return;
    const response = await fetch(`/api/admin/payments?id=${pendingDeletePayment.id}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.error || "Failed to delete payment");
    queryClient.invalidateQueries({ queryKey: qk.payments() });
    toast.success("Payment deleted");
  }

  async function verifyZelle(payment: Payment, action: "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("Why could this transfer not be verified?") || "Transfer could not be verified" : undefined;
    try {
      const response = await fetch(`/api/admin/payments/${payment.id}/verification`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, reason }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Verification failed");
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.payments() }), queryClient.invalidateQueries({ queryKey: qk.bookings() })]);
      toast.success(action === "approve" ? "Zelle payment approved and booking confirmed" : "Zelle claim rejected and slot released");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Verification failed"); }
  }

  function refundPayment(payment: Payment) {
    setDetailsPaymentId(null);
    setRefundPaymentId(payment.id);
  }

  async function submitRefund(payment: Payment, request: RefundRequest): Promise<boolean> {
    try {
      const response = await fetch(`/api/admin/payments/${payment.id}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...request, manualConfirmed: payment.provider === "manual" }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Refund failed");
      await Promise.all([queryClient.invalidateQueries({ queryKey: qk.payments() }), queryClient.invalidateQueries({ queryKey: qk.bookings() })]);
      const refunded = formatMoney(data.amountCents ?? 0, payment.currency);
      toast.success(request.legs.length ? `Refunded ${refunded} and cancelled the ${request.legs.join(" and ")} leg` : request.amountCents ? `Refunded ${refunded}` : "Payment refunded and booking cancelled");
      return true;
    } catch (error) { toast.error(error instanceof Error ? error.message : "Refund failed"); return false; }
  }

  return (
    <Page>
      <PageHeader
        title="Payments"
        description="Every payment attempt and how the processor settled it."
        actions={<>
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="Refresh" title="Refresh" onClick={() => {
            queryClient.invalidateQueries({ queryKey: qk.payments() });
            queryClient.invalidateQueries({ queryKey: qk.bookings() });
          }} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          </Button>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus />
            Record payment
          </Button>
        </>}
      />

      <SummaryCards summary={summary} />

      <PaymentsTable
        payments={payments}
        loading={loading}
        onUpdateStatus={updateStatus}
        onRemove={removePayment}
        onVerify={verifyZelle}
        onRefund={refundPayment}
        onViewDetails={payment => setDetailsPaymentId(payment.id)}
        onEmailReceipt={setReceiptPayment}
      />

      <PaymentTransactionDialog
        payment={payments.find(payment => payment.id === detailsPaymentId) || null}
        onClose={() => setDetailsPaymentId(null)}
        onRefund={refundPayment}
        onEmailReceipt={payment => { setDetailsPaymentId(null); setReceiptPayment(payment); }}
      />

      <EmailDocumentDialog
        onClose={() => setReceiptPayment(null)}
        document={receiptPayment ? {
          id: String(receiptPayment.id),
          title: `Email receipt for ${receiptPayment.bookingReference}`,
          description: `Sends the ${formatMoney(receiptPayment.amountCents, receiptPayment.currency)} payment receipt from GoldRidr with the PDF attached.`,
          attachment: `receipt-${receiptPayment.bookingReference}.pdf`,
          defaultTo: receiptPayment.customerEmail,
          url: `/api/admin/payments/${receiptPayment.id}/email`,
          queryKey: [...qk.payments(), receiptPayment.id, "receipt-email"],
          sendLabel: "Send receipt",
          sentMessage: to => `Receipt for ${receiptPayment.bookingReference} sent to ${to}`,
        } : null}
      />

      <RefundDialog
        payment={payments.find(payment => payment.id === refundPaymentId) || null}
        onClose={() => setRefundPaymentId(null)}
        onSubmit={submitRefund}
      />

      <RecordPaymentDialog
        open={dialogOpen}
        onOpenChange={open => { setDialogOpen(open); if (!open) resetForm(); }}
        bookings={bookings}
        bookingReference={bookingReference}
        amount={amount}
        method={method}
        status={status}
        transactionReference={transactionReference}
        notes={notes}
        saving={saving}
        onSelectBooking={selectBooking}
        onAmountChange={setAmount}
        onMethodChange={setMethod}
        onStatusChange={setStatus}
        onTransactionRefChange={setTransactionReference}
        onNotesChange={setNotes}
        onSubmit={recordPayment}
      />

      <ConfirmDialog
        open={pendingDeletePayment !== null}
        onOpenChange={open => { if (!open) setPendingDeletePayment(null); }}
        title="Delete payment record?"
        description={<>
          Delete the payment record for booking <span className="font-mono text-foreground">{pendingDeletePayment?.bookingReference}</span>? This cannot be undone.
        </>}
        confirmLabel="Delete payment"
        pendingLabel="Deleting…"
        onConfirm={confirmRemovePayment}
      />
    </Page>
  );
}
