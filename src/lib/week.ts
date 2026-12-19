import { toJalaali } from "jalaali-js";
import { getIranHoliday } from "./iran-holidays";
import {
  PEOPLE,
  WEEKEND_DAYS,
  WORK_DAYS,
  type Assignments,
  type DaysPerPerson,
  type Person,
  type WorkDay,
  emptyAssignments,
  isPerson,
} from "./people";

const WEEK_DAYS = [...WORK_DAYS, ...WEEKEND_DAYS] as const;
type WeekDay = (typeof WEEK_DAYS)[number];
export type WeekDates = Record<WeekDay, Date>;
export type WeekHolidays = Record<WeekDay, ReturnType<typeof getIranHoliday>>;

const PERSIAN_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

/** Days from Saturday: Sat=0 … Fri=6 */
function daysFromSaturday(jsDay: number): number {
  return (jsDay + 1) % 7;
}

function atNoon(date: Date): Date {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  return d;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const tehranDateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tehran",
  dateStyle: "short",
});

export function getTehranTodayKey(): string {
  return tehranDateFormatter.format(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return atNoon(new Date(y, m - 1, d));
}

/** Saturday (start of Persian week) for the week containing `date`. */
export function getWeekStart(date: Date): Date {
  const d = atNoon(date);
  d.setDate(d.getDate() - daysFromSaturday(d.getDay()));
  return d;
}

export function addWeeks(weekStart: Date, delta: number): Date {
  const d = atNoon(weekStart);
  d.setDate(d.getDate() + delta * 7);
  return getWeekStart(d);
}

export function getWeekDates(weekStart: Date): WeekDates {
  const start = getWeekStart(weekStart);
  const result = {} as WeekDates;
  WEEK_DAYS.forEach((day, i) => {
    const d = atNoon(start);
    d.setDate(d.getDate() + i);
    result[day] = d;
  });
  return result;
}

export function getWeekHolidays(dates: WeekDates): WeekHolidays {
  const holidays = {} as WeekHolidays;
  for (const day of WEEK_DAYS) {
    holidays[day] = getIranHoliday(toDateKey(dates[day]));
  }
  return holidays;
}

export function getAvailableWorkDays(holidays: WeekHolidays): WorkDay[] | null {
  if (WORK_DAYS.some((day) => holidays[day] === undefined)) return null;
  return WORK_DAYS.filter((day) => holidays[day] === null);
}

export function getAssignmentDayError(weekStart: string, days: readonly WorkDay[]): string | null {
  const availableDays = getAvailableWorkDays(getWeekHolidays(getWeekDates(parseDateKey(weekStart))));
  if (availableDays === null) return "تعطیلات رسمی این هفته هنوز در تقویم برنامه ثبت نشده است.";
  if (days.some((day) => !availableDays.includes(day))) {
    return "در تعطیلات رسمی نمی‌توان روز دورکاری تعیین کرد.";
  }
  return null;
}

function formatJalaliDay(date: Date): {
  jy: number;
  jm: number;
  jd: number;
  month: string;
} {
  const { jy, jm, jd } = toJalaali(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  );
  return { jy, jm, jd, month: PERSIAN_MONTHS[jm - 1] };
}

/** e.g. «هفته ۲۱ مهر – ۲۵ مهر ۱۴۰۴» */
export function formatWeekTitle(weekStart: Date): string {
  const start = getWeekStart(weekStart);
  const end = atNoon(start);
  end.setDate(end.getDate() + 4); // Wednesday

  const a = formatJalaliDay(start);
  const b = formatJalaliDay(end);

  if (a.jy === b.jy && a.jm === b.jm) {
    return `هفته ${toPersianDigits(a.jd)} تا ${toPersianDigits(b.jd)} ${a.month} ${toPersianDigits(a.jy)}`;
  }
  if (a.jy === b.jy) {
    return `هفته ${toPersianDigits(a.jd)} ${a.month} – ${toPersianDigits(b.jd)} ${b.month} ${toPersianDigits(a.jy)}`;
  }
  return `هفته ${toPersianDigits(a.jd)} ${a.month} ${toPersianDigits(a.jy)} – ${toPersianDigits(b.jd)} ${b.month} ${toPersianDigits(b.jy)}`;
}

export function formatJalaliShort(date: Date): string {
  const { jd, month } = formatJalaliDay(date);
  return `${toPersianDigits(jd)} ${month}`;
}

export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function personAlreadyOnDay(assignments: Assignments, person: string, day: WorkDay) {
  return assignments[day].includes(person);
}

/**
 * Each person gets exactly `daysPerPerson` distinct workdays.
 * Rounds fill lighter days first so load stays balanced.
 */
export function generateRandomAssignments(
  daysPerPerson: DaysPerPerson,
  workDays: readonly WorkDay[],
): Assignments | null {
  if (workDays.length < daysPerPerson) return null;
  const result = emptyAssignments();

  for (let round = 0; round < daysPerPerson; round++) {
    for (const person of shuffle(PEOPLE)) {
      const candidates = workDays.filter(
        (day) => !personAlreadyOnDay(result, person, day),
      );
      const min = Math.min(...candidates.map((day) => result[day].length));
      const lightest = candidates.filter((day) => result[day].length === min);
      const day = lightest[Math.floor(Math.random() * lightest.length)];
      result[day].push(person);
    }
  }

  return result;
}

export function countDaysPerPerson(assignments: Assignments): Map<string, number> {
  const counts = new Map<string, number>();
  for (const person of PEOPLE) counts.set(person, 0);
  for (const day of WORK_DAYS) {
    for (const name of assignments[day] ?? []) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return counts;
}

/** Infer mode from an existing schedule (for older rows without the field). */
export function inferDaysPerPerson(assignments: Assignments): DaysPerPerson {
  const counts = countDaysPerPerson(assignments);
  let max = 0;
  for (const value of counts.values()) max = Math.max(max, value);
  return max >= 2 ? 2 : 1;
}

export function validateAssignments(
  assignments: Assignments,
  daysPerPerson: DaysPerPerson = 1,
): { ok: true } | { ok: false; error: string } {
  const counts = new Map<string, number>();
  for (const person of PEOPLE) counts.set(person, 0);

  for (const day of WORK_DAYS) {
    const names = assignments[day] ?? [];
    if (!Array.isArray(names)) {
      return { ok: false, error: `روز ${day} نامعتبر است.` };
    }
    const onDay = new Set<string>();
    for (const name of names) {
      if (!isPerson(name)) {
        return { ok: false, error: `نام ناشناخته: ${name}` };
      }
      if (onDay.has(name)) {
        return { ok: false, error: `${name} در ${day} تکراری است.` };
      }
      onDay.add(name);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }

  for (const person of PEOPLE) {
    const count = counts.get(person) ?? 0;
    if (count !== daysPerPerson) {
      return {
        ok: false,
        error: `${person} باید دقیقاً ${daysPerPerson} روز داشته باشد (الان ${count}).`,
      };
    }
  }

  return { ok: true };
}

/** Build assignments from person → days map (manual edit UI). */
export function assignmentsFromPersonMap(
  personDays: Record<string, WorkDay[]>,
): Assignments {
  const result = emptyAssignments();
  for (const person of PEOPLE) {
    const days = personDays[person] ?? [];
    for (const day of days) {
      if (WORK_DAYS.includes(day) && !result[day].includes(person)) {
        result[day].push(person);
      }
    }
  }
  return result;
}

export function personMapFromAssignments(
  assignments: Assignments,
): Record<string, WorkDay[]> {
  const map: Record<string, WorkDay[]> = {};
  for (const person of PEOPLE) {
    map[person] = [];
  }
  for (const day of WORK_DAYS) {
    for (const person of assignments[day] ?? []) {
      if (isPerson(person) && !map[person].includes(day)) {
        map[person].push(day);
      }
    }
  }
  return map;
}

function sameDaySet(a: WorkDay[], b: WorkDay[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].sort();
  const right = [...b].sort();
  return left.every((day, index) => day === right[index]);
}

export type DayChange = {
  person: Person;
  oldDays: WorkDay[];
  newDays: WorkDay[];
};

/**
 * Replace one person's remote days and validate the full week.
 * Returns the next assignments plus a diff of everyone whose day set changed.
 */
export function reassignPersonDays(
  assignments: Assignments,
  person: Person,
  days: WorkDay[],
  daysPerPerson: DaysPerPerson,
):
  | { ok: true; assignments: Assignments; changes: DayChange[] }
  | { ok: false; error: string } {
  if (!PEOPLE.includes(person)) {
    return { ok: false, error: `نام ناشناخته: ${person}` };
  }

  const uniqueDays = [...new Set(days)];
  if (uniqueDays.length !== days.length) {
    return { ok: false, error: "روز تکراری در انتخاب وجود دارد." };
  }
  for (const day of uniqueDays) {
    if (!WORK_DAYS.includes(day)) {
      return { ok: false, error: `روز نامعتبر است: ${day}` };
    }
  }
  if (uniqueDays.length !== daysPerPerson) {
    return {
      ok: false,
      error: `باید دقیقاً ${daysPerPerson} روز انتخاب شود.`,
    };
  }

  const previousMap = personMapFromAssignments(assignments);
  const previous = previousMap[person];
  if (sameDaySet(previous, uniqueDays)) {
    return { ok: false, error: "روزهای انتخاب‌شده با برنامهٔ فعلی یکسان است." };
  }

  const next = assignmentsFromPersonMap({ ...previousMap, [person]: uniqueDays });
  const validated = validateAssignments(next, daysPerPerson);
  if (!validated.ok) return validated;

  const nextMap = personMapFromAssignments(next);
  const changes: DayChange[] = [];
  for (const name of PEOPLE) {
    const oldDays = previousMap[name];
    const newDays = nextMap[name];
    if (!sameDaySet(oldDays, newDays)) {
      changes.push({ person: name, oldDays, newDays });
    }
  }

  return { ok: true, assignments: next, changes };
}

function personHasDay(
  assignments: Assignments,
  person: string,
  day: WorkDay,
): boolean {
  return (assignments[day] ?? []).includes(person);
}

function removePersonFromDay(
  assignments: Assignments,
  person: string,
  day: WorkDay,
): void {
  assignments[day] = (assignments[day] ?? []).filter((name) => name !== person);
}

function addPersonToDay(
  assignments: Assignments,
  person: string,
  day: WorkDay,
): void {
  if (!assignments[day].includes(person)) {
    assignments[day].push(person);
  }
}

/**
 * Validate a one-day swap: each person must currently hold their offered day,
 * and must not already be on the day they would receive.
 */
export function validateSwapProposal(
  assignments: Assignments,
  fromPerson: string,
  toPerson: string,
  fromDay: WorkDay,
  toDay: WorkDay,
): { ok: true } | { ok: false; error: string } {
  if (fromPerson === toPerson) {
    return { ok: false, error: "نمی‌توانید با خودتان جابه‌جا کنید." };
  }
  if (!isPerson(fromPerson)) {
    return { ok: false, error: `نام ناشناخته: ${fromPerson}` };
  }
  if (!isPerson(toPerson)) {
    return { ok: false, error: `نام ناشناخته: ${toPerson}` };
  }
  if (!WORK_DAYS.includes(fromDay) || !WORK_DAYS.includes(toDay)) {
    return { ok: false, error: "روز نامعتبر است." };
  }
  if (fromDay === toDay) {
    return { ok: false, error: "هر دو باید روزهای متفاوت پیشنهاد دهند." };
  }
  if (!personHasDay(assignments, fromPerson, fromDay)) {
    return {
      ok: false,
      error: `${fromPerson} در ${fromDay} دورکار نیست.`,
    };
  }
  if (!personHasDay(assignments, toPerson, toDay)) {
    return {
      ok: false,
      error: `${toPerson} در ${toDay} دورکار نیست.`,
    };
  }
  if (personHasDay(assignments, fromPerson, toDay)) {
    return {
      ok: false,
      error: `${fromPerson} از قبل در ${toDay} دورکار است.`,
    };
  }
  if (personHasDay(assignments, toPerson, fromDay)) {
    return {
      ok: false,
      error: `${toPerson} از قبل در ${fromDay} دورکار است.`,
    };
  }
  return { ok: true };
}

/** Exchange one day between two people. Caller must validate first. */
export function applySwap(
  assignments: Assignments,
  fromPerson: string,
  toPerson: string,
  fromDay: WorkDay,
  toDay: WorkDay,
): Assignments {
  const next: Assignments = {
    شنبه: [...assignments.شنبه],
    یکشنبه: [...assignments.یکشنبه],
    دوشنبه: [...assignments.دوشنبه],
    سه‌شنبه: [...assignments.سه‌شنبه],
    چهارشنبه: [...assignments.چهارشنبه],
  };
  removePersonFromDay(next, fromPerson, fromDay);
  removePersonFromDay(next, toPerson, toDay);
  addPersonToDay(next, fromPerson, toDay);
  addPersonToDay(next, toPerson, fromDay);
  return next;
}

export function isValidWeekStart(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseDateKey(value);
  return toDateKey(date) === value && date.getDay() === 6;
}
