import { timeToMinutes, zonedNow } from "@/lib/datetime";

/** Status an admin can set by hand. null means "compute from date and time". */
export const MANUAL_STATUSES = ["done", "cancelled", "postponed"] as const;
export type ManualStatus = (typeof MANUAL_STATUSES)[number];

export type TestStatus = "upcoming" | "today" | "done" | "cancelled" | "postponed";

export interface StatusInput {
  /** "YYYY-MM-DD" in the academy timezone. */
  testDate: string;
  /** "HH:MM" or "HH:MM:SS", or null when no time is set. */
  startTime: string | null;
  durationMinutes: number | null;
  manualStatus: ManualStatus | null;
}

/**
 * Compute a test's status in the academy timezone (Asia/Karachi).
 *
 * 1. A manual status set by an admin always wins.
 * 2. Future date -> upcoming; past date -> done.
 * 3. Today: "today" until the test ends (start + duration), then "done".
 *    Without a start time, the test stays "today" for the whole day.
 */
export function computeTestStatus(test: StatusInput, now: Date = new Date()): TestStatus {
  if (test.manualStatus) return test.manualStatus;

  const current = zonedNow(now);
  if (test.testDate > current.date) return "upcoming";
  if (test.testDate < current.date) return "done";

  const start = timeToMinutes(test.startTime);
  if (start === null) return "today";
  const end = start + Math.max(test.durationMinutes ?? 0, 0);
  return current.minutes >= end ? "done" : "today";
}

export const STATUS_LABELS: Record<TestStatus, string> = {
  upcoming: "Upcoming",
  today: "Today",
  done: "Done",
  cancelled: "Cancelled",
  postponed: "Postponed",
};

/** Which student tab a status belongs to. Cancelled tests are listed with completed ones. */
export type StudentTab = "today" | "upcoming" | "completed";

export function tabForStatus(status: TestStatus, testDate: string, now: Date = new Date()): StudentTab {
  switch (status) {
    case "today":
      return "today";
    case "upcoming":
      return "upcoming";
    case "postponed":
      // A postponed test is still to come until its (old) date has passed.
      return testDate >= zonedNow(now).date ? "upcoming" : "completed";
    case "done":
    case "cancelled":
      return "completed";
  }
}

/** A test counts toward phase progress once it is done or cancelled. */
export function isFinished(status: TestStatus): boolean {
  return status === "done" || status === "cancelled";
}

export interface PhaseProgress {
  done: number;
  total: number;
  percent: number;
}

export function phaseProgress(statuses: TestStatus[]): PhaseProgress {
  const total = statuses.length;
  const done = statuses.filter(isFinished).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}
