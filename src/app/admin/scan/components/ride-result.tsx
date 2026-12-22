"use client";
import {
  RotateCcw, } from "lucide-react";
import { Button } from "@/components/admin-ui/button";
import { Card, } from "@/components/admin-ui/card";
import type React from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import type { DriverRide } from "../types";
import { StatusBadge } from "./status-badge";

export function RideResult({ ride, onReset }: { ride: DriverRide; onReset: () => void }) {
  const dateLabel = (() => {
    try { return format(parseISO(ride.date), "EEEE, MMMM d, yyyy"); }
    catch { return ride.date; }
  })();

  const details: [ string, React.ReactNode ][] = [
    [ "Pick-up time", <>{dateLabel}<span className="ml-2 text-muted-foreground">{ride.time}</span></> ],
    [ "From", ride.pickup ],
    [ "To", ride.destination ],
    [ "Service", <span key="service" className="capitalize">{ride.tripType.replace( /_/g, " " )}{ride.leg ? `, ${ ride.leg } leg` : ""}</span> ],
    [ "Passengers", ride.passengers ],
    [ "Phone", ride.customerPhone ],
    [ "Flight", ride.flightNumber ],
    [ "Terminal", ride.terminal ],
    [ "Estimated price", ride.estimatedPrice ],
    [ "Notes", ride.notes ],
  ];

  return (
    <div className="space-y-8">
      <Card className="p-(--surface-pad)">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl">{ride.customerName}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Booking {ride.reference}</p>
          </div>
          <StatusBadge status={ride.status} />
        </div>
        <dl className="mt-8 space-y-4 text-sm">
          {details.filter( ( [ , value ] ) => value ).map( ( [ label, value ] ) => (
            <div key={label} className="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ) )}
        </dl>
      </Card>

      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="outline" onClick={onReset}>
          <RotateCcw />
          Scan another
        </Button>
        <Button asChild>
          <Link href={`/admin/bookings?ref=${ride.reference}`}>Open booking</Link>
        </Button>
      </div>
    </div>
  );
}
