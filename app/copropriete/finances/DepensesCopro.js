"use client";

// Charges → Dépenses : les dépenses du syndicat (assurances, électricité des
// parties communes, déneigement, ménage, gestion…) et les factures des bons
// de travail de l'exercice, comparées au budget — charges courantes d'un
// côté, fonds de prévoyance de l'autre (bilanExercice, lib/coproprieteCalculs.js).

import { useState } from "react";
import Link from "next/link";
import { BoutonPlein } from "../../components/StyleSection";
import { argent, libelle, dateLisible, dateCourte, POSTES_COPRO, posteTravail, bilanExercice, usageBudget, seulGroupe, soldeFonds, FONDS_COPRO } from "@/lib/coproprieteCalculs";
import { Section, Formulaire, BoutonTexte, BoutonSupprimer, Vide, valeursDe, aujourdhui, champStyle, Statistique } from "../ui";

const STATUT_FACTURE = { IMPAYEE: { texte: "À payer", couleur: "var(--danger)" }, PAYEE: { texte: "Payée", couleur: "var(--success)" } };
const COULEUR_USAGE = { OK: "var(--success)", ATTENTION: "#D98A2B", DEPASSE: "var(--danger)" };

function champsDepense({ batiments, fournisseurs, creation }) {
  return [
    { nom: "date", label: "Date", type: "date" },
    { nom: "poste", label: "Poste", type: "choix", options: POSTES_COPRO, defaut: "REPARATIONS" },
    ...(batiments.length > 1 ? [{ nom: "batimentId", label: "Bâtiment", type: "choix", vide: "— toute la copropriété —", options: batiments.map((b) => ({ code: b.id, label: b.nom })) }] : []),
    { nom: "montant", label: "Montant ($), taxes incluses", type: "argent" },
    // TPS et TVQ comprises (facultatif : assurances, taxes n'en ont pas) — lib/taxesTravaux.js
    { nom: "tps", label: "dont TPS (facultatif)", type: "argent" },
    { nom: "tvq", label: "dont TVQ (facultatif)", type: "argent" },
    ...(fournisseurs ? [{ nom: "fournisseurId", label: "Fournisseur (comptes à payer)", type: "fournisseur", vide: "— selon « Payé à » —", options: fournisseurs.map((f) => ({ code: f.id, label: f.nom })) }] : []),
    { nom: "payeA", label: fournisseurs ? "Payé à (nouveau fournisseur)" : "Payé à" },
    { nom: "reference", label: "Référence (facture, chèque…)" },
    { nom: "description", label: "Description", pleineLargeur: true },
    ...(fournisseurs && creation ? [{ nom: "payee", label: "Déjà payée : la facture est inscrite payée aux comptes à payer (sinon, elle attend d'y être payée)", type: "case" }] : []),
  ];
}

// Jauge dépensé / budget
// couleurFixe : un fonds (il peut payer plus que la contribution de l'année,
// à même son solde accumulé) — pas de vert, ambre ni rouge
function Jauge({ titre, depense, budget, note, couleurFixe }) {
  const u = usageBudget(depense, budget);
  const couleur = couleurFixe || COULEUR_USAGE[u.etat] || "var(--accent)";
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5, flexWrap: "wrap" }}>
        <strong>{titre}</strong>
        <span style={{ whiteSpace: "nowrap" }}>
          <strong style={{ color: u.etat === "DEPASSE" && !couleurFixe ? "var(--danger)" : undefined }}>{argent(depense)}</strong>
          <span style={{ color: "var(--text-muted)" }}> {budget > 0 ? `sur ${argent(budget)} · ${String(u.pourcent).replace(".", ",")} %` : "· aucun budget"}</span>
        </span>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: "var(--surface-alt)", marginTop: 5, overflow: "hidden" }}>
        <div style={{ height: 8, borderRadius: 4, width: `${budget > 0 ? Math.min(100, (depense / budget) * 100) : 0}%`, background: couleur }} />
      </div>
      {note && <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>{note}</div>}
    </div>
  );
}

export default function DepensesCopro({ budgets, unites, batiments, depenses, travaux, fournisseurs, statuts = {}, statutsTravaux = {}, mouvementsFonds = [], cotisationsMois = [] }) {
  const courante = Number(aujourdhui().slice(0, 4));
  const annees = [...new Set([courante, ...budgets.map((b) => b.annee)])].filter((a) => a >= courante - 6 && a <= courante + 1).sort((a, b) => b - a);
  const [annee, setAnnee] = useState(courante);
  const seul = seulGroupe(unites);
  const [batimentId, setBatimentId] = useState("");
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(null);
  // Poste choisi dans « Par poste » : la liste ne montre que lui
  const [poste, setPoste] = useState("");
  const [tout, setTout] = useState(false);
  const nomBatiment = Object.fromEntries(batiments.map((b) => [b.id, b.nom]));
  const champs = champsDepense({ batiments, fournisseurs });
  const champsCreation = champsDepense({ batiments, fournisseurs, creation: true });

  const b = bilanExercice({ budgets, depenses, travaux, annee, batimentId: batimentId || null, seul });
  // Solde accumulé de chaque fonds aujourd'hui (onglet Fonds)
  const soldes = Object.fromEntries(FONDS_COPRO.map((x) => [x.code, soldeFonds({ fonds: x.code, budgets, cotisations: cotisationsMois, mouvements: mouvementsFonds, depenses, travaux, batimentId: batimentId || null, seul })]));
  const noteFonds = (code, quoi) => `${quoi} dans l'exercice, par rapport à sa contribution. Solde accumulé du fonds aujourd'hui : ${soldes[code].sansDepart.length ? "solde de départ à inscrire (onglet Fonds)" : argent(soldes[code].solde)}.`;
  const lignes = [
    ...b.depenses.filter((d) => !poste || d.poste === poste).map((d) => ({ genre: "depense", date: d.date, d })),
    ...b.travaux.filter((t) => !poste || posteTravail(t) === poste).map((t) => ({ genre: "travail", date: t.date, t })),
  ].sort((x, y) => new Date(y.date) - new Date(x.date));
  const LIMITE = 30;
  const visibles = tout ? lignes : lignes.slice(0, LIMITE);
  const totalListe = lignes.reduce((s, l) => s + (l.genre === "travail" ? l.t.coutReel : l.d.montant), 0);
  const exercice = b.debut.endsWith("-01") ? String(annee) : `${annee}-${annee + 1}`;

  function exporter() {
    const echapper = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const csv = [["Date", "Bâtiment", "Poste", "Description", "Payé à", "Référence", "Montant"].join(";"),
      ...lignes.map(({ genre, d, t }) => (genre === "depense"
        ? [dateCourte(d.date), nomBatiment[d.batimentId] || "Toute la copropriété", libelle(POSTES_COPRO, d.poste), d.description, d.payeA, d.reference, String(d.montant).replace(".", ",")]
        : [dateCourte(t.date), nomBatiment[t.batimentId] || "Toute la copropriété", libelle(POSTES_COPRO, posteTravail(t)), `Bon de travail ${t.numero} — ${t.titre}`, t.fournisseur, t.numeroFacture, String(t.coutReel).replace(".", ",")]
      ).map(echapper).join(";"))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `depenses-copropriete-${annee}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const max = b.parPoste[0]?.montant || 0;
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouvelle dépense"}</BoutonPlein>
        <select value={annee} onChange={(e) => { setAnnee(Number(e.target.value)); setPoste(""); setTout(false); }} style={{ ...champStyle, width: "auto", marginBottom: 0 }} aria-label="Exercice">
          {annees.map((a) => <option key={a} value={a}>Exercice {a}</option>)}
        </select>
        {!seul && batiments.length > 1 && (
          <select value={batimentId} onChange={(e) => { setBatimentId(e.target.value); setPoste(""); setTout(false); }} style={{ ...champStyle, width: "auto", maxWidth: "100%", marginBottom: 0 }} aria-label="Bâtiment">
            <option value="">🏙️ Toute la copropriété</option>
            {batiments.map((x) => <option key={x.id} value={x.id}>🏢 {x.nom}</option>)}
          </select>
        )}
      </div>
      {formulaire && (
        <Formulaire champs={champsCreation} initial={{ date: aujourdhui(), ...(batimentId ? { batimentId } : {}) }} url="/api/copropriete/depenses" bouton="Ajouter la dépense" onFini={() => setFormulaire(false)} />
      )}
      {edition && (
        <Formulaire key={edition.id} champs={champs} initial={valeursDe(edition, champs)} url={`/api/copropriete/depenses/${edition.id}`} methode="PATCH" bouton="Enregistrer la dépense" onFini={() => setEdition(null)} />
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(b.total)} label={`Dépensé — exercice ${exercice}`} />
        <Statistique valeur={argent(b.courantes)} label="Charges courantes" teinte={COULEUR_USAGE[usageBudget(b.courantes, b.budget.charges).etat]} />
        <Statistique valeur={argent(b.prevoyance + b.autoAssurance)} label="Payé par les fonds" note={b.autoAssurance ? `prévoyance ${argent(b.prevoyance)} · autoassurance ${argent(b.autoAssurance)}` : null} teinte="#5B8FD1" />
      </div>

      <Section titre={`Budget et réel — exercice ${exercice}`}>
        {!b.budget.existe && <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 10px" }}>Aucun budget pour cet exercice{batimentId ? ` (${nomBatiment[batimentId]})` : ""} : ajoute-le dans l'onglet Budget pour suivre l'écart.</p>}
        <Jauge titre="Charges courantes" depense={b.courantes} budget={b.budget.charges} note="Dépenses d'opération et bons de travail, hors fonds de prévoyance et d'autoassurance." />
        <Jauge titre="Fonds de prévoyance" depense={b.prevoyance} budget={b.budget.prevoyance} couleurFixe={FONDS_COPRO[0].couleur} note={noteFonds("PREVOYANCE", "Payé par le fonds")} />
        <Jauge titre="Fonds d'autoassurance" depense={b.autoAssurance} budget={b.budget.autoAssurance} couleurFixe={FONDS_COPRO[1].couleur} note={noteFonds("AUTOASSURANCE", "Franchises payées par le fonds")} />
        {b.communes > 0 && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: 0 }}>Dépenses communes à toute la copropriété (sans bâtiment) : {argent(b.communes)} — dans « Toute la copropriété ».</p>}
      </Section>

      <Section titre="Par poste" droite={poste && <BoutonTexte onClick={() => setPoste("")}>Tous les postes</BoutonTexte>}>
        {b.parPoste.length > 1 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 8px" }}>Un clic sur un poste ne montre que ses dépenses dans la liste.</p>}
        {b.parPoste.length === 0 ? <Vide>Aucune dépense pour cet exercice.</Vide> : b.parPoste.map((p) => (
          <div
            key={p.code} role="button" tabIndex={0} aria-pressed={poste === p.code}
            onClick={() => { setPoste((x) => (x === p.code ? "" : p.code)); setTout(false); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPoste((x) => (x === p.code ? "" : p.code)); } }}
            style={{ marginBottom: 8, cursor: "pointer", opacity: poste && poste !== p.code ? 0.45 : 1, fontWeight: poste === p.code ? 700 : undefined }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
              <span style={{ minWidth: 0 }}>{p.label}</span>
              <span style={{ fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0 }}>{argent(p.montant)} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>· {Math.round((p.montant / b.total) * 100)} %</span></span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: "var(--surface-alt)", marginTop: 4 }}>
              <div style={{ height: 6, borderRadius: 3, width: `${(p.montant / max) * 100}%`, background: p.code === "PREVOYANCE" ? "#5B8FD1" : p.code === "AUTOASSURANCE" ? "#7A55B8" : "var(--accent)" }} />
            </div>
          </div>
        ))}
      </Section>

      <Section titre={`${poste ? libelle(POSTES_COPRO, poste) : "Dépenses"} — ${argent(totalListe)}`} droite={lignes.length > 0 && <BoutonTexte onClick={exporter}>⬇️ Exporter (CSV)</BoutonTexte>}>
        {lignes.length === 0 ? <Vide>Aucune dépense. Les factures des bons de travail s'ajoutent ici toutes seules dès qu'elles sont inscrites.</Vide> : visibles.map(({ genre, d, t }) => {
          const travail = genre === "travail";
          const statut = travail ? statutsTravaux[t.id] : statuts[d.id];
          const detail = travail
            ? [dateLisible(t.date), nomBatiment[t.batimentId], t.fournisseur && `${t.fournisseur}${t.numeroFacture ? ` · facture ${t.numeroFacture}` : ""}`, t.statut !== "TERMINE" && "travaux en cours"]
            : [dateLisible(d.date), nomBatiment[d.batimentId], d.payeA && `${d.payeA}${d.reference ? ` · ${d.reference}` : ""}`];
          return (
            <div key={`${genre}-${(travail ? t : d).id}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--border)", flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {travail ? `🛠️ Bon ${t.numero} — ${t.titre}` : d.description || libelle(POSTES_COPRO, d.poste)}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{libelle(POSTES_COPRO, travail ? posteTravail(t) : d.poste)} · {detail.filter(Boolean).join(" · ")}</div>
                <div style={{ marginTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {travail ? (
                    <Link href={`/copropriete/travaux/${t.id}`} style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>Voir le bon de travail</Link>
                  ) : (
                    <>
                      <BoutonTexte onClick={() => { setEdition(d); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Modifier</BoutonTexte>
                      <BoutonSupprimer url={`/api/copropriete/depenses/${d.id}`} confirmation={`Supprimer la dépense de ${argent(d.montant)} ?`}>✕ Retirer</BoutonSupprimer>
                    </>
                  )}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 15, fontVariantNumeric: "tabular-nums" }}>{argent(travail ? t.coutReel : d.montant)}</div>
                {STATUT_FACTURE[statut] && <div style={{ fontSize: 12, fontWeight: 700, color: STATUT_FACTURE[statut].couleur }}>{STATUT_FACTURE[statut].texte}</div>}
              </div>
            </div>
          );
        })}
        {lignes.length > visibles.length && (
          <div style={{ marginTop: 10 }}><BoutonTexte onClick={() => setTout(true)}>Afficher les {lignes.length - visibles.length} autres</BoutonTexte></div>
        )}
      </Section>
    </>
  );
}
