import { useState, type FormEvent } from "react";
import {
  GOVERNMENT_ANNOUNCEMENT_LABELS,
  isGovernmentAnnouncement,
  type GovernmentAnnouncement,
  type WeekAnnouncements,
} from "@/lib/government-announcements";
import { WORK_DAYS, type WorkDay } from "@/lib/people";
import { formatJalaliShort, type WeekDates } from "@/lib/week";
import { SchedulerIcon } from "./SchedulerCalendar";
import { errorMessage, postJson, type Feedback, type RunWeekAction, type Session } from "./scheduler-client";

export function SchedulerGovernmentAnnouncement({
  session, weekKey, dates, announcements, runAction, onChange,
}: {
  session: Session;
  weekKey: string;
  dates: WeekDates;
  announcements: WeekAnnouncements;
  runAction: RunWeekAction;
  onChange: (announcements: WeekAnnouncements) => void;
}) {
  const [day, setDay] = useState<WorkDay | "">("");
  const [draft, setDraft] = useState<GovernmentAnnouncement | "none" | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const current = day ? announcements[day] ?? "none" : "none";
  const selection = draft ?? current;
  const canSave = Boolean(day) && selection !== current && !saving;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    const fallback = "ذخیرهٔ اطلاعیهٔ دولت انجام نشد. دوباره تلاش کنید.";
    setSaving(true);
    setFeedback(null);
    try {
      const { announcements: updated } = await runAction(() => postJson<{ announcements: WeekAnnouncements }>(
        "/api/schedule/government-announcement",
        { weekStart: weekKey, day, status: selection === "none" ? null : selection, pin: session.pin },
        fallback,
      ));
      onChange(updated);
      setDraft(null);
      setFeedback({ kind: "success", message: selection === "none" ? "اطلاعیه از تقویم برداشته شد." : "اطلاعیه در تقویم ثبت شد." });
    } catch (error) {
      setFeedback({ kind: "error", message: errorMessage(error, fallback) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="admin-reassign" aria-labelledby="government-announcement-title"
      onSubmit={(event) => void submit(event)} aria-busy={saving}>
      <h2 className="scheduler-panel-heading" id="government-announcement-title">
        <SchedulerIcon name="megaphone" />
        اطلاعیهٔ دولت
      </h2>
      <fieldset className="swap-fields" disabled={saving}>
        <div className="form-field">
          <label htmlFor="announcement-day">روز هفته</label>
          <select className="control" id="announcement-day" value={day}
            onChange={(event) => {
              setDay(WORK_DAYS.find((value) => value === event.target.value) ?? "");
              setDraft(null);
              setFeedback(null);
            }}>
            <option value="">انتخاب روز</option>
            {WORK_DAYS.map((value) => (
              <option value={value} key={value}>{value}، {formatJalaliShort(dates[value])}</option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="announcement-status">وضعیت اعلام‌شده</label>
          <select className="control" id="announcement-status" value={selection} disabled={!day}
            onChange={(event) => {
              const value = event.target.value;
              setDraft(isGovernmentAnnouncement(value) ? value : "none");
              setFeedback(null);
            }}>
            <option value="none">بدون اطلاعیه</option>
            {Object.entries(GOVERNMENT_ANNOUNCEMENT_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </div>
      </fieldset>
      {feedback && (
        <p className={`feedback feedback-${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>
          {feedback.message}
        </p>
      )}
      <div className="form-actions admin-save-actions">
        <button type="submit" className="button button-secondary" disabled={!canSave}>
          {saving ? "در حال ذخیره…" : "ذخیرهٔ اطلاعیه"}
        </button>
      </div>
    </form>
  );
}
