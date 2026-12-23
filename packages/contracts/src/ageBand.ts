export const AGE_BANDS = ["4-5", "5-6", "lop1", "lop2"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];
