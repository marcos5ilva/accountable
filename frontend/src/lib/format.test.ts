import { compactMoney, dueText, longDate, money, parseDollars, percent, plural, rate, relativeTime, shortDate, centsToInput } from "./format";

describe("money", () => {
  test("dollars with separators", () => {
    expect(money(4_820_000)).toBe("$48,200");
    expect(money(0)).toBe("$0");
    expect(money(123_456_789_00)).toBe("$123,456,789");
  });
  test("rounds cents to the dollar, half up", () => {
    expect(money(4_820_049)).toBe("$48,200");
    expect(money(4_820_050)).toBe("$48,201");
    expect(money(149)).toBe("$1");
    expect(money(150)).toBe("$2");
  });
  test("negative", () => expect(money(-1_240_000)).toBe("-$12,400"));
});

test("compact money", () => {
  expect(compactMoney(120_000_000)).toBe("$1.2M");
  expect(compactMoney(118_000_000)).toBe("$1.18M");
  expect(compactMoney(4_820_000)).toBe("$48.2K");
  expect(compactMoney(82_320_000)).toBe("$823.2K");
  expect(compactMoney(14_200_000)).toBe("$142K");
  expect(compactMoney(82_000)).toBe("$820");
  expect(compactMoney(0)).toBe("$0");
});

test("parse dollars typed in a form", () => {
  expect(parseDollars("48,200")).toBe(4_820_000);
  expect(parseDollars("$48200.5")).toBe(4_820_050);
  expect(parseDollars("0")).toBe(0);
  expect(parseDollars("")).toBeNull();
  expect(parseDollars("abc")).toBeNull();
  expect(parseDollars("1.234")).toBeNull();
  expect(centsToInput(4_820_000)).toBe("48200");
  expect(centsToInput(4_820_050)).toBe("48200.50");
});

test("percentages", () => {
  expect(percent(25)).toBe("25%");
  expect(rate(0.7142)).toBe("71%");
  expect(rate(null)).toBe("–");
});

test("dates", () => {
  const now = new Date(2026, 11, 6, 15, 0);
  expect(longDate("2026-12-06")).toBe("Dec 6, 2026");
  expect(shortDate("2026-12-03", now)).toBe("Dec 3");
  expect(shortDate("2027-01-15", now)).toBe("Jan 15, 2027");
});

test("relative time", () => {
  const now = new Date(2026, 11, 6, 15, 0);
  expect(relativeTime("2026-12-06T14:59:40", now)).toBe("Just now");
  expect(relativeTime("2026-12-06T14:30:00", now)).toBe("30 minutes ago");
  expect(relativeTime("2026-12-06T13:00:00", now)).toBe("2 hours ago");
  expect(relativeTime("2026-12-05T18:00:00", now)).toBe("Yesterday");
  expect(relativeTime("2026-12-03T09:00:00", now)).toBe("3 days ago");
  expect(relativeTime("2026-09-03T09:00:00", now)).toBe("Sep 3");
  expect(relativeTime("2026-12-09T09:00:00", now)).toBe("In 3 days");
});

test("due text", () => {
  expect(dueText("2026-12-02", "2026-12-06")).toBe("4 days overdue");
  expect(dueText("2026-12-05", "2026-12-06")).toBe("1 day overdue");
  expect(dueText("2026-12-06", "2026-12-06")).toBe("Today");
  expect(dueText("2026-12-07", "2026-12-06")).toBe("Tomorrow");
  expect(dueText("2026-12-08", "2026-12-06")).toBe("Tue");
  expect(dueText("2026-12-16", "2026-12-06")).toBe("In 10 days");
});

test("plural", () => {
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(3, "activity", "activities")).toBe("3 activities");
});
