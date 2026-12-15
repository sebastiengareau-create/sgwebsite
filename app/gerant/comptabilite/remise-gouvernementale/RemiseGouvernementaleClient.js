"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { argent } from "@/lib/format";
import BandeauSection from "../../../components/BandeauSection";
import { TEINTES, TitrePanneau, stylePanneau, CarteChiffre, GrilleChiffres } from "../../../components/StyleSection";

// Jour du Québec « AAAA-MM-JJ » (défaut de la date du paiement)
const jourQuebec = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const dateLongue = (iso) => new Date(iso).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateHeure = (iso) => new Date(iso).toLocaleString("fr-CA", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" });

export default function RemiseGouvernementaleClient({ soldes, comptesBanque = [], historique = [] }) {
  const router = useRouter();
  const [montants, setMontants] = useState(
    Object.fromEntries(soldes.map((c) => [c.numero, c.solde > 0.005 ? c.solde.toFixed(2) : ""]))
  );
  const [groupeAPayer, setGroupeAPayer] = useState(null); // groupe en train d'être payé (formulaire de référence ouvert)
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState(null);

  const groupes = [...new Set(soldes.map((c) => c.groupe))];
  const infoGroupe = (groupe) => soldes.find((c) => c.groupe === groupe);
  const libelleGroupe = (groupe) => {
    const { titre, precision } = infoGroupe(groupe);
    return precision ? `${titre} — ${precision}` : titre;
  };

  function changer(numero, valeur) {
    setMontants((prev) => ({ ...prev, [numero]: valeur }));
  }

  function totalGroupe(groupe) {
    return soldes.filter((c) => c.groupe === groupe).reduce((s, c) => s + (Number(montants[c.numero]) || 0), 0);
  }

  async function payerGroupe(groupe, { reference, date, compteBanque }) {
    const paiements = soldes
      .filter((c) => c.groupe === groupe && Number(montants[c.numero]) > 0)
      .map((c) => ({ compteNumero: c.numero, montant: Number(montants[c.numero]) }));

    if (paiements.length === 0) {
      setMessage({ type: "erreur", texte: "Aucun montant à payer pour ce groupe." });
      return;
    }

    setEnCours(true);
    setMessage(null);
    const res = await fetch("/api/comptabilite/remise-gouvernementale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paiements, description: `Remise ${libelleGroupe(groupe)}`, reference, date, compteBanque }),
    });
    const data = await res.json();
    setEnCours(false);
    if (!res.ok) {
      setMessage({ type: "erreur", texte: data.erreur });
      return;
    }
    setMessage({ type: "succes", texte: `Remise ${libelleGroupe(groupe)} de ${argent(data.total)} enregistrée ✓` });
    setMontants((prev) => {
      const copie = { ...prev };
      soldes.filter((c) => c.groupe === groupe).forEach((c) => (copie[c.numero] = ""));
      return copie;
    });
    setGroupeAPayer(null);
    router.refresh();
  }

  const TEINTES_GROUPES = [TEINTES.rouge, TEINTES.bleu, TEINTES.vert, TEINTES.ambre];
  const teinteGroupe = (groupe) => TEINTES_GROUPES[groupes.indexOf(groupe) % TEINTES_GROUPES.length];
  const soldeGroupe = (groupe) => soldes.filter((c) => c.groupe === groupe).reduce((s, c) => s + Math.max(0, c.solde), 0);

  return (
    <div className="conteneur-page">
      <Link href="/gerant/comptabilite" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour à la comptabilité</Link>
      <div style={{ marginTop: 8 }}>
        <BandeauSection icone="🏛️" titre="Remises à payer" sousTitre="Règle ce que tu dois déjà : TPS, TVQ, retenues sur la paie, REER et assurance collective des employés. Chaque groupe se paie séparément, avec sa propre référence." />
      </div>

      <GrilleChiffres>
        {groupes.map((groupe) => (
          <CarteChiffre
            key={groupe} titre={`À remettre — ${libelleGroupe(groupe)}`} montant={argent(soldeGroupe(groupe))}
            teinte={teinteGroupe(groupe).couleur} couleur={soldeGroupe(groupe) > 0.005 ? "var(--text)" : "var(--success)"}
            note={soldeGroupe(groupe) > 0.005 ? "Solde aux livres" : "Rien à remettre"}
          />
        ))}
      </GrilleChiffres>

      {message && (
        <p style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: message.type === "succes" ? "var(--success)" : "var(--danger)" }}>{message.texte}</p>
      )}

      {groupes.map((groupe) => {
        const teinte = teinteGroupe(groupe);
        const total = totalGroupe(groupe);
        return (
          <div key={groupe} style={{ ...stylePanneau, position: "relative", overflow: "hidden", paddingLeft: 22 }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: teinte.couleur }} />
            <TitrePanneau icone="banque" teinte={teinte} titre={infoGroupe(groupe).titre} sousTitre={infoGroupe(groupe).precision || null} />
            <div style={{ display: "flex", padding: "0 4px 8px", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", borderBottom: `2px solid ${teinte.couleur}` }}>
              <span style={{ flex: 1 }}>Compte</span>
              <span>Montant à payer</span>
            </div>
            {soldes.filter((c) => c.groupe === groupe).map((c, i) => (
              <div key={c.numero} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{c.nom}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{c.numero} · solde {argent(c.solde)}</div>
                </div>
                <input
                  type="number" min={0} step="0.01" value={montants[c.numero]}
                  onChange={(e) => changer(c.numero, e.target.value)}
                  placeholder="0.00"
                  style={{ width: 110, padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 14, textAlign: "right", fontWeight: 700 }}
                />
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 10, padding: "12px 14px", borderRadius: 12, background: "var(--bg)" }}>
              <span>
                <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-muted)" }}>Total du paiement</span>
                <span style={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(total)}</span>
              </span>
              {groupeAPayer !== groupe && (
                <button
                  onClick={() => setGroupeAPayer(groupe)}
                  disabled={total <= 0}
                  style={{
                    flex: "1 1 100%", padding: "11px 18px", borderRadius: 12, border: "none", fontSize: 14, fontWeight: 700,
                    background: total > 0 ? "var(--accent)" : "var(--surface-alt)", color: total > 0 ? "#221f18" : "var(--text-muted)",
                    cursor: total > 0 ? "pointer" : "not-allowed",
                  }}
                >
                  Payer {infoGroupe(groupe).titre}{infoGroupe(groupe).precision ? ` (${infoGroupe(groupe).precision})` : ""}
                </button>
              )}
            </div>

            {groupeAPayer === groupe && (
              <FormulaireReferenceRemise
                enCours={enCours}
                comptesBanque={comptesBanque}
                onConfirmer={(infos) => payerGroupe(groupe, infos)}
                onAnnuler={() => setGroupeAPayer(null)}
              />
            )}
          </div>
        );
      })}

      <HistoriqueRemises historique={historique} />
    </div>
  );
}

// Remises déjà payées, la plus récente d'abord : date du paiement,
// organisme, montant, comptes, compte de banque, référence, qui l'a
// inscrite et quand (lib/remisesGouvernementales.js).
function HistoriqueRemises({ historique }) {
  const [ouverte, setOuverte] = useState(null);
  const [toutes, setToutes] = useState(false);
  const visibles = toutes ? historique : historique.slice(0, 10);

  return (
    <div style={stylePanneau}>
      <TitrePanneau
        icone="horloge" teinte={TEINTES.bleu} titre="Remises payées"
        sousTitre={historique.length ? "Date du paiement, montant, compte de banque, référence et qui l'a inscrite" : "Aucune remise payée pour l'instant"}
        droite={<Link href="/gerant/comptabilite/journal" style={{ fontSize: 12, color: "var(--text-muted)" }}>Journal</Link>}
      />
      {visibles.map((r, i) => {
        const estOuverte = ouverte === r.id;
        return (
          <div key={r.id} style={{ borderTop: i === 0 ? "none" : "1px solid var(--border)", padding: "10px 4px" }}>
            <button
              onClick={() => setOuverte(estOuverte ? null : r.id)}
              aria-expanded={estOuverte}
              style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "flex-start", width: "100%" }}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{r.titre}</span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>
                  Payée le {dateLongue(r.date)}
                  {r.banque ? ` · ${r.banque.numero} ${r.banque.nom}` : ""}
                  {r.reference ? ` · réf. ${r.reference}` : ""}
                </span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>
                  Inscrite {r.creePar ? `par ${r.creePar} ` : ""}le {dateHeure(r.creeLe)} · {r.numero}
                </span>
              </span>
              <span style={{ fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(r.total)}</span>
            </button>
            {estOuverte && (
              <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 10, background: "var(--bg)", fontSize: 12.5 }}>
                {r.comptes.map((c) => (
                  <div key={c.numero} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "3px 0" }}>
                    <span>{c.numero} · {c.nom}</span>
                    <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{argent(c.montant)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {historique.length > 10 && (
        <button onClick={() => setToutes(!toutes)} style={{ marginTop: 8, padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
          {toutes ? "Voir moins" : `Voir les ${historique.length} dernières`}
        </button>
      )}
    </div>
  );
}

function FormulaireReferenceRemise({ enCours, comptesBanque, onConfirmer, onAnnuler }) {
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(jourQuebec());
  const [compteBanque, setCompteBanque] = useState(comptesBanque[0]?.numero || "1000");
  const champ = { padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 14 };
  const etiquette = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "var(--text-muted)", flex: "1 1 180px" };

  return (
    <div style={{ background: "var(--bg)", border: "1px solid var(--accent)", borderRadius: 12, padding: 12, marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label style={etiquette}>
          Date du paiement
          <input type="date" value={date} max={jourQuebec()} onChange={(e) => setDate(e.target.value)} style={champ} />
        </label>
        <label style={etiquette}>
          Payé depuis le compte
          <select value={compteBanque} onChange={(e) => setCompteBanque(e.target.value)} style={champ}>
            {comptesBanque.map((c) => <option key={c.numero} value={c.numero}>{c.numero} · {c.nom}</option>)}
          </select>
        </label>
      </div>
      <input
        placeholder="No de chèque ou de transaction (optionnel)" value={reference}
        onChange={(e) => setReference(e.target.value)}
        style={champ}
        autoFocus
      />
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={() => onConfirmer({ reference, date, compteBanque })} disabled={enCours || !date} style={{ flex: 1, padding: 11, borderRadius: 10, fontSize: 14, fontWeight: 700, border: "none", background: "var(--success)", color: "#fff", cursor: "pointer" }}>
          {enCours ? "…" : "✓ Confirmer le paiement"}
        </button>
        <button onClick={onAnnuler} style={{ flex: 1, padding: 11, borderRadius: 10, fontSize: 14, fontWeight: 700, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-muted)", cursor: "pointer" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}
