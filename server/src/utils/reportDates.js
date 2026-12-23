const defaultTimezone = process.env.SHOP_TIMEZONE || "Asia/Kolkata";

export function timezoneForShop(shop) {
  const timezone = shop?.businessTimezone || defaultTimezone;
  try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }); return timezone; }
  catch { return defaultTimezone; }
}

function zonedParts(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  return Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)]));
}

export function startOfZonedDate(year, month, day, timezone) {
  const target = Date.UTC(year, month - 1, day);
  let result = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = zonedParts(new Date(result), timezone);
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    result = target - (represented - result);
  }
  return new Date(result);
}

export function localDateParts(date, timezone) { const { year, month, day } = zonedParts(date, timezone); return { year, month, day }; }

function parseDateOnly(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Object.assign(new Error(`${label} must use YYYY-MM-DD format.`), { statusCode: 400 });
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw Object.assign(new Error(`${label} is not a valid calendar date.`), { statusCode: 400 });
  return { year, month, day };
}

function nextDay({ year, month, day }) { const next = new Date(Date.UTC(year, month - 1, day + 1)); return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() }; }
function dateText({ year, month, day }) { return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`; }

export function periodRange(period, startDate, endDate, timezone, now = new Date()) {
  const today = localDateParts(now, timezone);
  let first; let last; let inclusiveEnd;
  if (period === "daily") { first = today; inclusiveEnd = today; last = nextDay(today); }
  else if (period === "weekly") {
    const utc = new Date(Date.UTC(today.year, today.month - 1, today.day));
    utc.setUTCDate(utc.getUTCDate() - ((utc.getUTCDay() + 6) % 7));
    first = { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
    const next = new Date(Date.UTC(first.year, first.month - 1, first.day + 7));
    last = { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
    inclusiveEnd = new Date(Date.UTC(last.year, last.month - 1, last.day - 1));
    inclusiveEnd = { year: inclusiveEnd.getUTCFullYear(), month: inclusiveEnd.getUTCMonth() + 1, day: inclusiveEnd.getUTCDate() };
  } else if (period === "monthly") {
    first = { year: today.year, month: today.month, day: 1 };
    const next = new Date(Date.UTC(today.year, today.month, 1));
    last = { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: 1 };
    inclusiveEnd = new Date(Date.UTC(last.year, last.month - 1, 0));
    inclusiveEnd = { year: inclusiveEnd.getUTCFullYear(), month: inclusiveEnd.getUTCMonth() + 1, day: inclusiveEnd.getUTCDate() };
  } else if (period === "custom") {
    if (!startDate || !endDate) throw Object.assign(new Error("Custom reports require startDate and endDate."), { statusCode: 400 });
    first = parseDateOnly(startDate, "startDate");
    inclusiveEnd = parseDateOnly(endDate, "endDate");
    if (dateText(inclusiveEnd) < dateText(first)) throw Object.assign(new Error("endDate must be on or after startDate."), { statusCode: 400 });
    last = nextDay(inclusiveEnd);
  } else throw Object.assign(new Error("period must be daily, weekly, monthly, or custom."), { statusCode: 400 });
  return { start: startOfZonedDate(first.year, first.month, first.day, timezone), end: startOfZonedDate(last.year, last.month, last.day, timezone), startDate: dateText(first), endDate: dateText(inclusiveEnd) };
}
