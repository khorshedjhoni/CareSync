import { validationError } from "../users/user.validation.js";

// Asia/Dhaka is UTC+06:00 year-round (no daylight saving).
const DHAKA_UTC_OFFSET = "+06:00";
const DHAKA_UTC_OFFSET_MS = 6 * 60 * 60 * 1000;

export type ResolvedSlotSchedule = {
  date: string;
  startTime: string;
  endTime: string;
  startAt: Date;
  endAt: Date;
};

function getDhakaDateString(date: Date): string {
  return new Date(date.getTime() + DHAKA_UTC_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

export function resolveSlotSchedule(
  date: string,
  startTime: string,
  endTime: string,
  now: Date = new Date(),
): ResolvedSlotSchedule {
  const startAt = new Date(`${date}T${startTime}:00${DHAKA_UTC_OFFSET}`);
  const endAt = new Date(`${date}T${endTime}:00${DHAKA_UTC_OFFSET}`);

  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw validationError("Choose a valid date and time.", "date");
  }

  if (endAt.getTime() <= startAt.getTime()) {
    throw validationError(
      "End time must be after the start time.",
      "endTime",
    );
  }

  const todayDhaka = getDhakaDateString(now);
  if (date < todayDhaka) {
    throw validationError("Choose today or a future date.", "date");
  }

  if (startAt.getTime() <= now.getTime()) {
    throw validationError("Choose a start time in the future.", "startTime");
  }

  return { date, startTime, endTime, startAt, endAt };
}
