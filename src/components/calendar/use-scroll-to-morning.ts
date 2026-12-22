import { useEffect, useRef } from "react";
import { HOUR_HEIGHT_PX, timeToMinutes } from "./utils";

const DAY_START_HOUR = 7;

/** Opens a timeline at the start of the working day, or earlier if a ride is. */
export function useScrollToMorning( eventTimes: string[] ) {
  const ref = useRef<HTMLDivElement>( null );

  useEffect( () => {
    const viewport = ref.current?.closest( "[data-slot=scroll-area-viewport]" );
    if ( !viewport ) return;
    const firstHour = Math.min( DAY_START_HOUR, ...eventTimes.map( time => Math.floor( timeToMinutes( time ) / 60 ) ) );
    viewport.scrollTop = firstHour * HOUR_HEIGHT_PX;
    // Only on open: later data or date changes must not move the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [] );

  return ref;
}
