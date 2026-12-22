export interface DashboardBooking {
  id: number;
  reference: string;
  tripType: string;
  date: string;
  time: string;
  name: string;
  email: string;
  status: string;
  chauffeurId?: string | null;
  roundTrip?: { leg: "outbound" | "return"; bookingReference: string; legChargeCents: number; totalCents: number; otherLeg: { reference: string; leg?: "outbound" | "return"; date: string; time: string; status: string } } | null;
  tripDetails: {
    estimatedTotal?: number;
    estimatedPrice?: number;
    pickupLocation?: string;
    pickup?: string;
  };
  createdAt: string;
}
