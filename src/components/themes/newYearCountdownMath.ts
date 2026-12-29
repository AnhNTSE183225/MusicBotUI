export const NEW_YEAR_TARGET_YEAR = 2027;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isComplete: boolean;
}

export function getNewYearTargetTimestamp(): number {
  return new Date(NEW_YEAR_TARGET_YEAR, 0, 1, 0, 0, 0, 0).getTime();
}

export function computeCountdownParts(nowMs: number, targetMs: number): CountdownParts {
  const remainingSec = Math.max(0, Math.floor((targetMs - nowMs) / MS_PER_SECOND));
  if (remainingSec === 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isComplete: true };
  }

  const days = Math.floor(remainingSec / SECONDS_PER_DAY);
  const hours = Math.floor((remainingSec % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
  const minutes = Math.floor((remainingSec % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = remainingSec % SECONDS_PER_MINUTE;

  return { days, hours, minutes, seconds, isComplete: false };
}
