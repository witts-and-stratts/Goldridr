'use client';

import { useEffect, useRef, useState } from 'react';

import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import type { BookingPricingOverride } from '@/lib/booking-pricing';
import type { BookingServiceType } from '@/lib/form-schemas';

import type { DistanceData, HourlyData } from './types';

type AdminPricingPanelProps = {
  serviceType: BookingServiceType;
  distanceData: DistanceData | null;
  hourlyData?: HourlyData;
  roundTrip?: boolean;
  onChange: ( pricing: BookingPricingOverride ) => void;
};

type PricingField = 'total' | 'distance' | 'duration' | 'rate' | 'discount';
type DiscountUnit = 'percent' | 'amount';

const MAX_DURATION_MINUTES = 24 * 60;

export function AdminPricingPanel( {
  serviceType,
  distanceData,
  hourlyData,
  roundTrip = false,
  onChange,
}: AdminPricingPanelProps ) {
  const isHourly = serviceType === 'hourly';
  // The price covers both legs of a round trip, before any discount.
  const totalFactor = roundTrip && !isHourly ? 2 : 1;
  const autoDiscount = roundTrip && !isHourly ? String( distanceData?.round_trip_discount_percent ?? 0 ) : '0';

  const autoTotal = isHourly
    ? hourlyData
      ? hourlyData.totalPrice.toFixed( 2 )
      : ''
    : distanceData
      ? ( distanceData.total_price * totalFactor ).toFixed( 2 )
      : '';
  const autoDistance = distanceData ? String( distanceData.total_miles ) : '';
  const autoDuration = isHourly
    ? hourlyData
      ? String( hourlyData.hours * 60 )
      : ''
    : distanceData
      ? String( distanceData.duration_minutes )
      : '';
  const autoRate = isHourly
    ? hourlyData
      ? String( hourlyData.rate )
      : ''
    : distanceData
      ? String( distanceData.price_per_mile )
      : '';

  const [ values, setValues ] = useState( () => ( {
    total: autoTotal,
    distance: autoDistance,
    duration: autoDuration,
    rate: autoRate,
    discount: autoDiscount,
  } ) );
  const [ discountUnit, setDiscountUnit ] = useState<DiscountUnit>( 'percent' );
  const dirty = useRef<Record<PricingField, boolean>>( {
    total: false,
    distance: false,
    duration: false,
    rate: false,
    discount: false,
  } );

  useEffect( () => {
    setValues( ( prev ) => ( {
      total: dirty.current.total ? prev.total : autoTotal,
      distance: dirty.current.distance ? prev.distance : autoDistance,
      duration: dirty.current.duration ? prev.duration : autoDuration,
      rate: dirty.current.rate ? prev.rate : autoRate,
      discount: dirty.current.discount ? prev.discount : autoDiscount,
    } ) );
  }, [ autoTotal, autoDistance, autoDuration, autoRate, autoDiscount ] );

  const priceCents = Number.isFinite( Number( values.total ) ) && values.total.trim() ? Math.max( 0, Math.round( Number( values.total ) * 100 ) ) : 0;
  const discountInput = Number( values.discount );
  const discountValid = values.discount.trim() === '' || ( Number.isFinite( discountInput ) && discountInput >= 0 && ( discountUnit === 'amount' || discountInput <= 100 ) );
  const discountCents = !discountValid || !values.discount.trim()
    ? 0
    : Math.min( priceCents, discountUnit === 'percent' ? Math.round( priceCents * discountInput / 100 ) : Math.round( discountInput * 100 ) );
  const payCents = priceCents - discountCents;
  const formatMoney = ( cents: number ) => new Intl.NumberFormat( 'en-US', { style: 'currency', currency: 'USD' } ).format( cents / 100 );

  useEffect( () => {
    const pricing: BookingPricingOverride = {};
    const total = Number( values.total );
    const distance = Number( values.distance );
    const duration = Number( values.duration );
    const rate = Number( values.rate );

    if ( values.total.trim() && Number.isFinite( total ) && total >= 0 ) {
      pricing.totalCents = Math.round( total * 100 );
    }
    if ( !isHourly && values.distance.trim() && Number.isFinite( distance ) && distance >= 0 ) {
      pricing.totalMiles = distance;
    }
    if ( values.duration.trim() && Number.isFinite( duration ) && duration > 0 ) {
      pricing.durationMinutes = Math.min( MAX_DURATION_MINUTES, Math.round( duration ) );
    }
    if ( !isHourly && values.rate.trim() && Number.isFinite( rate ) && rate >= 0 ) {
      pricing.pricePerMile = rate;
    }
    if ( pricing.totalCents !== undefined && discountValid ) {
      pricing.discountCents = discountCents;
      if ( discountUnit === 'percent' && discountCents > 0 ) pricing.discountPercent = Number( discountInput.toFixed( 2 ) );
    }

    onChange( pricing );
  }, [ values, isHourly, onChange, discountCents, discountUnit, discountValid, discountInput ] );

  const setField = ( key: PricingField, value: string ) => {
    dirty.current[ key ] = true;
    setValues( ( prev ) => {
      const next = { ...prev, [ key ]: value };

      if ( key === 'total' ) {
        // A new price keeps distance and duration, so the rate follows the price.
        const total = Number( value );
        const basis = isHourly ? Number( next.duration ) / 60 : Number( next.distance );
        if ( value.trim() && Number.isFinite( total ) && total >= 0 && Number.isFinite( basis ) && basis > 0 ) {
          next.rate = String( Number( ( total / ( basis * totalFactor ) ).toFixed( 2 ) ) );
          dirty.current.rate = true;
        }
      }

      if ( key === 'rate' || key === 'distance' || key === 'duration' ) {
        const rate = Number( key === 'rate' ? value : next.rate );
        const basis = isHourly ? Number( next.duration ) / 60 : Number( next.distance );
        if ( Number.isFinite( rate ) && Number.isFinite( basis ) && rate > 0 && basis > 0 ) {
          next.total = ( rate * basis * totalFactor ).toFixed( 2 );
          dirty.current.total = true;
        }
      }

      return next;
    } );
  };

  return (
    <div className='booking-flow__pricing m-4 rounded-md border border-white/10 bg-black/40 p-4 text-white'>
      <p className='mb-3 text-[10px] uppercase tracking-[0.25em] text-white/50'>
        Manual pricing override
      </p>
      <div className='grid grid-cols-2 gap-3'>
        { !isHourly && (
          <Field>
            <FieldLabel htmlFor='admin-pricing-distance'>Distance (miles)</FieldLabel>
            <Input
              id='admin-pricing-distance'
              type='number'
              min={0}
              step='0.1'
              value={values.distance}
              onChange={( event ) => setField( 'distance', event.target.value )}
            />
          </Field>
        ) }
        <Field>
          <FieldLabel htmlFor='admin-pricing-duration'>Duration (minutes)</FieldLabel>
          <Input
            id='admin-pricing-duration'
            type='number'
            min={1}
            max={MAX_DURATION_MINUTES}
            step='1'
            value={values.duration}
            onChange={( event ) => setField( 'duration', event.target.value )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor='admin-pricing-rate'>
            { isHourly ? 'Hourly rate ($)' : 'Price per mile ($)' }
          </FieldLabel>
          <Input
            id='admin-pricing-rate'
            type='number'
            min={0}
            step='0.01'
            value={values.rate}
            onChange={( event ) => setField( 'rate', event.target.value )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor='admin-pricing-total'>
            {roundTrip && !isHourly ? 'Price, both legs ($)' : 'Price ($)'}
          </FieldLabel>
          <Input
            id='admin-pricing-total'
            type='number'
            min={0}
            step='0.01'
            value={values.total}
            onChange={( event ) => setField( 'total', event.target.value )}
          />
        </Field>
        <Field className='col-span-2'>
          <FieldLabel htmlFor='admin-pricing-discount'>
            Discount
          </FieldLabel>
          <InputGroup>
            <InputGroupInput
              id='admin-pricing-discount'
              type='number'
              min={0}
              max={discountUnit === 'percent' ? 100 : undefined}
              step={discountUnit === 'percent' ? '0.5' : '0.01'}
              value={values.discount}
              aria-invalid={!discountValid}
              onChange={( event ) => setField( 'discount', event.target.value )}
            />
            <InputGroupAddon align='inline-end' className='gap-0.5 pr-1.5' role='group' aria-label='Discount unit'>
              {( [ [ 'percent', '%' ], [ 'amount', '$' ] ] as const ).map( ( [ unit, label ] ) => (
                <InputGroupButton
                  key={unit}
                  size='icon-xs'
                  variant={discountUnit === unit ? 'secondary' : 'ghost'}
                  aria-pressed={discountUnit === unit}
                  aria-label={unit === 'percent' ? 'Percentage' : 'Amount in dollars'}
                  onClick={() => {
                    if ( unit === discountUnit ) return;
                    dirty.current.discount = true;
                    setValues( ( prev ) => ( { ...prev, discount: unit === 'amount' ? ( discountCents / 100 ).toFixed( 2 ) : priceCents ? String( Number( ( discountCents / priceCents * 100 ).toFixed( 2 ) ) ) : '0' } ) );
                    setDiscountUnit( unit );
                  }}
                  className='w-7'
                >
                  {label}
                </InputGroupButton>
              ) )}
            </InputGroupAddon>
          </InputGroup>
        </Field>
      </div>
      <div className='mt-4 space-y-1.5 border-t border-white/10 pt-3 text-sm'>
        {discountCents > 0 ? (
          <>
            <div className='flex justify-between text-white/60'><span>Price</span><span className='tabular-nums'>{formatMoney( priceCents )}</span></div>
            <div className='flex justify-between text-white/60'><span>Discount</span><span className='tabular-nums'>−{formatMoney( discountCents )}</span></div>
          </>
        ) : null}
        <div className='flex justify-between font-medium'><span>Customer pays</span><span className='tabular-nums'>{formatMoney( payCents )}</span></div>
      </div>
    </div>
  );
}
