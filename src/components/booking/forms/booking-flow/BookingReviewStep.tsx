import { BookingSummary } from '@/components/booking/BookingSummary';
import type { BookingPricingOverride } from '@/lib/booking-pricing';
import type {
  BookingServiceType,
  UnifiedBookingData,
} from '@/lib/form-schemas';

import type { DistanceData, FlightDetails, HourlyData } from './types';

type BookingReviewStepProps = {
  serviceType: BookingServiceType;
  bookingData: UnifiedBookingData;
  distanceData: DistanceData | null;
  hourlyData?: HourlyData;
  flightDetails: FlightDetails | null;
  isDistanceLoading: boolean;
  pricing?: BookingPricingOverride | null;
};

export function BookingReviewStep({
  serviceType,
  bookingData,
  distanceData,
  hourlyData,
  flightDetails,
  isDistanceLoading,
  pricing,
}: BookingReviewStepProps) {
  return (
    <BookingSummary
      bookingType={serviceType === 'city' ? 'town' : serviceType}
      bookingData={bookingData}
      distanceData={distanceData}
      hourlyData={hourlyData}
      flightDetails={serviceType === 'airport' ? flightDetails : null}
      isDistanceLoading={isDistanceLoading}
      pricing={pricing}
    />
  );
}
