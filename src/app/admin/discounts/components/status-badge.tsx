import { Status } from "@/components/admin-ui/status";
import type { DiscountCode } from "../types";
import { discountStatus } from "../utils";

export function StatusBadge( { discount }: { discount: DiscountCode } ) {
  const status = discountStatus( discount );
  if ( status === "active" ) return <Status tone="success">Active</Status>;
  if ( status === "expired" ) return <Status>Expired</Status>;
  if ( status === "exhausted" ) return <Status tone="warning">Limit reached</Status>;
  return <Status>Disabled</Status>;
}
