export const REPORT_TIME_ZONE = "America/Sao_Paulo";
export type PeriodPreset = "thisWeek" | "lastWeek" | "thisMonth" | "custom";
export interface DateRange {
  start: string;
  end: string;
}
export interface ReportRanges {
  current: DateRange;
  previous: DateRange;
}

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: REPORT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function isCalendarDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}

export function reportDate(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return isCalendarDate(value) ? value : undefined;
  // A timestamp must include its zone; never depend on the computer's time zone.
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) return undefined;
  if (!isCalendarDate(value.slice(0, 10))) return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return undefined;
  const parts = formatter.formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function reportToday() {
  return reportDate(new Date().toISOString())!;
}
export function shiftDate(value: string, days: number) {
  if (!isCalendarDate(value)) throw new Error("Data inválida.");
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function rangeDays(range: DateRange) {
  assertRange(range);
  return Math.round((Date.parse(`${range.end}T00:00:00Z`) - Date.parse(`${range.start}T00:00:00Z`)) / 86400000) + 1;
}
export function assertRange(range: DateRange) {
  if (!isCalendarDate(range.start) || !isCalendarDate(range.end))
    throw new Error("Preencha datas válidas de início e fim.");
  if (range.start > range.end) throw new Error("A data final precisa ser igual ou posterior à inicial.");
}
export function inRange(date: string | undefined, range: DateRange) {
  return Boolean(date && date >= range.start && date <= range.end);
}
export function weekStart(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return shiftDate(date, -((day + 6) % 7));
}

export function resolveReportRanges(preset: PeriodPreset, today = reportToday(), custom?: DateRange): ReportRanges {
  if (!isCalendarDate(today)) throw new Error("Data atual inválida.");
  if (preset === "custom") {
    if (!custom) throw new Error("Escolha o início e o fim do período.");
    const days = rangeDays(custom);
    return { current: custom, previous: { start: shiftDate(custom.start, -days), end: shiftDate(custom.start, -1) } };
  }
  if (preset === "thisMonth") {
    const start = `${today.slice(0, 7)}-01`;
    const lastPrevious = shiftDate(start, -1);
    const previousEnd = `${lastPrevious.slice(0, 7)}-${String(Math.min(Number(today.slice(8)), Number(lastPrevious.slice(8)))).padStart(2, "0")}`;
    return { current: { start, end: today }, previous: { start: `${lastPrevious.slice(0, 7)}-01`, end: previousEnd } };
  }
  const monday = weekStart(today);
  const current =
    preset === "thisWeek"
      ? { start: monday, end: today }
      : { start: shiftDate(monday, -7), end: shiftDate(monday, -1) };
  return { current, previous: { start: shiftDate(current.start, -7), end: shiftDate(current.end, -7) } };
}

export function shortDate(value: string) {
  return value.split("-").reverse().join("/");
}
export function rangeLabel(range: DateRange) {
  return `${shortDate(range.start)} a ${shortDate(range.end)}`;
}
