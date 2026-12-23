export const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

export const durationLabel = (m: number) =>
  m < 60
    ? `${m} minutes`
    : m % 60 === 0
      ? `${m / 60} hour${m === 60 ? "" : "s"}`
      : `${Math.floor(m / 60)} h ${m % 60} min`;
