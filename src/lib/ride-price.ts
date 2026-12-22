// Admin ride lists show one row per leg. A round trip stores its combined fare on
// the outbound leg, so each row uses the leg's own share when one is provided.
export interface PricedRide {
  tripDetails?: { estimatedTotal?: number; estimatedPrice?: number } | null;
  roundTrip?: { legChargeCents: number } | null;
}

export function ridePrice( ride: PricedRide ): number {
  if ( ride.roundTrip ) return ride.roundTrip.legChargeCents / 100;
  return ride.tripDetails?.estimatedTotal || ride.tripDetails?.estimatedPrice || 0;
}
