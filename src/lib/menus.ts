import type { Dictionary } from "@/i18n/dictionaries/en";

export const panelMenus = ["dashboard", "attendance", "attendance_summary", "shifts", "rekap"] as const;

export type PanelMenu = (typeof panelMenus)[number];

export type NavKey = PanelMenu | "leave" | "settings";

export type NavGroupKey = "attendance" | "trips" | "leave";

export type NavEntry = { kind: "item"; key: NavKey } | { kind: "group"; key: NavGroupKey; items: NavKey[] };

export const navTree: NavEntry[] = [
  { kind: "item", key: "dashboard" },
  { kind: "group", key: "attendance", items: ["attendance", "attendance_summary"] },
  { kind: "group", key: "trips", items: ["shifts", "rekap"] },
  { kind: "group", key: "leave", items: ["leave"] },
  { kind: "item", key: "settings" },
];

export const menuHref: Record<NavKey, string> = {
  dashboard: "/dashboard",
  attendance: "/attendance",
  attendance_summary: "/attendance/summary",
  shifts: "/shifts",
  rekap: "/rekap",
  leave: "/leave",
  settings: "/settings",
};

export const navLabelKey: Record<NavKey, keyof Dictionary["nav"]> = {
  dashboard: "dashboard",
  attendance: "driverAttendance",
  attendance_summary: "attendanceSummary",
  shifts: "driverTrips",
  rekap: "tripSummary",
  leave: "leaveRequests",
  settings: "settings",
};

export const groupLabelKey: Record<NavGroupKey, keyof Dictionary["nav"]> = {
  attendance: "attendance",
  trips: "trips",
  leave: "leave",
};

export const menuGroup: Partial<Record<NavKey, NavGroupKey>> = {
  attendance: "attendance",
  attendance_summary: "attendance",
  shifts: "trips",
  rekap: "trips",
};

export function isPanelMenu(value: string): value is PanelMenu {
  return (panelMenus as readonly string[]).includes(value);
}
