import { HOUR_HEIGHT_PX, TOTAL_HOURS } from "../utils";

export function HourLabels() {
  return (
    <>
      {Array.from({ length: TOTAL_HOURS }, (_, h) => {
        const ampm = h >= 12 ? "PM" : "AM";
        const disp = h > 12 ? h - 12 : h === 0 ? 12 : h;
        return (
          <div
            key={h}
            className="flex items-start justify-end pr-3 text-xs tabular-nums text-muted-foreground select-none"
            style={{ height: HOUR_HEIGHT_PX }}
          >
            <span className="-translate-y-1/2">{`${disp} ${ampm}`}</span>
          </div>
        );
      })}
    </>
  );
}
