import Link from "next/link";
import { typeMemo } from "@/lib/memosCalculs";

// Pastille 📌 d'une case du plan par étages (Immobilier, Copropriété) : le
// logement ou l'unité a des mémos — leur nombre, et le dernier en info-bulle ;
// un clic ouvre le fil de mémos de sa fiche. m : { nombre, dernier }
// (memosParFiche, lib/memos.js)
export default function PastilleMemos({ m, href }) {
  if (!m?.nombre) return null;
  const d = m.dernier;
  const titre = `${m.nombre} mémo${m.nombre > 1 ? "s" : ""}${d ? ` — dernier : ${typeMemo(d.type).label.toLowerCase()}, ${new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(new Date(d.le))} : ${d.texte}` : ""}`;
  return (
    <Link
      href={`${href}#memos`} title={titre} aria-label={titre}
      style={{
        position: "absolute", top: 6, right: 6, zIndex: 2, display: "inline-flex", alignItems: "center", gap: 2,
        padding: "1px 6px 1px 4px", borderRadius: 999, fontSize: 11.5, fontWeight: 800, lineHeight: "18px", textDecoration: "none",
        color: "var(--text)", background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
      }}
    >
      <span aria-hidden="true">📌</span>{m.nombre}
    </Link>
  );
}
