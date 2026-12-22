import z from "zod/v4";

export const BookingPricingSchema = z.object( {
  totalCents: z.number().int().nonnegative().optional(),
  totalMiles: z.number().nonnegative().optional(),
  durationMinutes: z.number().int().positive().max( 24 * 60 ).optional(),
  pricePerMile: z.number().nonnegative().optional(),
  /** Admin discount taken off the price, in cents; replaces the automatic round trip discount. */
  discountCents: z.number().int().nonnegative().optional(),
  /** Set when the admin discount was entered as a percentage, for labelling. */
  discountPercent: z.number().min( 0 ).max( 100 ).optional(),
} ).refine( pricing => pricing.discountCents === undefined || pricing.totalCents === undefined || pricing.discountCents <= pricing.totalCents, {
  message: "The discount cannot be larger than the price",
  path: [ "discountCents" ],
} );

export type BookingPricingOverride = z.infer<typeof BookingPricingSchema>;
