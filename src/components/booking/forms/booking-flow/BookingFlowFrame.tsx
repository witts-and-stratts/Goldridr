import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

import { BOOKING_STEP_TITLES, DIALOG_STEP_TITLES } from './constants';
import type { BookingStep } from './types';
import './booking-flow.css';

type BookingFlowFrameProps = {
  step: BookingStep;
  onBack: () => void;
  onClose?: () => void;
  children: ReactNode;
  footer: ReactNode;
  routePreview: ReactNode;
  /** 'dialog' drops the route map and public styling so it sits inside an admin dialog. */
  variant?: 'page' | 'dialog';
};

export function BookingFlowFrame({
  step,
  onBack,
  onClose,
  children,
  footer,
  routePreview,
  variant = 'page',
}: BookingFlowFrameProps) {
  if (variant === 'dialog') {
    return (
      <div className='vega-form dark booking-flow--dialog flex min-h-0 flex-1 flex-col'>
        <div className='grid min-h-0 flex-1 border-t border-border lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]'>
          <div className='flex min-h-0 flex-col'>
            <div className='px-7 pt-5' aria-live='polite'>
              <p className='text-sm text-muted-foreground'>
                Step {step} of 3 · <span className='text-foreground'>{DIALOG_STEP_TITLES[step]}</span>
              </p>
              <div className='mt-3 grid grid-cols-3 gap-2' aria-hidden>
                {([1, 2, 3] as const).map((index) => (
                  <span
                    key={index}
                    className={cn('h-0.5 rounded-full bg-foreground/10 transition-colors', index <= step && 'bg-brand')}
                  />
                ))}
              </div>
            </div>
            <ScrollArea className='min-h-0 flex-1'><div className='px-7 py-6'>{children}</div></ScrollArea>
          </div>
          {routePreview && <div className='hidden min-h-0 py-6 pr-7 lg:flex lg:flex-col [&>*]:flex-1'>{routePreview}</div>}
        </div>
        <div className='flex items-center justify-end gap-2 border-t border-border px-7 py-5'>
          <Button type='button' variant='outline' onClick={step > 1 ? onBack : onClose}>
            {step > 1 ? 'Back' : 'Cancel'}
          </Button>
          {footer}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className='vega-form booking-flow dark'
    >
      <div className='booking-flow__main'>
        <header className='booking-flow__header'>
          <div className='booking-flow__heading-row'>
            {step > 1 && (
              <Button
                type='button'
                size='icon-sm'
                onClick={onBack}
                aria-label='Return to the previous booking step'
                className='booking-flow__back'
              >
                <ChevronLeft strokeWidth={1} />
              </Button>
            )}

            <h2 className='booking-flow__title'>
              {BOOKING_STEP_TITLES[step]}
            </h2>
          </div>

          <div className='booking-flow__progress' aria-hidden>
            {([1, 2, 3] as const).map((index) => (
              <span
                key={index}
                className={cn(
                  'booking-flow__progress-segment',
                  index <= step && 'booking-flow__progress-segment--active',
                )}
              />
            ))}
          </div>
        </header>

        <div className={ cn( 'booking-flow__scroll-area', {'border': step == 3})}>{children}</div>
        <div className='booking-flow__footer'>{footer}</div>
      </div>

      {routePreview}
    </motion.div>
  );
}
