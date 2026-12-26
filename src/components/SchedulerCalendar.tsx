import type { ReactNode } from "react";
import { GOVERNMENT_ANNOUNCEMENT_LABELS, type WeekAnnouncements } from "@/lib/government-announcements";
import { PEOPLE, WEEKEND_DAYS, WORK_DAYS, type Assignments, type Person } from "@/lib/people";
import { formatJalaliShort, toDateKey, type WeekDates, type WeekHolidays } from "@/lib/week";

type IconName = "calendar" | "request" | "down" | "plus" | "user" | "swap" | "right" | "left"
  | "close" | "eye" | "eye-off" | "bell" | "megaphone" | "inbox";

const icons: Record<IconName, ReactNode> = {
  calendar: <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4m8-4v4" />
  </>,
  request: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 8h8m-8 4h8m-8 4h5" /></>,
  down: <path d="m6 9 6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  user: <>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </>,
  swap: <path d="M4 8h16m-4-4 4 4-4 4m4 4H4m4-4-4 4 4 4" />,
  bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />,
  megaphone: <path d="M3 9v5h5l11 4V5L8 9H3Zm5 5 2 6" />,
  inbox: <path d="M4 4h16l2 9v6H2v-6l2-9Zm-2 9h6l2 3h4l2-3h6" />,
  right: <path d="m9 18 6-6-6-6" />,
  left: <path d="m15 18-6-6 6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  eye: <>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </>,
  "eye-off": <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a14 14 0 0 1-3 3.7M6.3 6.4C3.5 8.5 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.4-.9" />,
};

export function SchedulerIcon({ name }: { name: IconName }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

export function SchedulerBrand() {
  return (
    <div className="scheduler-brand">
      <span className="scheduler-mark"><SchedulerIcon name="calendar" /></span>
      <span>دورکار</span>
    </div>
  );
}

export function PersonAvatar({ name }: { name: string }) {
  const parts = name.split(" ");
  const initials = (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)?.[0] ?? "" : "");
  const color = PEOPLE.findIndex((person) => person === name);
  return <span className="person-avatar" data-color={color} aria-hidden="true">{initials}</span>;
}

export function CalendarSkeleton() {
  return (
    <div className="calendar-grid calendar-skeleton" aria-hidden="true">
      {WORK_DAYS.map((day) => (
        <div className="calendar-day" key={day}>
          <div className="day-heading">
            <span className="skeleton-block skeleton-day" />
            <span className="skeleton-block skeleton-date" />
          </div>
          <span className="skeleton-block skeleton-person" />
        </div>
      ))}
    </div>
  );
}

export function CalendarDays({
  dates, holidays, today, assignments, announcements, previousAssignments, person,
}: {
  dates: WeekDates;
  holidays: WeekHolidays;
  today: string;
  assignments: Assignments | null;
  announcements: WeekAnnouncements;
  previousAssignments?: Assignments | null;
  person?: Person;
}) {
  return (
    <ol className="calendar-grid" data-published={Boolean(assignments)} aria-label="روزهای کاری">
      {WORK_DAYS.map((day) => {
        const names = assignments?.[day] ?? [];
        const date = dates[day];
        const dateKey = toDateKey(date);
        const isToday = dateKey === today;
        const holiday = holidays[day];
        const announcement = announcements[day];
        return (
          <li className="calendar-day" key={day} data-today={isToday} data-holiday={Boolean(holiday)}>
            <div className="day-heading">
              <h3>{day}</h3>
              <time dateTime={dateKey}>{formatJalaliShort(date)}</time>
              {isToday && <span className="day-tag today-tag" aria-current="date">امروز</span>}
            </div>
            <div>
              {holiday && (
                <p className="calendar-holiday">
                  <span className="day-tag holiday-tag">تعطیل رسمی</span>
                  <span>{holiday}</span>
                </p>
              )}
              {announcement && (
                <p className="calendar-announcement">
                  <span className="day-tag announcement-tag">{GOVERNMENT_ANNOUNCEMENT_LABELS[announcement]}</span>
                </p>
              )}
              {names.length > 0 ? (
                <ul className="calendar-people">
                  {names.map((name) => (
                    <li className="calendar-person" key={name} data-me={name === person}
                      data-reassigned={Boolean(previousAssignments && !previousAssignments[day]?.includes(name))}>
                      <PersonAvatar name={name} />
                      <span>{name}{name === person && <span className="sr-only">، روز دورکاری شما</span>}</span>
                    </li>
                  ))}
                </ul>
              ) : assignments && !holiday && <p className="calendar-no-person">کسی دورکار نیست</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function WeekendHolidays({ dates, holidays }: { dates: WeekDates; holidays: WeekHolidays }) {
  const days = WEEKEND_DAYS.filter((day) => holidays[day]);
  if (days.length === 0) return null;

  return (
    <ul className="weekend-holidays" aria-label="تعطیلات رسمی آخر هفته">
      {days.map((day) => (
        <li key={day}>
          <span className="day-tag holiday-tag">تعطیل رسمی</span>
          <time dateTime={toDateKey(dates[day])}>{day} {formatJalaliShort(dates[day])}</time>
          <span>{holidays[day]}</span>
        </li>
      ))}
    </ul>
  );
}
