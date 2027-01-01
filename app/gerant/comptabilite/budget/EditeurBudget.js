"use client";

// Modifier le budget : chaque compte, ses 12 mois et son total. Un total tapé se
// répartit sur les mois, également ou comme l'an passé pour garder les saisons ;
// une hausse s'applique à tout le budget. Styles : .bud-grille, globals.css.

import { useMemo, useState } from "react";
import { argent } from "@/lib/format";
import { appliquerHausse, repartirEgal, repartirSelonProfil, zeros } from "@/lib/budgetCalculs";
import { lireMontant } from "../../../components/ChampArgent";
import { BarreEnregistrer, Champ, Refus, Section, envoyer } from "../../../components/PiecesPage";

const texte = (v) => (v ? String(Math.round(v * 100) / 100).replace(".", ",") : "");
const valeur = (t) => { const n = lireMontant(t); return Number.isFinite(n) ? n : 0; };
const somme = (l) => l.reduce((a, b) => a + b, 0), total = (mois) => Math.round(somme(mois.map(valeur)) * 100) / 100;

export default function EditeurBudget({ budget, relies = new Map(), comptes, precedent, exercice, onAnnuler, onEnregistre }) {
  const [valeurs, setValeurs] = useState(() => Object.fromEntries(comptes.map((c) => [c.id, (budget.lignes[c.id] || zeros()).map(texte)])));
  const [repartition, setRepartition] = useState("egal"), [hausse, setHausse] = useState("3"), [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");

  const totaux = useMemo(() => {
    const parType = { REVENU: zeros(), DEPENSE: zeros() };
    for (const c of comptes) (valeurs[c.id] || []).forEach((t, i) => { parType[c.type][i] += valeur(t); });
    return parType;
  }, [valeurs, comptes]);
  const net = totaux.REVENU.map((v, i) => v - totaux.DEPENSE[i]), avecPrecedent = Object.values(precedent).some((m) => m.some((v) => v !== 0));

  const changer = (id, i, t) => setValeurs((v) => ({ ...v, [id]: v[id].map((x, k) => (k === i ? t : x)) }));
  const remplir = (id, mois) => setValeurs((v) => ({ ...v, [id]: mois.map(texte) }));
  const repartir = (id, t) => remplir(id, repartition === "profil" ? repartirSelonProfil(valeur(t), precedent[id]) : repartirEgal(valeur(t)));
  const pourTous = (fn) => setValeurs((v) => Object.fromEntries(comptes.map((c) => [c.id, relies.has(c.id) ? v[c.id] : fn(c, v[c.id]).map(texte)])));

  async function enregistrer() {
    setOccupe(true); setRefus("");
    try { await envoyer(`/api/comptabilite/budgets/${budget.id}`, "PATCH", { lignes: Object.fromEntries(Object.entries(valeurs).map(([id, mois]) => [id, mois.map(valeur)])) }); onEnregistre(); } catch (e) { setRefus(e.message); setOccupe(false); }
  }
  const change = comptes.filter((c) => valeurs[c.id].some((t, i) => valeur(t) !== (budget.lignes[c.id]?.[i] || 0))).length;
  return (
    <Section icone="crayon" titre="Modifier le budget" sous="Tape un montant par mois, ou le total de l'année : il se répartit tout seul." droite={<button type="button" className="bon-bouton" onClick={onAnnuler}>Fermer</button>}>
      <div className="bud-outils">
        <Champ label="Un total se répartit"><select className="champ" value={repartition} onChange={(e) => setRepartition(e.target.value)}><option value="egal">Également sur 12 mois</option><option value="profil" disabled={!avecPrecedent}>Comme l&apos;an passé</option></select></Champ>
        <Champ label="Hausse (%)"><input className="champ" inputMode="decimal" value={hausse} onChange={(e) => setHausse(e.target.value)} /></Champ>
        <button type="button" className="bon-bouton" onClick={() => pourTous((c, mois) => appliquerHausse(mois.map(valeur), valeur(hausse)))}>Appliquer la hausse partout</button>
        {avecPrecedent && <button type="button" className="bon-bouton" onClick={() => pourTous((c) => appliquerHausse(precedent[c.id] || zeros(), valeur(hausse)).map((v) => Math.max(0, v)))}>Repartir de l&apos;an passé, + {hausse || 0} %</button>}
        <button type="button" className="bon-bouton" onClick={() => window.confirm("Effacer tous les montants du budget ?") && pourTous(() => zeros())}>Tout effacer</button>
      </div>
      <div className="bud-grille" role="region" aria-label="Budget par compte et par mois" tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Compte</th>{exercice.map((m) => <th key={m.cle} scope="col">{m.court}{m.mois === 1 && exercice[0].mois !== 1 ? ` ${m.annee}` : ""}</th>)}<th scope="col">Année</th><th scope="col">L&apos;an passé</th></tr></thead>
          {[["REVENU", "Revenus"], ["DEPENSE", "Dépenses"]].map(([type, titre]) => (
            <tbody key={type}>
              <tr className="genre"><th scope="rowgroup">{titre}</th><td colSpan={14} /></tr>
              {comptes.filter((c) => c.type === type).map((c) => {
                const mois = valeurs[c.id], tot = total(mois), an = somme(precedent[c.id] || []), relie = relies.get(c.id);
                return (
                  <tr key={c.id}>
                    <th scope="row"><em>{c.numero}</em>{c.nom}{!c.actif && " (inactif)"}{relie && <small>Se change dans {relie.ou}</small>}</th>
                    {mois.map((t, i) => <td key={i}><input className="champ" value={t} disabled={!!relie} inputMode="decimal" placeholder="0" aria-label={`${c.nom}, ${exercice[i].court}`} onChange={(e) => changer(c.id, i, e.target.value)} /></td>)}
                    <td><input key={tot} className="champ total" defaultValue={texte(tot)} disabled={!!relie} inputMode="decimal" placeholder="0" aria-label={`${c.nom}, total de l'année`} onBlur={(e) => valeur(e.target.value) !== tot && repartir(c.id, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} /></td>
                    <td className="passe">{an ? argent(an, 0) : ""}{!relie && an > 0 && <button type="button" title="Reprendre ses montants de l'an passé, mois par mois" onClick={() => remplir(c.id, precedent[c.id].map((v) => Math.max(0, Math.round(v))))}>Reprendre</button>}</td>
                  </tr>
                );
              })}
              <tr className="somme"><th scope="row">{titre}</th>{totaux[type].map((v, i) => <td key={i}>{argent(v, 0)}</td>)}<td>{argent(somme(totaux[type]), 0)}</td><td /></tr>
            </tbody>
          ))}
          <tfoot><tr className="somme"><th scope="row">Résultat prévu</th>{net.map((v, i) => <td key={i} className={v < 0 ? "perte" : undefined}>{argent(v, 0)}</td>)}<td className={somme(net) < 0 ? "perte" : undefined}>{argent(somme(net), 0)}</td><td /></tr></tfoot>
        </table>
      </div>
      <Refus texte={refus} />
      <BarreEnregistrer n={change} occupe={occupe} onEnregistrer={enregistrer} onAnnuler={onAnnuler} />
    </Section>
  );
}
