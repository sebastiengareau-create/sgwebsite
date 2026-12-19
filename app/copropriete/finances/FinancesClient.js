"use client";

import { useState } from "react";
import Link from "next/link";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import ComptesARecevoir from "./ComptesARecevoir";
import DepensesCopro from "./DepensesCopro";
import FondsCopro from "./FondsCopro";
import { TableauPrevision, EditeurPostes } from "./PrevisionReel";
import { BoutonPlein } from "../../components/StyleSection";
import {
  argent, pourcent, libelle, dateLisible, repartitionBudget, bilanExercice, previsionReel, aDesPostes, totalPostes, totalBudget, prevoyanceSuffisante, budgetPourPeriode, budgetsDuGroupe, budgetDuGroupe, groupesRepartition, seulGroupe, periodeLisible, nomsProprietaires, TYPES_CHARGE,
} from "@/lib/coproprieteCalculs";
import {
  NavCopro, Section, Formulaire, Onglets, ChoixPuces, BoutonTexte, BoutonSupprimer, Vide, Tableau, cellule, celluleDroite, valeursDe, aujourdhui, useApi, Erreur, champStyle,
} from "../ui";

const ONGLETS = [
  { code: "BUDGET", label: "Budget" },
  { code: "COTISATIONS", label: "Cotisations" },
  { code: "SOLDES", label: "Comptes à recevoir" },
  { code: "DEPENSES", label: "Dépenses" },
  { code: "FONDS", label: "Fonds" },
];

const champsBudget = [
  { nom: "annee", label: "Exercice (année de début)", type: "nombre" },
  { nom: "moisDebut", label: "Premier mois de l'exercice", type: "choix", defaut: "1", options: Array.from({ length: 12 }, (_, i) => ({ code: String(i + 1), label: new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 15))) })) },
  { nom: "chargesCourantes", label: "Charges courantes ($ / an)", type: "argent" },
  { nom: "fondsPrevoyance", label: "Fonds de prévoyance ($ / an)", type: "argent" },
  { nom: "fondsAutoAssurance", label: "Fonds d'autoassurance ($ / an)", type: "argent" },
  { nom: "adopteLe", label: "Adopté le", type: "date" },
  { nom: "notes", label: "Notes", type: "long", lignes: 2 },
];

export default function FinancesClient({ budgets, unites, comptes, cotisations, paiements, batiments = [], duMois = {}, periode, ongletInitial, compta, courriel = false, depenses = [], travaux = [], fournisseurs = null, statuts = {}, statutsTravaux = {}, mouvementsFonds = [], cotisationsMois = [], derniersAvis = {}, interac = null, interacActif = false, prelevements = null, prelevementActif = false }) {
  const [onglet, setOnglet] = useState(ONGLETS.some((o) => o.code === ongletInitial) ? ongletInitial : "BUDGET");
  return (
    <div className="conteneur-page">
      <BandeauCopro icone="💰" titre="Charges communes" sousTitre="Budget annuel, répartition selon les quotes-parts, cotisations, paiements et dépenses du syndicat." />
      <NavCopro actif="/copropriete/finances" />
      {compta && (
        <p style={{ margin: "-6px 0 12px", fontSize: 13.5 }}>
          <Link href="/copropriete/comptabilite" style={{ fontWeight: 700, color: "var(--accent)" }}>📚 Reliée à la comptabilité</Link>
          <span style={{ color: "var(--text-muted)" }}> — cotisations, paiements, dépenses et travaux vont aux livres du syndicat ; le budget alimente aussi le </span>
          <Link href="/gerant/comptabilite/budget" style={{ fontWeight: 700, color: "var(--accent)" }}>budget comptable</Link>
          <span style={{ color: "var(--text-muted)" }}>.</span>
        </p>
      )}
      <Onglets options={ONGLETS} valeur={onglet} onChange={setOnglet} />
      {onglet === "BUDGET" && <Budgets budgets={budgets} unites={unites} batiments={batiments} depenses={depenses} travaux={travaux} />}
      {onglet === "COTISATIONS" && <Cotisations budgets={budgets} unites={unites} batiments={batiments} cotisations={cotisations} />}
      {onglet === "FONDS" && <FondsCopro budgets={budgets} unites={unites} batiments={batiments} depenses={depenses} travaux={travaux} mouvements={mouvementsFonds} cotisations={cotisationsMois} />}
      {onglet === "DEPENSES" && <DepensesCopro budgets={budgets} unites={unites} batiments={batiments} depenses={depenses} travaux={travaux} fournisseurs={fournisseurs} statuts={statuts} statutsTravaux={statutsTravaux} mouvementsFonds={mouvementsFonds} cotisationsMois={cotisationsMois} />}
      {onglet === "SOLDES" && <ComptesARecevoir unites={unites} comptes={comptes} paiements={paiements} duMois={duMois} periode={periode} courriel={courriel} derniersAvis={derniersAvis} interac={interac} interacActif={interacActif} prelevements={prelevements} prelevementActif={prelevementActif} />}
    </div>
  );
}

// Un budget par bâtiment : les quotes-parts font 100 % dans chaque bâtiment
// (lib/coproprieteCalculs.js, groupesRepartition) ; un immeuble seul garde
// un seul budget, celui de la copropriété
function Budgets({ budgets, unites, batiments, depenses, travaux }) {
  const groupes = groupesRepartition(unites, batiments);
  const seul = seulGroupe(unites);
  const [groupeId, setGroupeId] = useState(groupes[0]?.batimentId ?? null);
  const groupe = groupes.find((g) => g.batimentId === groupeId) || groupes[0] || { batimentId: null, nom: null, unites: [] };
  // Nouveau budget : celui du bâtiment, ou celui de la copropriété entière pour un immeuble seul
  return (
    <>
      {groupes.length > 1 && (
        <>
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>Chaque bâtiment a son budget, réparti entre ses unités selon leurs quotes-parts (100 % par bâtiment).</p>
          <ChoixPuces label="Bâtiment" options={groupes.map((g) => ({ code: g.batimentId || "", label: `🏢 ${g.nom || "Sans bâtiment"}` }))} valeur={groupe.batimentId || ""} onChange={(v) => setGroupeId(v || null)} />
        </>
      )}
      <BudgetsDuGroupe
        key={groupe.batimentId || "copro"}
        budgets={budgetsDuGroupe(budgets, groupe.batimentId, seul)} unites={groupe.unites}
        batimentId={seul ? null : groupe.batimentId} nom={groupes.length > 1 ? groupe.nom : null}
        depenses={depenses} travaux={travaux} seul={seul}
      />
    </>
  );
}

function BudgetsDuGroupe({ budgets, unites, batimentId, nom, depenses = [], travaux = [], seul = true }) {
  const enVigueur = budgetPourPeriode(budgets, aujourdhui().slice(0, 7));
  const [choisi, setChoisi] = useState(enVigueur?.id || budgets[0]?.id || null);
  const [formulaire, setFormulaire] = useState(false);
  const [edition, setEdition] = useState(false);
  const budget = budgets.find((b) => b.id === choisi);
  const anneeSuivante = (Math.max(0, ...budgets.map((b) => b.annee)) || Number(aujourdhui().slice(0, 4)) - 1) + 1;
  // Une fois les postes remplis, les charges courantes en sont la somme : pas de case à part
  const parPostes = aDesPostes(budget);
  const champsEdition = parPostes ? champsBudget.filter((c) => c.nom !== "chargesCourantes") : champsBudget;
  const precedent = budgets[0];
  const nouveauParPostes = aDesPostes(precedent);
  return (
    <>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
        <BoutonPlein icone={formulaire ? null : "plus"} onClick={() => setFormulaire((v) => !v)}>{formulaire ? "Annuler" : "Nouveau budget"}</BoutonPlein>
        {budgets.length > 0 && (
          <select value={choisi || ""} onChange={(e) => { setChoisi(e.target.value); setEdition(false); }} style={{ ...champStyle, width: "auto", marginBottom: 0 }}>
            {budgets.map((b) => <option key={b.id} value={b.id}>Exercice {b.annee}{b.id === enVigueur?.id ? " (en vigueur)" : ""}</option>)}
          </select>
        )}
      </div>
      {formulaire && (
        <Formulaire
          champs={nouveauParPostes ? champsBudget.filter((c) => c.nom !== "chargesCourantes") : champsBudget}
          initial={precedent ? { ...valeursDe(precedent, champsBudget), annee: String(anneeSuivante), adopteLe: "", notes: "" } : { annee: String(anneeSuivante) }}
          extra={{ batimentId, ...(nouveauParPostes ? { postes: precedent.postes } : {}) }}
          url="/api/copropriete/budgets" bouton={nom ? `Ajouter le budget de ${nom}` : "Ajouter le budget"} onFini={(d) => { setFormulaire(false); setChoisi(d.id); }}
        >
          {nouveauParPostes && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>Les postes de l'exercice {precedent.annee} sont repris ({argent(totalPostes(precedent.postes))} de charges courantes) : ajuste-les ensuite dans « Budget par poste ».</p>}
        </Formulaire>
      )}
      {!budget ? <Vide>Aucun budget{nom ? ` pour ${nom}` : ""}. Ajoute celui de l'exercice adopté en assemblée : il sera réparti entre les unités{nom ? " du bâtiment" : ""} selon leur quote-part.</Vide> : (
        <>
          <Section titre={`Budget ${budget.annee}${budget.moisDebut !== 1 ? `-${budget.annee + 1}` : ""}${nom ? ` — ${nom}` : ""}`} droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
            {edition ? (
              <>
                <Formulaire key={budget.id} cadre={false} champs={champsEdition} initial={valeursDe(budget, champsEdition)} url={`/api/copropriete/budgets/${budget.id}`} methode="PATCH" onFini={() => setEdition(false)} />
                <div style={{ marginTop: 10 }}><BoutonSupprimer url={`/api/copropriete/budgets/${budget.id}`} confirmation={`Supprimer le budget ${budget.annee} ? Les cotisations déjà générées restent.`} onFini={() => setChoisi(null)}>Supprimer ce budget</BoutonSupprimer></div>
              </>
            ) : (
              <>
                <div className="ligne-info"><span>Charges courantes{parPostes && <span style={{ color: "var(--text-muted)", fontSize: 12 }}> (somme des postes)</span>}</span><span>{argent(budget.chargesCourantes)}</span></div>
                <div className="ligne-info"><span>Fonds de prévoyance</span><span>{argent(budget.fondsPrevoyance)}{budget.chargesCourantes > 0 && <span style={{ color: "var(--text-muted)", fontSize: 12 }}> ({pourcent((budget.fondsPrevoyance / budget.chargesCourantes) * 100, 1)} des charges)</span>}</span></div>
                {budget.fondsAutoAssurance > 0 && <div className="ligne-info"><span>Fonds d'autoassurance</span><span>{argent(budget.fondsAutoAssurance)}</span></div>}
                <div className="ligne-info" style={{ fontWeight: 700 }}><span>Total annuel</span><span>{argent(totalBudget(budget))}</span></div>
                <div className="ligne-info"><span>Par mois</span><span>{argent(totalBudget(budget) / 12)}</span></div>
                {budget.adopteLe && <div className="ligne-info"><span>Adopté le</span><span>{dateLisible(budget.adopteLe)}</span></div>}
                {!prevoyanceSuffisante(budget) && (
                  <p style={{ fontSize: 12.5, color: "var(--danger)", margin: "8px 0 0" }}>⚠️ La contribution au fonds de prévoyance est sous 5 % des charges courantes, le minimum du Code civil (art. 1071), à moins que l'étude du fonds n'en exige davantage.</p>
                )}
                {budget.notes && <p style={{ fontSize: 13, whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{budget.notes}</p>}
              </>
            )}
          </Section>
          <BudgetParPoste key={budget.id} budget={budget} batimentId={batimentId} depenses={depenses} travaux={travaux} seul={seul} />
          <Repartition budget={budget} unites={unites} />
        </>
      )}
    </>
  );
}

// Prévisions par poste du budget et réel de son exercice (previsionReel)
function BudgetParPoste({ budget, batimentId, depenses, travaux, seul }) {
  const [edition, setEdition] = useState(false);
  const lieu = { depenses, travaux, batimentId: batimentId || null, seul };
  const bilan = bilanExercice({ budgets: [budget], annee: budget.annee, ...lieu });
  const pr = previsionReel(bilan, aujourdhui());
  // Réel de l'exercice précédent, même lieu et même mois de début
  const precedent = bilanExercice({ budgets: [{ ...budget, annee: budget.annee - 1 }], annee: budget.annee - 1, ...lieu }).reelParPoste;
  const parPostes = aDesPostes(budget);
  return (
    <Section titre="Budget par poste — prévu et réel" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : parPostes ? "Modifier les postes" : "Répartir par poste"}</BoutonTexte>}>
      {edition ? <EditeurPostes budget={budget} reelPrecedent={precedent} onFini={() => setEdition(false)} /> : (
        <>
          {!parPostes && <p style={{ fontSize: 13, margin: "0 0 10px" }}>Les charges courantes sont saisies d'un bloc. <BoutonTexte onClick={() => setEdition(true)}>Répartis-les par poste</BoutonTexte> (assurances, électricité, déneigement…) pour suivre la prévision et le réel de chacun.</p>}
          <TableauPrevision pr={pr} />
          {bilan.communes > 0 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>Dépenses communes à toute la copropriété (sans bâtiment), hors de ce budget : {argent(bilan.communes)}.</p>}
        </>
      )}
    </Section>
  );
}

function Repartition({ budget, unites }) {
  const r = repartitionBudget(budget, unites);
  const avecAuto = budget.fondsAutoAssurance > 0;
  return (
    <Section titre="Répartition des charges communes">
      {r.ecartQp && <p style={{ fontSize: 12.5, color: "var(--danger)", margin: "0 0 8px" }}>⚠️ Les quotes-parts totalisent {pourcent(r.totalQp)} au lieu de 100 % : la répartition est faite au prorata, vérifie les quotes-parts des unités.</p>}
      {unites.length === 0 ? <Vide>Aucune unité.</Vide> : (
        <Tableau entetes={["Unité", "Propriétaires", "Quote-part", "Charges", "Prévoyance", ...(avecAuto ? ["Autoassurance"] : []), "Annuel", "Mensuel"]} alignDroite={avecAuto ? [2, 3, 4, 5, 6, 7] : [2, 3, 4, 5, 6]}>
          {r.lignes.map((l) => {
            const u = unites.find((x) => x.id === l.uniteId);
            return (
              <tr key={l.uniteId}>
                <td style={cellule}><Link href={`/copropriete/unites/${l.uniteId}`} style={{ color: "var(--accent)", fontWeight: 700 }}>{l.numero}</Link></td>
                <td style={{ ...cellule, fontSize: 12.5 }}>{nomsProprietaires(u) || "—"}</td>
                <td style={celluleDroite}>{pourcent(l.quotePart)}</td>
                <td style={celluleDroite}>{argent(l.charges)}</td>
                <td style={celluleDroite}>{argent(l.prevoyance)}</td>
                {avecAuto && <td style={celluleDroite}>{argent(l.autoAssurance)}</td>}
                <td style={celluleDroite}>{argent(l.annuel)}</td>
                <td style={{ ...celluleDroite, fontWeight: 700 }}>{argent(l.mensuel)}</td>
              </tr>
            );
          })}
          <tr>
            <td style={{ ...cellule, fontWeight: 700 }} colSpan={2}>Total</td>
            <td style={{ ...celluleDroite, fontWeight: 700 }}>{pourcent(r.totalQp)}</td>
            <td style={celluleDroite}>{argent(r.lignes.reduce((s, l) => s + l.charges, 0))}</td>
            <td style={celluleDroite}>{argent(r.lignes.reduce((s, l) => s + l.prevoyance, 0))}</td>
            {avecAuto && <td style={celluleDroite}>{argent(r.lignes.reduce((s, l) => s + l.autoAssurance, 0))}</td>}
            <td style={{ ...celluleDroite, fontWeight: 700 }}>{argent(r.lignes.reduce((s, l) => s + l.annuel, 0))}</td>
            <td style={{ ...celluleDroite, fontWeight: 700 }}>{argent(r.lignes.reduce((s, l) => s + l.mensuel, 0))}</td>
          </tr>
        </Tableau>
      )}
    </Section>
  );
}

function Cotisations({ budgets, unites, batiments, cotisations }) {
  const [periode, setPeriode] = useState(aujourdhui().slice(0, 7));
  const [resultat, setResultat] = useState("");
  const { appeler, enCours, erreur } = useApi();
  const seul = seulGroupe(unites);
  // Budget de chaque bâtiment pour le mois choisi
  const parGroupe = groupesRepartition(unites, batiments).map((g) => ({ ...g, budget: budgetDuGroupe(budgets, periode, g.batimentId, seul) }));
  const sansGroupe = parGroupe.length === 0 ? [{ nom: null, budget: budgetPourPeriode(budgets, periode) }] : parGroupe;
  const periodes = [...new Set(cotisations.map((c) => c.periode))].sort().reverse();

  async function generer() {
    setResultat("");
    if (!window.confirm(`Générer les cotisations de ${periodeLisible(periode)} pour toutes les unités ?`)) return;
    const r = await appeler("/api/copropriete/charges", "POST", { generer: periode });
    if (r) {
      const texte = r.creees > 0 ? `${r.creees} cotisation${r.creees > 1 ? "s" : ""} ajoutée${r.creees > 1 ? "s" : ""} aux comptes des unités.` : "Rien à ajouter : chaque unité a déjà sa cotisation de ce mois.";
      setResultat(r.sansBudget?.length ? `${texte} Sans budget pour ce mois, donc sans cotisation : ${r.sansBudget.join(", ")}.` : texte);
    }
  }

  return (
    <>
      <Section titre="Générer les cotisations du mois">
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
          Ajoute au compte de chaque unité sa part mensuelle du budget de son bâtiment (quote-part × budget ÷ 12), plus les frais mensuels de ses stationnements et rangements. Une unité n'est jamais facturée deux fois pour le même mois.
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input type="month" value={periode} onChange={(e) => setPeriode(e.target.value)} style={{ ...champStyle, width: "auto", marginBottom: 0 }} />
          <button type="button" onClick={generer} disabled={enCours || !periode} className="bouton-3d" style={{ padding: "9px 16px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : "Générer"}</button>
        </div>
        {sansGroupe.map((g) => (
          <p key={g.batimentId || "copro"} style={{ fontSize: 12.5, margin: "8px 0 0", color: g.budget ? "var(--text-muted)" : "var(--danger)" }}>
            {g.nom && <strong>{g.nom} : </strong>}
            {g.budget ? `Budget ${g.budget.annee} : ${argent(totalBudget(g.budget) / 12)} à répartir ce mois-ci.` : "Aucun budget ne couvre ce mois."}
          </p>
        ))}
        {resultat && <p style={{ fontSize: 12.5, color: "var(--success)", margin: "8px 0 0" }}>{resultat}</p>}
        <Erreur texte={erreur} />
      </Section>
      <Section titre="Cotisations générées">
        {periodes.length === 0 ? <Vide>Aucune cotisation générée.</Vide> : (
          <Tableau entetes={["Mois", "Type", "Unités", "Total"]} alignDroite={[2, 3]}>
            {periodes.flatMap((p) => cotisations.filter((c) => c.periode === p).map((c) => (
              <tr key={`${p}-${c.type}`}>
                <td style={cellule}>{periodeLisible(p)}</td>
                <td style={cellule}>{libelle(TYPES_CHARGE, c.type)}</td>
                <td style={celluleDroite}>{c._count}</td>
                <td style={celluleDroite}>{argent(c._sum.montant)}</td>
              </tr>
            )))}
          </Tableau>
        )}
      </Section>
    </>
  );
}
