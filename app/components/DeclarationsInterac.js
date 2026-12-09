"use client";

// Virements Interac déclarés aux portails, à confirmer par le gestionnaire
// (lib/interac.js) : Copropriété → Comptes à recevoir, Immobilier → Loyers.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { STATUTS_INTERAC } from "@/lib/interacCalculs";
import { Pastille, stylePanneau, TitrePanneau, TEINTES } from "./StyleSection";
import { champStyle, Erreur } from "@/app/elevage/ui";

const jour = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d));
const petitBouton = { padding: "7px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 };

// donnees : { attente, traitees } (declarationsGestion) ; lienReglages : où activer
export default function DeclarationsInterac({ donnees, lienReglages, actif }) {
  const [historique, setHistorique] = useState(false);
  const { attente = [], traitees = [] } = donnees || {};
  if (!actif && attente.length === 0) return null;
  return (
    <div style={stylePanneau}>
      <TitrePanneau
        icone="banque" teinte={TEINTES.vert} titre={`Virements Interac à confirmer${attente.length ? ` (${attente.length})` : ""}`}
        sousTitre="Déclarés au portail : confirme quand l'argent est déposé à la banque — le paiement s'inscrit au compte et le reçu part par courriel."
        droite={lienReglages && <Link href={lienReglages} style={{ color: "var(--accent)", fontWeight: 700, fontSize: 12.5 }}>Réglages</Link>}
      />
      {attente.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "4px 0" }}>Aucun virement à confirmer.</p>}
      <div style={{ display: "grid", gap: 8 }}>
        {attente.map((d) => <Declaration key={d.id} d={d} />)}
      </div>
      {traitees.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <button type="button" onClick={() => setHistorique((v) => !v)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--accent)", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" }}>
            {historique ? "Masquer les derniers traités" : `Derniers traités (${traitees.length})`}
          </button>
          {historique && traitees.map((d) => {
            const s = STATUTS_INTERAC.find((x) => x.code === d.statut);
            return (
              <div key={d.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--border)", flexWrap: "wrap" }}>
                <span>{d.nom} · {d.lieu.libelle} · {argent(d.montant)} du {jour(d.dateEnvoi)}{d.motif ? ` — ${d.motif}` : ""}{d.traitePar ? ` · par ${d.traitePar}` : ""}</span>
                <Pastille couleur={s?.couleur} fond={`${s?.couleur}22`}>{s?.label}</Pastille>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Declaration({ d }) {
  const router = useRouter();
  const [mode, setMode] = useState(null); // "confirmer" | "refuser"
  const [montant, setMontant] = useState(d.montant.toFixed(2).replace(".", ","));
  const [date, setDate] = useState(String(d.dateEnvoi).slice(0, 10));
  const [motif, setMotif] = useState("Aucun virement reçu correspondant à cette date et ce montant.");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function envoyer(action) {
    setErreur("");
    setEnCours(true);
    const corps = action === "refuser" ? { action, motif } : { action, montant: montant.replace(/\s/g, ""), date, reference: d.reference };
    const res = await fetch(`/api/interac/declarations/${d.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(false);
    if (!res?.ok) return setErreur(data?.erreur || "Erreur.");
    router.refresh();
  }
  return (
    <div style={{ border: "1px solid var(--border)", borderLeft: "4px solid #C98A1B", borderRadius: 12, padding: "10px 12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 800 }}>{argent(d.montant)} · {d.nom}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            {d.lieu.href ? <Link href={d.lieu.href} style={{ color: "var(--accent)" }}>{d.lieu.libelle}</Link> : d.lieu.libelle} · envoyé le {jour(d.dateEnvoi)}{d.reference ? ` · réf. ${d.reference}` : ""}
          </div>
          {d.message && <div style={{ fontSize: 12.5, marginTop: 2 }}>« {d.message} »</div>}
        </div>
        {!mode && (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button type="button" className="bouton-3d" style={petitBouton} onClick={() => setMode("confirmer")}>✓ Reçu</button>
            <button type="button" onClick={() => setMode("refuser")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", fontWeight: 700, fontSize: 13, fontFamily: "inherit" }}>Pas reçu</button>
          </div>
        )}
      </div>
      {mode === "confirmer" && (
        <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ fontSize: 12, fontWeight: 700 }}>Montant reçu<input value={montant} onChange={(e) => setMontant(e.target.value)} inputMode="decimal" style={{ ...champStyle, width: 120, marginBottom: 0 }} /></label>
          <label style={{ fontSize: 12, fontWeight: 700 }}>Date du dépôt<input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champStyle, width: 160, marginBottom: 0 }} /></label>
          <button type="button" className="bouton-3d" style={petitBouton} disabled={enCours} onClick={() => envoyer("confirmer")}>{enCours ? "…" : "Inscrire le paiement"}</button>
          <button type="button" onClick={() => setMode(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontFamily: "inherit" }}>Annuler</button>
        </div>
      )}
      {mode === "refuser" && (
        <div style={{ marginTop: 8 }}>
          <input value={motif} onChange={(e) => setMotif(e.target.value)} aria-label="Motif, vu au portail" style={champStyle} />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="bouton-3d" style={petitBouton} disabled={enCours} onClick={() => envoyer("refuser")}>{enCours ? "…" : "Marquer non reçu"}</button>
            <button type="button" onClick={() => setMode(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontFamily: "inherit" }}>Annuler</button>
          </div>
        </div>
      )}
      <Erreur texte={erreur} />
    </div>
  );
}
