// Les dates des pages de l'appli, en court (serveur et navigateur)

// « 2026-12-01 » (ou date) → « 1er déc. 2026 »
export function dateCourte(d) {
  if (!d) return "";
  const t = d instanceof Date ? d.toISOString() : String(d);
  // Un moment se lit à l'heure du Québec ; une date sans heure, telle quelle
  const [a, m, j] = (t.length > 10 && !/T00:00:00(\.000)?Z$/.test(t) ? new Date(t).toLocaleDateString("sv-SE", { timeZone: "America/Toronto" }) : t.slice(0, 10)).split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."][m - 1]} ${a}`;
}
// « 12 déc. 2026, 14 h 05 »
export function dateHeure(d) {
  if (!d) return "";
  return new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d)).replace(/^1 /, "1er ");
}
