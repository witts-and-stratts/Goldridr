"use client";

import { ArrowRight, BadgeDollarSign, CalendarDays, Clock, DoorOpen, Flag, Loader2, MapPin, Plane, Route, Timer, Undo2, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import type { BookingPricingOverride } from "@/lib/booking-pricing";

interface BookingSummaryData {
  date?: Date | string;
  time?: string;
  passengers?: string | number;
  flightNumber?: string;
  terminal?: string;
  pickupLocation?: string;
  dropoffLocation?: string;
  roundTrip?: boolean;
  returnDate?: Date | string;
  returnTime?: string;
  returnFlightNumber?: string;
}

interface BookingSummaryProps {
  bookingType: "airport" | "town" | "hourly";
  bookingData: BookingSummaryData;
  distanceData?: {
    total_miles: number;
    duration_text: string;
    total_price: number;
    price_per_mile: number;
    round_trip_discount_percent?: number;
  } | null;
  hourlyData?: {
    hours: number;
    rate: number;
    totalPrice: number;
  };
  flightDetails?: {
    airline: string;
    departure: string;
    arrival: string;
    status: string;
    flightNumber: string;
    terminal: string;
    departureTerminal: string;
    gate: string;
    origin: string;
    destination: string;
    originAirport: string;
    destinationAirport: string;
    flightDate: string;
  } | null;
  isDistanceLoading?: boolean;
  /** Admin price overrides; the summary shows these instead of the calculated fare. */
  pricing?: BookingPricingOverride | null;
}

const formatDuration = ( minutes: number ) => {
  const hours = Math.floor( minutes / 60 );
  const rest = minutes % 60;
  return hours ? `${ hours } hr${ hours === 1 ? "" : "s" }${ rest ? ` ${ rest } min` : "" }` : `${ rest } min`;
};

const LABEL_ICON = "mr-1.5 inline size-3.5 -translate-y-px align-middle";

const formatShortDate = ( value?: Date | string ) =>
  value ? new Date( value ).toLocaleDateString( undefined, { day: 'numeric', month: 'short' } ) : '-';

interface LegCardProps {
  label: string;
  date?: Date | string;
  time?: string;
  flightNumber?: string;
  terminal?: string;
  pickup?: string;
  dropoff?: string;
  price?: number;
}

function RouteStops( { pickup, dropoff, pickupLabel = "Pickup", dropoffLabel = "Dropoff", large }: { pickup?: string; dropoff?: string; pickupLabel?: string; dropoffLabel?: string; large?: boolean } ) {
  const stop = ( label: string, value: string | undefined, Icon: typeof MapPin, last: boolean ) => (
    <div className="grid grid-cols-[0.875rem_minmax(0,1fr)] gap-x-1.5">
      <div className="flex flex-col items-center pt-[5px]">
        <Icon className="size-3.5 shrink-0 text-gray-500" aria-hidden />
        { !last && <span aria-hidden className="mt-1.5 w-px flex-1 bg-gray-500/50" /> }
      </div>
      <div className={ last ? undefined : "pb-3" }>
        <span className="block text-xs text-gray-500">{ label }</span>
        <span className={ `font-normal text-white leading-tight${ large ? " text-lg" : "" }` }>{ value || "-" }</span>
      </div>
    </div>
  );
  return (
    <div>
      { stop( pickupLabel, pickup, MapPin, dropoff === undefined ) }
      { dropoff !== undefined && stop( dropoffLabel, dropoff, Flag, true ) }
    </div>
  );
}

function LegCard( { label, date, time, flightNumber, terminal, pickup, dropoff, price }: LegCardProps ) {
  return (
    <section aria-label={ `${ label } leg` } className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold">{ label === "Return" ? <Undo2 className="size-3.5" aria-hidden /> : <ArrowRight className="size-3.5" aria-hidden /> }{ label }</span>
        { price !== undefined && <span className="font-wide text-sm text-gray-300">${ price.toFixed( 2 ) }</span> }
      </div>
      <div className="flex justify-between">
        <div>
          <span className="block text-xs text-gray-500"><CalendarDays className={ LABEL_ICON } aria-hidden />Date</span>
          <span className="font-bold font-wide text-2xl">{ formatShortDate( date ) }</span>
        </div>
        <div className="text-right">
          <span className="block text-xs text-gray-500"><Clock className={ LABEL_ICON } aria-hidden />Time</span>
          <span className="font-bold text-2xl font-wide">{ time || '-' }</span>
        </div>
      </div>
      { ( flightNumber || terminal ) && (
        <div className="flex justify-between">
          <div>
            <span className="block text-xs text-gray-500"><Plane className={ LABEL_ICON } aria-hidden />Flight</span>
            <span className="font-bold text-lg font-wide">{ flightNumber || '-' }</span>
          </div>
          { terminal && (
            <div className="text-right">
              <span className="block text-xs text-gray-500"><DoorOpen className={ LABEL_ICON } aria-hidden />Terminal</span>
              <span className="font-bold text-lg font-wide">{ terminal }</span>
            </div>
          ) }
        </div>
      ) }
      <RouteStops pickup={ pickup } dropoff={ dropoff ?? "" } />
    </section>
  );
}

export function BookingSummary( {
  bookingType,
  bookingData,
  distanceData,
  hourlyData,
  flightDetails,
  isDistanceLoading,
  pricing,
}: BookingSummaryProps ) {
  const isRoundTrip = Boolean( bookingData.roundTrip ) && bookingType !== "hourly";
  const legs = isRoundTrip ? 2 : 1;
  const overridePrice = pricing?.totalCents !== undefined ? pricing.totalCents / 100 : undefined;

  if ( distanceData && pricing ) {
    distanceData = {
      ...distanceData,
      total_miles: pricing.totalMiles ?? distanceData.total_miles,
      duration_text: pricing.durationMinutes ? formatDuration( pricing.durationMinutes ) : distanceData.duration_text,
      price_per_mile: pricing.pricePerMile ?? distanceData.price_per_mile,
      total_price: overridePrice !== undefined ? overridePrice / legs : distanceData.total_price,
    };
  }
  if ( hourlyData && pricing ) {
    const hours = pricing.durationMinutes ? pricing.durationMinutes / 60 : hourlyData.hours;
    const totalPrice = overridePrice ?? hourlyData.totalPrice;
    hourlyData = { hours: Number( hours.toFixed( 2 ) ), rate: hours ? Number( ( totalPrice / hours ).toFixed( 2 ) ) : hourlyData.rate, totalPrice };
  }

  const manualDiscount = pricing?.discountCents !== undefined ? pricing.discountCents / 100 : undefined;
  const discountPercent = manualDiscount !== undefined ? pricing?.discountPercent : distanceData?.round_trip_discount_percent ?? 0;
  const roundTripFare = distanceData ? distanceData.total_price * 2 : 0;
  const discount = manualDiscount ?? ( isRoundTrip ? Math.round( roundTripFare * ( discountPercent ?? 0 ) ) / 100 : 0 );
  const discountLabel = `${ manualDiscount !== undefined ? "Discount" : "Round trip discount" }${ discountPercent ? ` (${ discountPercent }%)` : "" }`;
  const discountRow = discount > 0 && (
    <div className="flex justify-between text-sm text-gray-400 mb-1">
      <span>{ discountLabel }</span>
      <span>−${ discount.toFixed( 2 ) }</span>
    </div>
  );

  return (
    <motion.div className="booking-summary overflow-hidden rounded-md bg-black/60 text-white text-sm shadow-lg border border-border/20 m-4 mr-2 min-h-[calc(100%-2rem)]">
      {/* Flight Details Section (Airport Only) */ }
      { bookingType === "airport" && flightDetails && (
        <>
            <div className="p-5 pb-4">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>From</span>
                <span>To</span>
              </div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-3xl font-bold font-wide text-white">{ flightDetails.departure }</span>
                <div className="flex-1 flex items-center justify-center px-4">
                  <div className="h-px w-full bg-gray-300 relative">
                    <Plane className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-4 text-[#D4AF37] rotate-90" />
                  </div>
                </div>
                <span className="text-3xl font-bold font-wide text-white">{ flightDetails.arrival }</span>
              </div>
              <div className="flex justify-between text-lg text-gray-500 font-wide">
                <span>{ flightDetails.origin }</span>
                <span>{ flightDetails.destination }</span>
              </div>
            </div>
            <div className="border-t border-dashed border-gray-800 mx-5"></div>
        </>
      ) }

      { isRoundTrip ? (
        <div className="p-5 pt-4 space-y-4">
          <LegCard
            label="Outbound"
            date={ bookingData.date }
            time={ bookingData.time }
            flightNumber={ bookingType === "airport" ? flightDetails?.flightNumber || bookingData.flightNumber : undefined }
            terminal={ bookingType === "airport" ? bookingData.terminal : undefined }
            pickup={ bookingData.pickupLocation }
            dropoff={ bookingData.dropoffLocation }
            price={ distanceData?.total_price }
          />
          <div className="border-t border-dashed border-gray-800"></div>
          {/* The return leg runs the same route in reverse. */ }
          <LegCard
            label="Return"
            date={ bookingData.returnDate }
            time={ bookingData.returnTime }
            flightNumber={ bookingType === "airport" ? bookingData.returnFlightNumber : undefined }
            pickup={ bookingData.dropoffLocation }
            dropoff={ bookingData.pickupLocation }
            price={ distanceData?.total_price }
          />
          <div className="border-t border-dashed border-gray-800"></div>
          <div>
            <span className="block text-xs text-gray-500"><Users className={ LABEL_ICON } aria-hidden />Passengers</span>
            <span className="font-bold text-lg font-wide">{ bookingData.passengers }</span>
          </div>
        </div>
      ) : (
        <>
        {/* Common Trip Details */ }
        <div className="p-5 pt-4 space-y-4">
          <div className="flex justify-between">
            <div>
              <span className="block text-xs text-gray-500"><CalendarDays className={ LABEL_ICON } aria-hidden />Date</span>
              <span className="font-bold font-wide text-2xl">
                { bookingData.date ? new Date( bookingData.date ).toLocaleDateString( undefined, { day: 'numeric', month: 'short' } ) : '-' }
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs text-gray-500"><Clock className={ LABEL_ICON } aria-hidden />Time</span>
              <span className="font-bold text-2xl font-wide">{ bookingData.time || '-' }</span>
            </div>
          </div>

          { bookingType === "hourly" ? (
            <div className="flex justify-between">
              <div>
                <span className="block text-xs text-gray-500"><Timer className={ LABEL_ICON } aria-hidden />Duration</span>
                <span className="font-bold text-2xl font-wide">{ hourlyData?.hours || 0 } Hours</span>
              </div>
              <div className="text-right">
                <span className="block text-xs text-gray-500"><BadgeDollarSign className={ LABEL_ICON } aria-hidden />Rate</span>
                <span className="font-bold text-2xl font-wide">${ hourlyData?.rate || 0 }/hr</span>
              </div>
            </div>
          ) : (
            <div className="flex justify-between">
              <div>
                <span className="block text-xs text-gray-500"><Users className={ LABEL_ICON } aria-hidden />Passengers</span>
                <span className="font-bold text-lg font-wide">{ bookingData.passengers }</span>
              </div>
              { bookingType === "airport" && (
                <div className="text-right">
                  <span className="block text-xs text-gray-500"><Plane className={ LABEL_ICON } aria-hidden />Flight</span>
                  <span className="font-bold text-lg font-wide">{ flightDetails?.flightNumber || bookingData.flightNumber }</span>
                </div>
              ) }
            </div>
          ) }
          { bookingType === "airport" && bookingData.terminal && (
            <div>
              <span className="block text-xs text-gray-500"><DoorOpen className={ LABEL_ICON } aria-hidden />Airport Terminal</span>
              <span className="font-bold text-lg font-wide">{ bookingData.terminal }</span>
            </div>
          ) }
        </div>

        <div className="border-t border-dashed border-gray-800 mx-5"></div>

        {/* Location Section */ }
        <div className="p-5 pt-4 space-y-3">
          <RouteStops
            large
            pickupLabel="Pickup Location"
            dropoffLabel="Dropoff Location"
            pickup={ bookingData.pickupLocation }
            dropoff={ bookingType !== "hourly" ? bookingData.dropoffLocation ?? "" : undefined }
          />
        </div>
        </>
      ) }

      <div className="border-t border-dashed border-gray-800 mx-5"></div>

      {/* Pricing Section */ }
      <div className="p-5 pt-4 space-y-3">
        { bookingType === "hourly" && hourlyData ? (
          <div className="border-t border-gray-800 pt-3">
            <div className="flex justify-between text-sm text-gray-400 mb-1">
              <span>{ hourlyData.hours } hours × ${ hourlyData.rate }/hr</span>
            </div>
            { discountRow }
            <div className="flex justify-between items-end">
              <span className="text-xs text-gray-500">Total</span>
              <span className="text-3xl font-bold text-gold font-wide">${ ( hourlyData.totalPrice - discount ).toFixed( 2 ) }</span>
            </div>
          </div>
        ) : (
          <AnimatePresence>
            { isDistanceLoading ? (
              <motion.div
                initial={ { opacity: 0, height: 0 } }
                animate={ { opacity: 1, height: "auto" } }
                exit={ { opacity: 0, height: 0 } }
                transition={ { duration: 0.5 } }
                className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-gold" />
                <span className="ml-2 text-sm text-gray-500">Calculating distance...</span>
              </motion.div>
            ) : distanceData ? (
              <motion.div
                initial={ { opacity: 0, height: 0 } }
                animate={ { opacity: 1, height: "auto" } }
                exit={ { opacity: 0, height: 0 } }
                transition={ { duration: 0.3 } }
              >
                <div
                  className="flex justify-between">
                  <div>
                    <span className="block text-xs text-gray-500"><Route className={ LABEL_ICON } aria-hidden />{ isRoundTrip ? "Distance (each way)" : "Distance" }</span>
                    <span className="font-bold text-lg font-wide">{ distanceData.total_miles } mi</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-xs text-gray-500"><Timer className={ LABEL_ICON } aria-hidden />{ isRoundTrip ? "Est. Duration (each way)" : "Est. Duration" }</span>
                    <span className="font-bold text-lg font-wide">{ distanceData.duration_text }</span>
                  </div>
                </div>
                <div className="border-t border-gray-800 pt-3 mt-3">
                  { isRoundTrip ? (
                    <>
                      <div className="flex justify-between text-sm text-gray-400 mb-1">
                        <span>Outbound · { distanceData.total_miles } mi × ${ distanceData.price_per_mile.toFixed( 2 ) }/mi</span>
                        <span>${ distanceData.total_price.toFixed( 2 ) }</span>
                      </div>
                      <div className="flex justify-between text-sm text-gray-400 mb-1">
                        <span>Return · { distanceData.total_miles } mi × ${ distanceData.price_per_mile.toFixed( 2 ) }/mi</span>
                        <span>${ distanceData.total_price.toFixed( 2 ) }</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-sm text-gray-400 mb-1">
                      <span>{ distanceData.total_miles } miles × ${ distanceData.price_per_mile.toFixed( 2 ) }/mi</span>
                    </div>
                  ) }
                  { discountRow }
                  <div className="flex justify-between items-end">
                    <span className="text-xs text-gray-500">{ isRoundTrip ? "Estimated Round Trip Total" : "Estimated Total" }</span>
                    <span className="text-3xl font-bold text-gold font-wide">${ ( ( isRoundTrip ? roundTripFare : distanceData.total_price ) - discount ).toFixed( 2 ) }</span>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="text-center text-sm text-gray-500 py-2">
                Unable to calculate distance
              </div>
            ) }
          </AnimatePresence>
        ) }
      </div>
    </motion.div>
  );
}
