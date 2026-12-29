import { memo, useEffect, useState } from "react";
import {
  computeCountdownParts,
  getNewYearTargetTimestamp,
  NEW_YEAR_TARGET_YEAR,
  type CountdownParts,
} from "@/components/themes/newYearCountdownMath";

const COUNTDOWN_TICK_MS = 1000;

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function CountdownTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="newyear-countdown-tile">
      <span className="newyear-countdown-value">{value}</span>
      <span className="newyear-countdown-label">{label}</span>
    </div>
  );
}

function useCountdownParts(targetMs: number): CountdownParts {
  const [parts, setParts] = useState<CountdownParts>(() =>
    computeCountdownParts(Date.now(), targetMs),
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }

    const sync = () => {
      setParts(computeCountdownParts(Date.now(), targetMs));
    };

    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer || document.hidden) {
        return;
      }
      sync();
      timer = setInterval(sync, COUNTDOWN_TICK_MS);
    };
    const stop = () => {
      if (!timer) {
        return;
      }
      clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [targetMs]);

  return parts;
}

export const NewYearCountdown = memo(function NewYearCountdown({
  variant = "room",
}: {
  variant?: "room" | "signin";
}) {
  const parts = useCountdownParts(getNewYearTargetTimestamp());
  const ariaLabel = parts.isComplete
    ? `Happy New Year ${NEW_YEAR_TARGET_YEAR}`
    : `Countdown to ${NEW_YEAR_TARGET_YEAR}`;

  return (
    <div
      className={`newyear-countdown${variant === "signin" ? " is-signin" : ""}`}
      role="timer"
      aria-live="off"
      aria-label={ariaLabel}
      suppressHydrationWarning
    >
      <span className="newyear-countdown-title">
        {parts.isComplete
          ? `Happy New Year ${NEW_YEAR_TARGET_YEAR}!`
          : `Countdown to ${NEW_YEAR_TARGET_YEAR}`}
      </span>
      {parts.isComplete ? (
        <div className="newyear-countdown-celebrate">Cheers to {NEW_YEAR_TARGET_YEAR}!</div>
      ) : (
        <div className="newyear-countdown-grid">
          {parts.days > 0 && (
            <>
              <CountdownTile value={padTwo(parts.days)} label="DAYS" />
              <span className="newyear-countdown-sep" aria-hidden="true">
                :
              </span>
            </>
          )}
          <CountdownTile value={padTwo(parts.hours)} label="HRS" />
          <span className="newyear-countdown-sep" aria-hidden="true">
            :
          </span>
          <CountdownTile value={padTwo(parts.minutes)} label="MIN" />
          <span className="newyear-countdown-sep" aria-hidden="true">
            :
          </span>
          <CountdownTile value={padTwo(parts.seconds)} label="SEC" />
        </div>
      )}
    </div>
  );
});
