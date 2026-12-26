"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  PEOPLE,
  WORK_DAYS,
  type Assignments,
  type DaysPerPerson,
  type Person,
  type WorkDay,
} from "@/lib/people";
import { formatJalaliShort, personMapFromAssignments, toPersianDigits } from "@/lib/week";
import { SchedulerIcon } from "./SchedulerCalendar";
import {
  errorMessage,
  postJson,
  type Feedback,
  type RunWeekAction,
  type Schedule,
  type Session,
} from "./scheduler-client";

type ReassignResult = Schedule & {
  notices?: unknown[];
};

export function SchedulerAdminReassign({
  session,
  weekKey,
  workDates,
  availableDays,
  assignments,
  daysPerPerson,
  busy,
  runAction,
  onScheduleChange,
}: {
  session: Session;
  weekKey: string;
  workDates: Record<WorkDay, Date>;
  availableDays: readonly WorkDay[] | null;
  assignments: Assignments;
  daysPerPerson: DaysPerPerson;
  busy: boolean;
  runAction: RunWeekAction;
  onScheduleChange: (schedule: Schedule) => void;
}) {
  const personDays = useMemo(() => personMapFromAssignments(assignments), [assignments]);
  const [person, setPerson] = useState<Person>(PEOPLE[0]);
  const [draft, setDraft] = useState<{ assignments: Assignments; days: WorkDay[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const selected = draft?.assignments === assignments
    ? draft.days
    : personDays[person].filter((day) => availableDays?.includes(day));
  const ready = selected.length === daysPerPerson && selected.every((day) => availableDays?.includes(day));

  function selectPerson(next: Person) {
    setPerson(next);
    setDraft(null);
    setFeedback(null);
  }

  function toggleDay(day: WorkDay) {
    setFeedback(null);
    if (selected.includes(day)) {
      setDraft({ assignments, days: selected.filter((value) => value !== day) });
      return;
    }
    const days = [...selected, day].slice(-daysPerPerson);
    setDraft({ assignments, days });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || busy || !ready) return;
    const fallback = "تغییر روزها انجام نشد. دوباره تلاش کنید.";
    setSaving(true);
    setFeedback(null);
    try {
      const data = await runAction(() =>
        postJson<ReassignResult>(
          "/api/schedule/reassign",
          { weekStart: weekKey, pin: session.pin, person, days: selected },
          fallback,
        ),
      );
      onScheduleChange({
        assignments: data.assignments,
        daysPerPerson: data.daysPerPerson,
      });
      setDraft(null);
      setFeedback({
        kind: "success",
        message: `روزهای ${person} به‌روز شد و اعلان برای افراد مرتبط ثبت شد.`,
      });
    } catch (error) {
      setFeedback({ kind: "error", message: errorMessage(error, fallback) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-reassign" aria-labelledby="admin-reassign-title" onSubmit={(event) => void submit(event)}>
      <h2 className="scheduler-panel-heading" id="admin-reassign-title">
        <SchedulerIcon name="calendar" />
        تغییر روز همکاران
      </h2>
      {availableDays === null && <p className="muted">تعطیلات رسمی این هفته هنوز در تقویم برنامه ثبت نشده است.</p>}
      <fieldset className="swap-fields" disabled={saving || busy}>
        <div className="form-field">
          <label htmlFor="admin-reassign-person">همکار</label>
          <select
            className="control"
            id="admin-reassign-person"
            value={person}
            onChange={(event) => selectPerson(event.target.value as Person)}
          >
            {PEOPLE.map((name) => (
              <option value={name} key={name}>{name}</option>
            ))}
          </select>
        </div>
        <fieldset className="admin-day-options">
          <legend>روزهای دورکاری <span>({toPersianDigits(daysPerPerson)} روز)</span></legend>
          <div className="admin-day-grid">
            {WORK_DAYS.map((day) => (
              <label className="day-option" key={day}>
                <input
                  type="checkbox"
                  checked={selected.includes(day)}
                  disabled={!availableDays?.includes(day)}
                  onChange={() => toggleDay(day)}
                />
                <span>{day}</span>
                <strong>{formatJalaliShort(workDates[day])}</strong>
                <span className="admin-day-check" aria-hidden="true">✓</span>
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>
      <p className="muted">پس از ذخیره، به افراد مرتبط اطلاع داده می‌شود.</p>
      {feedback && (
        <p className={`feedback feedback-${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>
          {feedback.message}
        </p>
      )}
      <div className="form-actions admin-save-actions">
        <button className="button button-primary" type="submit" disabled={saving || busy || !ready}>
          {saving ? "در حال ذخیره…" : "ذخیرهٔ روزها"}
        </button>
      </div>
    </form>
  );
}
