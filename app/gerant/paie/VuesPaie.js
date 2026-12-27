"use client";

// La liste de la Paie, de quatre façons : une paie à préparer (qui est payé),
// la paie affichée (ce qui est à vérifier d'abord), toutes les paies mois par
// mois, et l'année de chacun avec ses T4 et RL-1. Styles : .pai, globals.css.

import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { nombre } from "@/lib/format";
import {
  ETATS_PAIE, ORDRE_PAIES, comptees, deQui, ecartEnClair, etatPaie, etatPreparation, heuresPayees, jourVersement, moisCourt, moisDuVersement, partEmployeur, periodeCourte, rond, souciEnClair, totaliserPaies,
} from "@/lib/paieVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { quantieme } from "@/lib/quartsVisuel";
import { Icone } from "../../components/StyleSection";
import { Av } from "../feuilles-temps/MorceauxFeuilles";
import { Barre, Legende, M, VERT } from "./MorceauxPaie";

const somme = (l) => l.reduce((t, x) => t + x, 0);
const heures = (h) => (h > 0 ? texteHeures(h) : "–");
const tauxHoraire = (t) => `${nombre(t).replace(/,00$/, "")}\u00a0$`;
const Net = ({ n }) => <span className="paye"><b><M>{nombre(n)}{"\u00a0"}$</M></b></span>;

// ---------- Qui est payé ----------
export function VuePreparer({ lignes, personnes, vacances, quarts, coches, onCocher, onTous, total }) {
  const choisis = total.filter((l) => coches.includes(l.employeId));
  return (
    <>
      <div className="fdt-tete coche"><span>Qui est payé</span><span>{!vacances && "Heures"}</span><span>{!vacances && "Taux"}</span><span>{vacances ? "Accumulées" : "Dernier net"}</span></div>
      {lignes.map((l) => {
        const e = personnes[l.employeId], dit = etatPreparation(l, { vacances, quarts }), bloque = vacances ? !(l.solde > 0) : !!l.erreur;
        return (
          <label key={l.employeId} className="fdt-rang coche">
            <input type="checkbox" checked={coches.includes(l.employeId)} disabled={bloque} onChange={() => onCocher(l.employeId)} />
            <Av e={e} />
            <span className="qui"><b>{e.nom}</b><small className={dit.ton}>{dit.texte}{!vacances && l.prime > 0 && <>, prime de <M>{rond(l.prime)}</M></>}</small></span>
            <span className="chiffre c-h">{!vacances && (l.salaire ? "–" : <b>{heures(l.heures)}</b>)}</span>
            <span className="chiffre c-b">{!vacances && (l.salaire ? "Salaire" : l.taux ? <M>{tauxHoraire(l.taux)}</M> : "–")}</span>
            <span className="paye">{vacances ? <b><M>{nombre(l.solde)}{"\u00a0"}$</M></b> : <><b className="petit-ecran">{l.salaire ? "Salaire" : heures(l.heures)}</b><span className="chiffre">{l.dernierNet === null ? "–" : <M>{nombre(l.dernierNet)}{"\u00a0"}$</M>}</span></>}</span>
          </label>
        );
      })}
      <div className="fdt-rang fdt-pied coche"><span className="nom">{choisis.length ? pluriel(choisis.length, "personne") : "Personne de choisi"}{total.length > 1 && <button type="button" onClick={() => onTous(!choisis.length)}>{choisis.length ? "Tout décocher" : "Tout cocher"}</button>}</span><span className="chiffre c-h">{!vacances && <b>{heures(somme(choisis.map((l) => l.heures)))}</b>}</span><span className="paye">{vacances ? <b><M>{nombre(somme(choisis.map((l) => l.solde)))}{"\u00a0"}$</M></b> : <b className="petit-ecran">{heures(somme(choisis.map((l) => l.heures)))}</b>}</span></div>
    </>
  );
}

// ---------- La paie affichée ----------
// paies : dans l'ordre (ordonnerPaies), avec leur employe ; toutes : sans la recherche
export function VuePaie({ paies, toutes, lot, choisi, onChoisir }) {
  const max = Math.max(...toutes.map((p) => p.salaireBrut), 1), comptent = comptees(toutes), t = totaliserPaies(toutes), h = somme(comptent.map(heuresPayees));
  const sous = (p, etat) => {
    if (p.statut === "BROUILLON" && p.soucis.length) return [souciEnClair(p.soucis[0], p).court, etat === "CORRIGER" ? "voir" : "verif"];
    if (p.ecart) return [ecartEnClair(p.ecart).court, "verif"];
    if (etat === "NOTER") return ["Virement ou chèque ?", "verif"];
    if (etat === "CORRIGEE") return [p.refaite ? "Refaite dans une autre paie" : "À refaire", p.refaite ? undefined : "verif"];
    if (etat === "PAYEE") return [p.modePaiement === "CHEQUE" ? `Chèque${p.referencePaiement ? ` ${p.referencePaiement}` : ""}` : "Virement"];
    if (lot.vacances) return [p.vacancesForfaitaire ? "En plus du salaire" : "Prises en congé"];
    const { typeRemuneration, salaireAnnuel, tauxHoraireEmploye } = p.employe;
    return [typeRemuneration === "SALAIRE" ? <>Salaire{salaireAnnuel > 0 && <>, <M>{rond(salaireAnnuel)}</M> par an</>}</> : tauxHoraireEmploye ? <><M>{tauxHoraire(tauxHoraireEmploye)}</M> de l&apos;heure</> : "À l'heure"];
  };
  return (
    <>
      <div className="fdt-tete"><span>Employé</span><span className="gauche">Où va le salaire</span><span>{!lot.vacances && "Heures"}</span><span>Brut</span><span>Net</span></div>
      {ORDRE_PAIES.map((g) => [g, paies.filter((p) => etatPaie(p) === g)]).filter(([, l]) => l.length).map(([g, liste]) => (
        <div key={g}>
          <p className="mois" style={{ "--c": ETATS_PAIE[g].couleur }}><i className="rond" />{ETATS_PAIE[g].groupe} <span>{liste.length}</span></p>
          {liste.map((p) => {
            const [texte, ton] = sous(p, g);
            return (
              <button key={p.id} id={`paie-${p.id}`} type="button" className={`fdt-rang${g === "CORRIGEE" ? " annulee" : ""}`} aria-current={choisi === p.id || undefined} onClick={() => onChoisir(p)}>
                <Av e={p.employe} couleur={ETATS_PAIE[g].couleur} />
                <span className="qui"><b>{p.employe.nom}</b><small className={ton}>{texte}</small></span>
                <Net n={p.salaireNet} />
                <Barre p={p} max={max} />
                <span className="chiffre c-h">{!lot.vacances && heures(heuresPayees(p))}</span>
                <span className="chiffre c-b"><M>{nombre(p.salaireBrut)}</M></span>
              </button>
            );
          })}
        </div>
      ))}
      <div className="fdt-rang fdt-pied"><span className="nom">{comptent.length > 1 ? "Toute l'équipe" : pluriel(comptent.length, "personne")}</span><Net n={t.salaireNet} /><span className="rien dont" title="Les salaires bruts et ta part d'employeur">Coût total : <M>{rond(t.salaireBrut + partEmployeur(t))}</M></span><span className="chiffre c-h">{h > 0 && !lot.vacances && <b>{texteHeures(h)}</b>}</span><span className="chiffre c-b"><b><M>{nombre(t.salaireBrut)}</M></b></span></div>
      <Legende autres={toutes.some((p) => p.retenuesDeductibles > 0 || p.retenuesApresImpot > 0)} />
    </>
  );
}

// ---------- Toutes les paies ----------
const numeroPaie = (l) => `Paie ${l.numero.replace(/^PAIE-0*(?=\d{3})/, "")}`;
export { numeroPaie };
export function VueToutes({ lots, tous, choisi, onChoisir, plusAnciennes }) {
  const max = Math.max(...tous.map((l) => l.salaireBrut), 1), mois = [...new Set(lots.map((l) => moisDuVersement(l.versement)))];
  return (
    <>
      <div className="fdt-tete"><span>Versée le</span><span className="gauche">Où va l&apos;argent</span><span>Employés</span><span>Brut</span><span>Net</span></div>
      {mois.map((m) => {
        const siens = lots.filter((l) => moisDuVersement(l.versement) === m);
        return (
          <div key={m}>
            <p className="mois">{m} <span><M>{rond(somme(siens.map((l) => l.salaireNet)))}</M> net</span></p>
            {siens.map((l) => {
              const ouverte = l.statut === "BROUILLON";
              return (
                <button key={l.id} id={`lot-${l.id}`} type="button" className="fdt-rang" aria-current={choisi === l.id || undefined} onClick={() => onChoisir(l)}>
                  <span className="pai-date" style={{ "--c": ouverte ? "#e0a52c" : VERT }}><b>{Number(l.versement.slice(8))}</b>{moisCourt(l.versement)}</span>
                  <span className="qui"><b>{periodeCourte(l).replace(/\u00a0/g, " ")}</b><small className={ouverte || l.noter || l.aRevoir ? "verif" : undefined}>{ouverte ? "Calculée, à traiter" : l.aRevoir ? `${pluriel(l.aRevoir, "paie")} à revoir` : l.noter ? `${pluriel(l.noter, "paiement")} à noter` : numeroPaie(l)}{l.vacances && <span className="pai-vac">Vacances</span>}</small></span>
                  <Net n={l.salaireNet} />
                  <Barre p={l} max={max} />
                  <span className="chiffre c-h">{l.nb}</span><span className="chiffre c-b"><M>{nombre(l.salaireBrut)}</M></span>
                </button>
              );
            })}
          </div>
        );
      })}
      <Legende autres={tous.some((l) => l.retenuesDeductibles > 0 || l.retenuesApresImpot > 0)} />
      {plusAnciennes && <p className="note">Les plus anciennes sont dans le <Link href="/gerant/paie/journal">journal de paie</Link>.</p>}
    </>
  );
}

// ---------- L'année ----------
const COLONNES = [["Brut", (a) => a.salaireBrut, "fort"], ["RRQ", (a) => a.rrqEmploye + a.rrq2Employe], ["RQAP", (a) => a.rqapEmploye], ["AE", (a) => a.aeEmploye], ["Fédéral", (a) => a.impotFederal], ["Québec", (a) => a.impotQuebec], ["Net", (a) => a.salaireNet, "fort"]];

// « Il manque le NAS d'Émile », ou ce qui reste à compléter
function manqueFeuillets({ manques, sansNas }) {
  if (!manques) return "Tout y est.";
  if (sansNas.length === manques && sansNas.length <= 2) return `Il manque le NAS ${sansNas.map((n) => deQui(prenomDe(n))).join(" et ")}.`;
  return `Il reste ${pluriel(manques, "chose")} à compléter.`;
}
export function VueAnnee({ annee: { annee, lignes: toutes, feuillets }, lignes, personnes, aujourdhui, choisi, onChoisir }) {
  const max = Math.max(...toutes.map((a) => a.salaireBrut), 1), courante = annee === Number(aujourdhui.slice(0, 4)), adresse = `/gerant/paie/fin-annee?annee=${annee}`;
  const passee = feuillets && feuillets.echeance < aujourdhui;
  return (
    <>
      {feuillets && (
        <div className={`pai-feuillets${courante || passee ? " calme" : ""}`}>
          <i><Icone nom="document" taille={21} /></i>
          <span><b>T4 et RL-1 de {annee}</b>{pluriel(feuillets.nb, "personne")}. {passee ? `Ils étaient à remettre le ${quantieme(feuillets.echeance)} ${moisCourt(feuillets.echeance)}.` : <>À remettre d&apos;ici {jourVersement(feuillets.echeance)}. {manqueFeuillets(feuillets)}</>}</span>
          <Link href={adresse}>{passee || courante ? "Voir" : "Préparer"}</Link>
        </div>
      )}
      <table className="pai-an">
        <thead><tr><th>Employé</th>{COLONNES.map(([nom]) => <th key={nom}>{nom}</th>)}</tr></thead>
        <tbody>{lignes.map((a) => (
          <tr key={a.employeId} aria-current={choisi === a.employeId || undefined} onClick={() => onChoisir(a)}>
            <td><button type="button" className="qui" id={`annee-${a.employeId}`}><Av e={personnes[a.employeId]} petit /><span>{personnes[a.employeId].nom}<small>{pluriel(a.nb, "paie")}</small></span></button></td>
            {COLONNES.map(([nom, lire, classe]) => <td key={nom} className={classe}><M>{nombre(lire(a))}</M></td>)}
          </tr>
        ))}</tbody>
        <tfoot><tr><td>Total</td>{COLONNES.map(([nom, lire]) => <td key={nom}><M>{nombre(somme(toutes.map(lire)))}</M></td>)}</tr></tfoot>
      </table>
      <div className="petit-ecran">
        {lignes.map((a) => (
          <button key={a.employeId} type="button" className="fdt-rang" onClick={() => onChoisir(a)}>
            <Av e={personnes[a.employeId]} /><span className="qui"><b>{personnes[a.employeId].nom}</b><small>{pluriel(a.nb, "paie")}, brut <M>{rond(a.salaireBrut)}</M></small></span>
            <span className="paye"><b><M>{rond(a.salaireNet)}</M></b></span><Barre p={a} max={max} />
          </button>
        ))}
        <Legende autres={toutes.some((a) => a.retenuesDeductibles > 0 || a.retenuesApresImpot > 0)} />
      </div>
    </>
  );
}
