export type CountFrom = "work_start" | "clock_in";

export const countFromDays = ["weekday", "weekend", "collective", "national"] as const;

export type CountFromDay = (typeof countFromDays)[number];
