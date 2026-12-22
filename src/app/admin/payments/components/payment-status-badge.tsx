import { Status, type StatusTone } from "@/components/admin-ui/status";
import type { PaymentStatus } from "../types";

export const PAYMENT_STATUS: Record<PaymentStatus, { tone: StatusTone; label: string }> = {
  paid: { tone: "success", label: "Paid" },
  pending: { tone: "warning", label: "Pending" },
  awaiting_verification: { tone: "warning", label: "Needs review" },
  partially_refunded: { tone: "info", label: "Part refunded" },
  refunded: { tone: "neutral", label: "Refunded" },
  failed: { tone: "danger", label: "Failed" },
  expired: { tone: "neutral", label: "Expired" },
};

export function PaymentStatusBadge( { status }: { status: PaymentStatus } ) {
  const { tone, label } = PAYMENT_STATUS[ status ] ?? PAYMENT_STATUS.failed;
  return <Status tone={ tone }>{ label }</Status>;
}
