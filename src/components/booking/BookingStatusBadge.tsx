import { Status, type StatusTone } from "@/components/admin-ui/status";
import { formatBookingStatus } from "@/lib/booking-status-label";

const TONES: Record<string, StatusTone> = {
  confirmed: "success",
  accepted: "success",
  pending: "warning",
  pending_payment: "warning",
  payment_review: "warning",
  cancelled: "neutral",
  rejected: "danger",
  payment_expired: "neutral",
};

export function BookingStatusBadge( { status }: { status: string } ) {
  const label = formatBookingStatus( status );
  return <Status tone={ TONES[ status.trim().toLowerCase() ] }>{ label.charAt( 0 ) + label.slice( 1 ).toLowerCase() }</Status>;
}
