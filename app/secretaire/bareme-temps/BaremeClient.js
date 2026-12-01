"use client";

// Barème de l'atelier : en tête, le tableau noir des travaux les plus
// fréquents (TableauBareme.js) ; puis la recherche et une carte par type de
// travail — temps habituel (médiane des 30 dernières fois), fourchette du
// quart le plus rapide au quart le plus lent, temps proposé à la soumission,
// dernière fois, façons de l'écrire et derniers exemples.

import { useState } from "react";
import Link from "next/link";
import HeroRue from "../../components/HeroRue";
import { TitrePanneau, TEINTES, stylePanneau } from "../../components/StyleSection";
import TableauBareme from "./TableauBareme";
import { heuresLisibles, fourchetteLisible, MIN_TRAVAUX } from "@/lib/baremeTemps";

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DATE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" });

export default function BaremeClient({ types, nbTravaux, visuel, nomEntreprise }) {
  const [recherche, setRecherche] = useState("");
  const [choisi, setChoisi] = useState(null);
  const q = sansAccents(recherche.trim());
  const affiches = q ? types.filter((t) => sansAccents(t.libelle).includes(q) || t.exemples.some((x) => sansAccents(x.description).includes(q))) : types;
  const plusLong = Math.max(1, ...types.map((t) => t.haut));
  const couverts = types.reduce((s, t) => s + t.n, 0);

  function montrer(cle) {
    setRecherche("");
    setChoisi(cle);
    setTimeout(() => document.getElementById(`type-${cle}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  const phrase = types.length
    ? `${pluriel(types.length, "type")} de travaux appris de ${pluriel(nbTravaux, "tâche")} facturée${nbTravaux > 1 ? "s" : ""} depuis deux ans. Le temps habituel est la médiane des 30 dernières fois — il suit l'atelier à mesure qu'il travaille.`
    : `Le barème se remplit tout seul : chaque tâche poinçonnée d'un bon facturé compte. Un travail y paraît dès qu'il a été fait ${MIN_TRAVAUX} fois.`;
  const puces = [
    `🔧 ${pluriel(nbTravaux, "tâche")} analysée${nbTravaux > 1 ? "s" : ""}`,
    types.length > 0 && `📏 ${pluriel(types.length, "type")} de travaux`,
    types[0] && `🏆 Le plus fréquent : ${types[0].libelle} (${types[0].n} fois)`,
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      <Link href="/secretaire/operations/soumissions" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour aux soumissions</Link>
      <div style={{ marginTop: 8 }}>
        <HeroRue visuel={visuel} badge="📏 BARÈME DE TEMPS" titre="Le barème de l'atelier" phrase={phrase} puces={puces}
          scene={<TableauBareme types={types} visuel={visuel} nomEntreprise={nomEntreprise} onType={montrer} />} />
      </div>

      <div style={{ ...stylePanneau, marginTop: 14 }}>
        <TitrePanneau icone="horloge" teinte={TEINTES.bleu} titre="D'où viennent ces temps" sousTitre="Des poinçons de l'équipe, pas d'un guide : c'est le temps que votre atelier prend vraiment." />
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
          <li>Chaque tâche d'un bon facturé compte, avec la somme de ses poinçons (tous les employés). Les lignes de pièces et les poinçons de moins de 3 minutes sont écartés.</li>
          <li>Les travaux écrits autrement (« Chgt huile + filtre », « Changement d&apos;huile et filtre ») sont reconnus comme le même travail.</li>
          <li>À la soumission, le temps habituel paraît sous chaque tâche avec « Utiliser » ; sur le bon, sous le temps de la tâche.</li>
        </ul>
      </div>

      {types.length > 0 && (
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input type="search" value={recherche} onChange={(e) => { setRecherche(e.target.value); setChoisi(null); }} placeholder="Rechercher un travail…" aria-label="Rechercher un travail"
            style={{ flex: 1, minWidth: 0, boxSizing: "border-box", padding: "11px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 14 }} />
          {/* PDF du barème, recherche comprise (lib/pdfBareme.js) */}
          <a href={`/api/bareme-temps/pdf${recherche.trim() ? `?q=${encodeURIComponent(recherche.trim())}` : ""}`} target="_blank" rel="noopener"
            title="PDF du barème" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 14px", borderRadius: 12, border: "1.5px solid var(--marque, var(--accent))", color: "var(--marque, var(--accent))", fontSize: 13.5, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>📄 PDF</a>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 10 }}>
        {affiches.map((t) => (
          <div key={t.cle} id={`type-${t.cle}`} style={{
            position: "relative", overflow: "hidden", borderRadius: 16, padding: "14px 14px 14px 18px", scrollMarginTop: 90,
            border: `1.5px solid ${choisi === t.cle ? "var(--marque, var(--accent))" : "var(--border)"}`,
            background: "linear-gradient(150deg, color-mix(in srgb, var(--marque, var(--accent)) 7%, var(--surface)) 0%, var(--surface) 70%)",
            boxShadow: choisi === t.cle ? "0 8px 20px color-mix(in srgb, var(--marque, var(--accent)) 30%, transparent)" : "none",
          }}>
            <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: "var(--marque, var(--accent))" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{t.libelle}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  {t.n} fois · la dernière le {DATE.format(new Date(t.dernier))}{t.variantes > 1 ? ` · écrit de ${t.variantes} façons` : ""}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: "var(--marque, var(--accent))" }}>{heuresLisibles(t.mediane)}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>temps habituel</div>
              </div>
            </div>
            {/* Fourchette : du quart le plus rapide au quart le plus lent, la médiane marquée */}
            <div aria-label={fourchetteLisible(t.bas, t.haut)} style={{ position: "relative", height: 10, borderRadius: 999, background: "var(--bg)", border: "1px solid var(--border)", marginTop: 12 }}>
              <span style={{ position: "absolute", top: 1, bottom: 1, left: `${(t.bas / plusLong) * 100}%`, width: `${Math.max(1.5, ((t.haut - t.bas) / plusLong) * 100)}%`, borderRadius: 999, background: "color-mix(in srgb, var(--marque, var(--accent)) 45%, transparent)" }} />
              <span style={{ position: "absolute", top: -3, bottom: -3, left: `calc(${(t.mediane / plusLong) * 100}% - 1.5px)`, width: 3, borderRadius: 2, background: "var(--marque, var(--accent))" }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-muted)", marginTop: 6 }}>
              <span>{fourchetteLisible(t.bas, t.haut).replace(/^./, (c) => c.toUpperCase())}</span>
              <span>Proposé à la soumission : <strong style={{ color: "var(--text)" }}>{String(t.propose).replace(".", ",")} h</strong></span>
            </div>
            <details style={{ marginTop: 8 }}>
              <summary style={{ fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "var(--text-muted)" }}>Dernières fois</summary>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>
                {t.exemples.map((x, i) => <li key={i}>{x.description} — <strong>{heuresLisibles(x.heures)}</strong> <span style={{ color: "var(--text-muted)" }}>({DATE.format(new Date(x.date))})</span></li>)}
              </ul>
            </details>
          </div>
        ))}
      </div>
      {types.length > 0 && affiches.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)" }}>Aucun travail ne correspond.</p>}
      <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 14 }}>
        {types.length > 0 && `${couverts} des ${nbTravaux} tâches entrent dans un type de travail ; les autres n'ont pas encore été faites ${MIN_TRAVAUX} fois.`}
      </p>
    </div>
  );
}
