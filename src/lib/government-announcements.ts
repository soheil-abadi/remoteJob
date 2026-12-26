import type { WorkDay } from "./people";

export const GOVERNMENT_ANNOUNCEMENT_LABELS = {
  closed: "تعطیلی اعلام‌شده از سوی دولت",
  remote: "دورکاری اعلام‌شده از سوی دولت",
} as const;

export type GovernmentAnnouncement = keyof typeof GOVERNMENT_ANNOUNCEMENT_LABELS;
export type WeekAnnouncements = Partial<Record<WorkDay, GovernmentAnnouncement>>;

export function isGovernmentAnnouncement(value: unknown): value is GovernmentAnnouncement {
  return value === "closed" || value === "remote";
}
