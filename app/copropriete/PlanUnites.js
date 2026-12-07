"use client";

// Plan par étages des unités d'un bâtiment : une case par unité, bordée de la
// couleur de son état (etatUnite, lib/coproprieteVisuel.js), avec son numéro,
// sa quote-part, ses propriétaires, son locataire et son solde. Fiche du
// bâtiment et liste des unités (vue « Plan par étages »).

import Link from "next/link";
import { LigneRappel } from "@/app/components/RueIllustree";
import PastilleMemos from "@/app/components/PastilleMemos";
import { etagesDe } from "@/lib/immobilierVisuel";
import { ETATS_UNITE } from "@/lib/coproprieteVisuel";
import { TYPES_UNITE, argent, pourcent, trouver, nomsProprietaires } from "@/lib/coproprieteCalculs";

// Couleur de chaque état d'unité sur le plan, du plus pressant au plus calme
export const COULEURS_PLAN = { RETARD: "var(--danger)", SURVEILLER: "var(--bleu)", SANS: "var(--avertissement)", OK: "var(--success)" };
const ORDRE_ETATS = ["RETARD", "SURVEILLER", "SANS", "OK"];

// Légende : les états présents et leur nombre
export function LegendePlan({ etats, memosUnites = {} }) {
  const presents = ORDRE_ETATS.filter((k) => Object.values(etats).includes(k));
  if (presents.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
      {presents.map((k) => (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: COULEURS_PLAN[k], display: "inline-block" }} />
          {ETATS_UNITE[k]} ({Object.values(etats).filter((x) => x === k).length})
        </span>
      ))}
      {Object.keys(memosUnites).length > 0 && <span>📌 Mémos au dossier ({Object.keys(memosUnites).length})</span>}
    </div>
  );
}

// Les unités rangées par étage (« RC », « 2 », « Sous-sol »…)
export function PlanEtages({ unites, etats, soldes = {}, rappelsFen = {}, memosUnites = {} }) {
  const groupes = etagesDe(unites);
  return (
    <>
      {groupes.map((g) => (
        <div key={g.cle} style={{ marginBottom: 12 }}>
          {g.label && <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: "var(--text-muted)", margin: "4px 0 6px" }}>{g.label} · {g.logements.length}</div>}
          <div className="plan-immeuble">
            {g.logements.map((u) => <CaseUnite key={u.id} unite={u} etat={etats[u.id]} solde={soldes[u.id]} rappel={rappelsFen[u.id]} memos={memosUnites[u.id]} />)}
          </div>
        </div>
      ))}
      {!unites.some((u) => u.etage) && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>Inscris l'étage de chaque unité (sa fiche → Modifier) pour les ranger par étage.</p>}
    </>
  );
}

// Case d'une unité sur le plan : numéro, propriétaires, locataire, quote-part, solde
export function CaseUnite({ unite: u, etat, solde, rappel, memos }) {
  const type = trouver(TYPES_UNITE, u.type);
  const locataires = u.occupants.filter((o) => o.type === "LOCATAIRE");
  const mobilite = [...u.proprietes.map((p) => p.coproprietaire), ...u.occupants].some((x) => x.mobiliteReduite);
  const muet = { fontSize: 12, color: "var(--text-muted)" };
  const s = Math.round((solde || 0) * 100) / 100;
  return (
    <div className="case-logement" style={{ position: "relative", border: "1px solid var(--border)", borderLeft: `4px solid ${COULEURS_PLAN[etat]}`, borderRadius: 10, padding: "9px 10px 10px", background: "var(--surface-alt)", minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
      <PastilleMemos m={memos} href={`/copropriete/unites/${u.id}`} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, minWidth: 0, paddingRight: memos?.nombre ? 34 : 0 }}>
        <Link href={`/copropriete/unites/${u.id}`} className="lien-etire" style={{ fontWeight: 800, fontSize: 14.5, color: "var(--text)", textDecoration: "none", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {u.type !== "LOGEMENT" && `${type?.icone || ""} `}{u.numero}{mobilite && <span title="Mobilité réduite : aide pour évacuer"> ♿</span>}
        </Link>
        <span style={{ ...muet, flexShrink: 0 }}>{pourcent(u.quotePart)}</span>
      </div>
      <span style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ...(u.proprietes.length === 0 && { fontWeight: 700, color: COULEURS_PLAN.SANS }) }}>
        {nomsProprietaires(u) || "Aucun propriétaire"}
      </span>
      {locataires.length > 0 && <span style={{ ...muet, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Louée à {locataires.map((o) => o.nom).join(", ")}</span>}
      {u.superficie > 0 && <span style={muet}>{Math.round(u.superficie).toLocaleString("fr-CA")} pi²</span>}
      {Math.abs(s) > 0.005 && <span style={{ fontSize: 12.5, fontWeight: 700, color: s > 0 ? (etat === "RETARD" ? "var(--danger)" : "var(--text)") : "var(--success)" }}>{s > 0 ? `${etat === "RETARD" ? "En retard" : "Doit"} ${argent(s)}` : `Crédit ${argent(-s)}`}</span>}
      {etat === "SURVEILLER" && <span style={{ fontSize: 12, fontWeight: 700, color: COULEURS_PLAN.SURVEILLER }}>Demande en cours</span>}
      {rappel && <LigneRappel rappel={rappel} />}
    </div>
  );
}

