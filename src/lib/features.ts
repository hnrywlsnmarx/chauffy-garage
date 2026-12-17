export const appFeatures = ["attendance", "attendance_summary", "leave", "trip_log", "arrival", "pickup_request"] as const;

export type AppFeature = (typeof appFeatures)[number];

export function isAppFeature(value: string): value is AppFeature {
  return (appFeatures as readonly string[]).includes(value);
}
