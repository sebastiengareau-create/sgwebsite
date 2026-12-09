"use client";

// Prélèvements bancaires pour le gestionnaire (lib/prelevements.js) :
// Copropriété → Comptes à recevoir, Immobilier → Loyers
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { STATUTS_PRELEVEMENT, STATUTS_DEBIT } from "@/lib/prelevementCalculs";
import { Pastille, stylePanneau, TitrePanneau, TEINTES } from "./StyleSection";

const mois = (p) => new Intl.DateTimeFormat("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${p}-15T12:00:00Z`));
const jour = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto" }).format(new Date(d));
const lienTexte = { background: "none", border: "none", padding: 0, cursor: "pointer", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit" };

function Lieu({ lieu }) {
  return lieu.href ? <Link href={lieu.href} style={{ color: "var(--accent)" }}>{lieu.libelle}</Link> : lieu.libelle;
}

export default function PrelevementsGestion({ donnees, actif, lienReglages }) {
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [voirDebits, setVoirDebits] = useState(false);
  const { adhesions = [], debits = [] } = donnees || {};
  if (!actif && adhesions.length === 0) return null;
  const enCours = debits.filter((d) => d.statut === "EN_COURS");
  const echoues = debits.filter((d) => d.statut === "ECHOUE");
  async function annuler(a) {
    if (!window.confirm(`Annuler le prélèvement automatique de ${a.nom} (${a.lieu.libelle}) ? Aucun autre débit ne sera fait.`)) return;
    setErreur("");
    const res = await fetch(`/api/prelevements/${a.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "annuler" }) }).catch(() => null);
    if (!res?.ok) return setErreur((await res?.json().catch(() => ({})))?.erreur || "Erreur.");
    router.refresh();
  }
  return (
    <div style={stylePanneau}>
      <TitrePanneau
        icone="banque" teinte={TEINTES.bleu} titre={`Prélèvement bancaire${adhesions.length ? ` (${adhesions.length})` : ""}`}
        sousTitre={`Débits préautorisés par Stripe le jour de l'échéance${enCours.length ? ` · ${enCours.length} en cours` : ""}${echoues.length ? ` · ${echoues.length} refusé${echoues.length > 1 ? "s" : ""}` : ""}`}
        droite={lienReglages && <Link href={lienReglages} style={{ color: "var(--accent)", fontWeight: 700, fontSize: 12.5 }}>Réglages</Link>}
      />
      {adhesions.length === 0 && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "4px 0" }}>Aucune adhésion pour l&apos;instant : chacun adhère depuis son portail.</p>}
      {adhesions.map((a) => {
        const s = STATUTS_PRELEVEMENT.find((x) => x.code === a.statut);
        return (
          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", padding: "7px 0", borderTop: "1px solid var(--border)", fontSize: 13 }}>
            <span><strong>{a.nom}</strong> · <Lieu lieu={a.lieu} />{a.banque ? ` · ${a.banque}` : ""}{a.activeLe ? ` · depuis le ${jour(a.activeLe)}` : ""}</span>
            <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Pastille couleur={s?.couleur} fond={`${s?.couleur}22`}>{s?.label}</Pastille>
              <button type="button" onClick={() => annuler(a)} style={{ ...lienTexte, color: "var(--danger)" }}>Annuler</button>
            </span>
          </div>
        );
      })}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12 }}>{erreur}</p>}
      {debits.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <button type="button" onClick={() => setVoirDebits((v) => !v)} style={{ ...lienTexte, color: "var(--accent)" }}>{voirDebits ? "Masquer les débits" : `Derniers débits (${debits.length})`}</button>
          {voirDebits && debits.map((d) => {
            const s = STATUTS_DEBIT.find((x) => x.code === d.statut);
            return (
              <div key={d.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", padding: "6px 0", borderTop: "1px solid var(--border)", fontSize: 12.5 }}>
                <span>{argent(d.montant)} · {mois(d.periode)} · {d.nom} · <Lieu lieu={d.lieu} />{d.erreur ? ` — ${d.erreur}` : ""}</span>
                <Pastille couleur={s?.couleur} fond={`${s?.couleur}22`}>{s?.label}</Pastille>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
