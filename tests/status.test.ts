import { describe, expect, it } from "vitest";
import { computeTestStatus, phaseProgress, tabForStatus, type StatusInput } from "@/lib/status";
import { dateParts, formatDuration, formatTime, formatTimeRange, greetingFor, timeToMinutes, zonedNow } from "@/lib/datetime";

// Asia/Karachi is UTC+5 with no daylight saving.
const karachi = (iso: string) => new Date(`${iso}+05:00`);

const base: StatusInput = {
  testDate: "2026-12-12",
  startTime: "08:00",
  durationMinutes: 60,
  manualStatus: null,
};

describe("zonedNow", () => {
  it("uses the Karachi date, not UTC", () => {
    // 20:30 UTC on 11 Dec is 01:30 on 12 Dec in Karachi.
    expect(zonedNow(new Date("2026-12-11T20:30:00Z"))).toEqual({ date: "2026-12-12", minutes: 90 });
  });
});

describe("computeTestStatus", () => {
  it("is upcoming for a future date", () => {
    expect(computeTestStatus(base, karachi("2026-12-11T23:59:00"))).toBe("upcoming");
  });

  it("is done for a past date", () => {
    expect(computeTestStatus(base, karachi("2026-12-13T00:00:00"))).toBe("done");
  });

  it("is today until 2 hours after the start time", () => {
    expect(computeTestStatus(base, karachi("2026-12-12T07:00:00"))).toBe("today");
    // Still today after the 60-minute duration: only the 2-hour rule counts.
    expect(computeTestStatus(base, karachi("2026-12-12T09:30:00"))).toBe("today");
    expect(computeTestStatus(base, karachi("2026-12-12T09:59:00"))).toBe("today");
  });

  it("is done 2 hours after the start time, whatever the duration", () => {
    expect(computeTestStatus(base, karachi("2026-12-12T10:00:00"))).toBe("done");
    expect(computeTestStatus({ ...base, durationMinutes: 180 }, karachi("2026-12-12T10:00:00"))).toBe("done");
  });

  it("uses a 4 PM test's own time", () => {
    const fourPm = { ...base, startTime: "16:00:00" };
    expect(computeTestStatus(fourPm, karachi("2026-12-12T17:59:00"))).toBe("today");
    expect(computeTestStatus(fourPm, karachi("2026-12-12T18:00:00"))).toBe("done");
  });

  it("stays today all day when no start time is set", () => {
    expect(
      computeTestStatus({ ...base, startTime: null }, karachi("2026-12-12T23:00:00")),
    ).toBe("today");
  });

  it("handles a start time with seconds from Postgres", () => {
    expect(
      computeTestStatus({ ...base, startTime: "08:00:00" }, karachi("2026-12-12T08:30:00")),
    ).toBe("today");
  });

  it("lets a manual status override the computed one", () => {
    const future = karachi("2026-12-01T10:00:00");
    expect(computeTestStatus({ ...base, manualStatus: "done" }, future)).toBe("done");
    expect(computeTestStatus({ ...base, manualStatus: "cancelled" }, future)).toBe("cancelled");
    expect(computeTestStatus({ ...base, manualStatus: "postponed" }, future)).toBe("postponed");
  });

  it("decides the day boundary in Karachi time", () => {
    // 19:30 UTC on 11 Dec is already 00:30 on 12 Dec in Karachi.
    expect(computeTestStatus(base, new Date("2026-12-11T19:30:00Z"))).toBe("today");
    // 18:59 UTC on 11 Dec is still 23:59 on 11 Dec in Karachi.
    expect(computeTestStatus(base, new Date("2026-12-11T18:59:00Z"))).toBe("upcoming");
  });
});

describe("tabForStatus", () => {
  const now = karachi("2026-12-12T10:00:00");
  it("maps statuses to student tabs", () => {
    expect(tabForStatus("today", "2026-12-12", now)).toBe("today");
    expect(tabForStatus("upcoming", "2026-12-20", now)).toBe("upcoming");
    expect(tabForStatus("done", "2026-12-01", now)).toBe("completed");
    expect(tabForStatus("cancelled", "2026-12-20", now)).toBe("completed");
  });
  it("keeps a postponed test in upcoming until its date passes", () => {
    expect(tabForStatus("postponed", "2026-12-20", now)).toBe("upcoming");
    expect(tabForStatus("postponed", "2026-12-01", now)).toBe("completed");
  });
});

describe("phaseProgress", () => {
  it("counts done and cancelled tests as finished", () => {
    expect(phaseProgress(["done", "cancelled", "today", "upcoming"])).toEqual({
      done: 2,
      total: 4,
      percent: 50,
    });
  });
  it("handles an empty phase", () => {
    expect(phaseProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});

describe("time formatting", () => {
  it("parses and formats times", () => {
    expect(timeToMinutes("08:30")).toBe(510);
    expect(timeToMinutes("25:00")).toBeNull();
    expect(formatTime("00:05:00")).toBe("12:05 AM");
    expect(formatTime("13:00")).toBe("1:00 PM");
    expect(formatTimeRange("08:00", 90)).toBe("8:00 AM - 9:30 AM");
    expect(formatDuration(90)).toBe("1 hr 30 min");
    expect(formatDuration(45)).toBe("45 min");
  });
});

describe("dateParts and greetingFor", () => {
  it("splits a date for the calendar tile without shifting the day", () => {
    expect(dateParts("2026-12-12")).toEqual({ weekday: "Sat", day: "12", month: "Dec" });
  });
  it("greets by time of day", () => {
    expect(greetingFor(9 * 60)).toBe("Good morning");
    expect(greetingFor(14 * 60)).toBe("Good afternoon");
    expect(greetingFor(19 * 60)).toBe("Good evening");
  });
});
