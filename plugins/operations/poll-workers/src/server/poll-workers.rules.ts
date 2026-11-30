const saoPaulo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export function attendanceWindowOpen(roundDate: Date, now: Date) {
  const parts = (date: Date) => Object.fromEntries(
    saoPaulo.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  const round = parts(roundDate);
  const current = parts(now);
  return round.year === current.year && round.month === current.month &&
    round.day === current.day && Number(current.hour) >= 7;
}

export function roundDayBounds(date: Date) {
  const values = Object.fromEntries(saoPaulo.formatToParts(date).map(({ type, value }) => [type, value]));
  const midnight = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day));
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", timeZoneName: "longOffset",
  });
  const localMidnight = (candidate: number) => {
    const zone = offset.formatToParts(new Date(candidate + 12 * 3600_000))
      .find(({ type }) => type === "timeZoneName")?.value;
    const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(zone ?? "");
    const minutes = match ? (Number(match[2]) * 60 + Number(match[3])) * (match[1] === "+" ? 1 : -1) : 0;
    return new Date(candidate - minutes * 60_000);
  };
  return { start: localMidnight(midnight), end: localMidnight(midnight + 86400_000) };
}

export function tableCanOpen(attendanceCount: number) {
  return attendanceCount >= 2;
}

export function canDispense(status: string) {
  return status === "SUMMONED" || status === "CONFIRMED";
}

export function attendanceRate(attendance: number, expected: number) {
  return expected === 0 ? null : Math.round(attendance / expected * 10000) / 100;
}
