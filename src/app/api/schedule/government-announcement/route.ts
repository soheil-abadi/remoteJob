import { NextRequest, NextResponse } from "next/server";
import { personFromPin } from "@/lib/auth";
import { getWeekAnnouncements, setGovernmentAnnouncement } from "@/lib/db/store";
import { isGovernmentAnnouncement } from "@/lib/government-announcements";
import { WORK_DAYS } from "@/lib/people";
import { isScheduleAdmin } from "@/lib/schedule-admin";
import { getWeekDates, isValidWeekStart, parseDateKey, toDateKey } from "@/lib/week";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const { weekStart, day, status, pin } = body ?? {};
    const person = await personFromPin(pin);
    if (!person) {
      return NextResponse.json({ error: "پین نادرست است." }, { status: 401 });
    }
    if (!isScheduleAdmin(person)) {
      return NextResponse.json(
        { error: "فقط مدیران برنامه می‌توانند اطلاعیهٔ دولت را تغییر دهند." },
        { status: 403 },
      );
    }

    const workDay = WORK_DAYS.find((value) => value === day);
    if (
      typeof weekStart !== "string" || !isValidWeekStart(weekStart) ||
      !workDay || (status !== null && !isGovernmentAnnouncement(status))
    ) {
      return NextResponse.json({ error: "هفته، روز یا وضعیت نامعتبر است." }, { status: 400 });
    }

    const date = toDateKey(getWeekDates(parseDateKey(weekStart))[workDay]);
    await setGovernmentAnnouncement(date, status);
    return NextResponse.json({ announcements: await getWeekAnnouncements(weekStart) });
  } catch (error) {
    console.error("Could not save government announcement.", error);
    return NextResponse.json({ error: "ذخیرهٔ اطلاعیهٔ دولت انجام نشد." }, { status: 500 });
  }
}
