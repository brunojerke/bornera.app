// Fechas en la hora de la PC (T67). `toISOString` da la de UTC: en Argentina,
// desde las 21 h, la del día siguiente. El formato sueco es el ISO.

/** «AAAA-MM-DD HH:MM» en la zona de la PC (o en `timeZone`, para los tests). */
export function fechaHoraLocal(ahora = new Date(), timeZone?: string): string {
  return ahora.toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone });
}

/** «AAAA-MM-DD» en la zona de la PC. */
export function fechaLocal(ahora = new Date(), timeZone?: string): string {
  return fechaHoraLocal(ahora, timeZone).slice(0, 10);
}
