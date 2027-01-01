"use client";

// Le budget d'un exercice à créer : d'après le réel ou le budget de l'an passé,
// avec une hausse, ou vide.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { NOMS_MOIS } from "@/lib/comptaVisuel";
import { Case, Champ, Icone, Section, envoyer } from "../../../components/PiecesPage";

export default function CreerBudget({ annee, nom, moisDebut, avecBudgetPrecedent, avecReelPrecedent, modules, outils: { agir, occupe } }) {
  const [relier, setRelier] = useState(() => Object.fromEntries(modules.map((m) => [m.champ, true])));
  const [depart, setDepart] = useState(avecReelPrecedent ? "reel" : avecBudgetPrecedent ? "budget" : "vide");
  const [hausse, setHausse] = useState("3"), [debut, setDebut] = useState(String(moisDebut));
  const choix = [["reel", "tendance", "Comme l'an passé", "Tes vrais chiffres, mois par mois", avecReelPrecedent], ["budget", "document", "Le budget de l'an passé", "Repris avec ta hausse", avecBudgetPrecedent], ["vide", "crayon", "Budget vide", "Compte par compte", true]];
  const creer = () => agir("creer", () => envoyer("/api/comptabilite/budgets", "POST", { annee, depart, hausse: Number(String(hausse).replace(",", ".")) || 0, moisDebut: Number(debut), ...relier }), `Budget ${nom} créé. Ajuste-le, puis adopte-le.`);
  return (
    <Section icone="plus" titre={`Créer le budget ${nom}`} sous="Un montant par compte et par mois. Tout se change ensuite.">
      <div className="cpt-choix" role="group" aria-label="Partir de">{choix.map(([cle, icone, titre, detail, offert]) => <button key={cle} type="button" aria-pressed={depart === cle} disabled={!offert} onClick={() => setDepart(cle)}><Icone nom={icone} taille={20} /><b>{titre}</b><small>{offert ? detail : "Rien à reprendre"}</small></button>)}</div>
      <div className="abo-champs deux">
        {depart !== "vide" && <Champ label="Hausse (%)"><input className="champ" inputMode="decimal" value={hausse} onChange={(e) => setHausse(e.target.value)} /></Champ>}
        {!avecBudgetPrecedent && <Champ label="Ton année commence en"><select className="champ" value={debut} onChange={(e) => setDebut(e.target.value)}>{NOMS_MOIS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Champ>}
      </div>
      {modules.map((m) => <Case key={m.cle} coche={relier[m.champ]} onChange={(v) => setRelier({ ...relier, [m.champ]: v })} aide={m.budgets ? pluriel(m.budgets, "budget") : "Aucun budget là encore"}>Reprendre le budget {TEXTES_MODULES[m.cle].de}</Case>)}
      <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={creer}>{occupe === "creer" ? "Un instant…" : `Créer le budget ${nom}`}</button></div>
    </Section>
  );
}

// Les modules dont le budget peut alimenter le budget comptable
export const TEXTES_MODULES = {
  copro: { nom: "Copropriété", de: "de la Copropriété", delier: "les comptes du syndicat", lien: "/copropriete/finances", ou: "Copropriété, Charges, Budget", quoi: "Les cotisations et les dépenses du syndicat suivent le budget de la Copropriété." },
  immo: { nom: "Immobilier", de: "de l'Immobilier", delier: "les comptes des immeubles", lien: "/immobilier/budget", ou: "Immobilier, Budget", quoi: "Les loyers prévus et les dépenses des immeubles suivent le budget de l'Immobilier. Les travaux majeurs n'y sont pas." },
};
