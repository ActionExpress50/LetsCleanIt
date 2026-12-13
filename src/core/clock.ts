/** Úhly ručiček hodin (stupně, 0 = dvanáctka, po směru hodin) pro daný čas. */
export function clockAngles(d: Date): { hour: number; minute: number } {
  const m = d.getMinutes() + d.getSeconds() / 60;
  return { hour: ((d.getHours() % 12) + m / 60) * 30, minute: m * 6 };
}
