"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BookingServiceType } from "@/lib/form-schemas";
import { UnifiedBookingForm } from "./forms/UnifiedBookingForm";

interface AdminBookingOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
  confirmLabel?: string;
}

export function AdminBookingOverlay( {
  isOpen,
  onClose,
  onSuccess,
  title = "New booking",
  description = "Create a booking on behalf of a passenger. They get the usual confirmation email with a payment link.",
  confirmLabel = "Create booking",
}: AdminBookingOverlayProps ) {
  const [ service, setService ] = useState<BookingServiceType>( "airport" );
  const [ session, setSession ] = useState( 0 );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={( open ) => {
        if ( !open ) {
          onClose();
          setTimeout( () => {
            setService( "airport" );
            setSession( ( current ) => current + 1 );
          }, 300 );
        }
      }}
    >
      <DialogContent className="flex h-[88vh] w-[calc(100%-2rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl lg:max-w-6xl">
        <DialogHeader className="px-7 pt-7 pb-5 pr-12">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <UnifiedBookingForm
          key={session}
          service={service}
          onServiceChange={setService}
          onClose={onClose}
          onSuccess={onSuccess}
          endpoint="/api/admin/bookings"
          showPricingOverrides
          variant="dialog"
          confirmLabel={confirmLabel}
        />
      </DialogContent>
    </Dialog>
  );
}
