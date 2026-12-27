"use client";

// Les Feuilles de temps de trois façons : par personne (à corriger d'abord),
// jour par jour, et les corrections déjà faites. Styles : .fdt, globals.css.

import { useState } from "react";
import { texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import {
  ETATS_FEUILLE as ETATS, ORDRE_FEUILLES, caseDuJour, correctionEnClair, etatFeuille, heureCorrection, heuresAPayer, heuresDuJourAPayer, jourComplet, paieEnClair, partDuTravail,
  problemesFeuille, totauxFeuilles,
} from "@/lib/quartsVisuel";
import { Av, Ruban, colonnesRuban, jourTitre } from "./MorceauxFeuilles";

const somme = (l) => l.reduce((t, x) => t + x, 0);
const JOUR_COURT = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", weekday: "short" });
const jourCourt = (cle) => JOUR_COURT.format(new Date(`${cle}T12:00:00Z`));
const Rien = () => <span className="rien">–</span>;
const partDe = (f, bons) => { const { part } = partDuTravail([f], bons); return part === null ? null : `${part}\u00a0%`; };

// feuilles : dans l'ordre (ordonnerFeuilles), celles trouvées par la recherche ;
// toutes : combien il y en a en tout ; options : { verrou, aujourdhui } ; bons :
// la déclinaison a des bons ; onChoisir(feuille, jour) : ouvrir la sienne
export function VuePersonnes({ feuilles, toutes, semaines, etat, options, choisi, bons, nomsRoles, onChoisir }) {
  const groupes = ORDRE_FEUILLES.map((g) => [g, feuilles.filter((f) => etatFeuille(f, etat) === g)]).filter(([, l]) => l.length);
  const t = totauxFeuilles(feuilles), sur = bons ? "Sur les bons" : "Aux tâches", { part } = partDuTravail(feuilles, bons);
  return (
    <>
      <div className="fdt-tete" aria-hidden="true">
        <span>Employé</span>
        <span className="js" style={{ gridTemplateColumns: colonnesRuban(semaines) }}>{semaines.map((s, i) => [i > 0 && <i key={`s${s.dimanche}`} />, ...s.jours.map((j) => <span key={j}>{Number(j.slice(8))}</span>)])}</span>
        <span>À payer</span><span>En plus</span><span>{sur}</span>
      </div>
      {groupes.map(([g, liste]) => (
        <div key={g}>
          <p className="mois" style={{ "--c": ETATS[g].couleur }}><i className="rond" />{ETATS[g].groupe} <span>{liste.length}</span></p>
          {liste.map((f) => {
            const probleme = etat.code === "VERROUILLEE" ? null : problemesFeuille(f)[0], sa = !probleme && paieEnClair(f.paie), souci = probleme || (sa && { court: sa }), e = f.employe, la = f.jours.some((j) => j.enCours);
            return (
              <button key={e.id} id={`feuille-${e.id}`} type="button" className="fdt-rang" aria-current={choisi === e.id || undefined} onClick={() => onChoisir(f)}>
                <Av e={e} couleur={ETATS[g].couleur} />
                <span className="qui"><b>{e.nom}</b>{souci ? <small className={souci.bloquante ? "voir" : "verif"}>{souci.court}</small> : <small>{la ? "Au travail en ce moment" : e.assignation || nomsRoles[e.role] || e.role}{!e.actif && ", compte désactivé"}</small>}</span>
                <span className="paye"><b>{texteHeures(heuresAPayer(f))}</b></span>
                <Ruban f={f} semaines={semaines} options={options} />
                <span className="chiffre plus">{f.heuresSupplementaires > 0 ? <b>{texteHeures(f.heuresSupplementaires)}</b> : <Rien />}</span>
                <span className="chiffre">{partDe(f, bons) || <Rien />}</span>
              </button>
            );
          })}
        </div>
      ))}
      {feuilles.length > 1 && (
        <div className="fdt-rang fdt-pied">
          <span className="nom">{feuilles.length === toutes ? "Toute l'équipe" : `${feuilles.length} personnes`}</span>
          <span className="paye"><b>{texteHeures(t.aPayer)}</b></span>
          <span className="rien dont">{t.feries > 0 && `dont ${texteHeures(t.feries)} de congé férié`}</span>
          <span className="chiffre plus">{t.sup > 0 ? <b>{texteHeures(t.sup)}</b> : <Rien />}</span>
          <span className="chiffre">{part === null ? <Rien /> : <b>{part}{"\u00a0"}%</b>}</span>
        </div>
      )}
    </>
  );
}

const serre = (h) => texteHeures(h).replaceAll("\u00a0", "\u202f"); // le tableau est serré
export function VueJours({ feuilles, toutes, semaines, etat, options, choisi, jourChoisi, onChoisir }) {
  // Au téléphone, ou dès trois semaines : une à la fois, la dernière commencée
  const debutees = semaines.filter((s) => s.jours[0] <= options.aujourdhui);
  const [semaine, setSemaine] = useState((debutees[debutees.length - 1] || semaines[0])?.dimanche);
  const total = (f, cle) => { const j = f.jours.find((x) => x.dateStr === cle); return j ? heuresDuJourAPayer(f, j) : 0; };
  const equipe = new Map(semaines.flatMap((s) => s.jours).map((cle) => [cle, somme(feuilles.map((f) => total(f, cle)))])), haut = Math.max(1, ...equipe.values());
  const colonnes = (jour, fin) => semaines.flatMap((s) => { const c = `s${s.dimanche === semaine ? " ici" : ""}`; return [...s.jours.map((j) => jour(j, c)), fin(s, `st ${c}`)]; });
  const plusDe = (f, s) => { const x = f.semaines.find((y) => y.dimanche === s.dimanche); return x?.complete ? x.supplementaires : 0; };
  const feries = feuilles.some((f) => f.feries.some((x) => x.heures > 0)), plus = feuilles.some((f) => f.heuresSupplementaires > 0);
  return (
    <>
      {semaines.length > 1 && <div className={`fdt-sems${semaines.length > 2 ? " toujours" : ""}`} role="group" aria-label="Semaine">{semaines.map((s) => <button key={s.dimanche} type="button" aria-pressed={semaine === s.dimanche} onClick={() => setSemaine(s.dimanche)}>{s.court}</button>)}</div>}
      <table className={`fdt-table${semaines.length > 2 ? " une" : ""}`}>
        <thead><tr><th scope="col">Employé</th>{colonnes((j, c) => <th key={j} scope="col" className={c}>{jourCourt(j)}<b>{Number(j.slice(8))}</b></th>, (s, c) => <th key={s.dimanche} scope="col" className={c}>Semaine</th>)}<th scope="col" className="tt">Total</th></tr></thead>
        <tbody>
          {feuilles.map((f) => (
            <tr key={f.employe.id} aria-current={choisi === f.employe.id || undefined}>
              <td><button type="button" className="qui" onClick={() => onChoisir(f)} title={f.employe.nom}><Av e={f.employe} petit /><span>{prenomDe(f.employe.nom)}</span></button></td>
              {colonnes((j, c) => {
                const x = caseDuJour(f, j, options), vide = ["libre", "futur"].includes(x.ton);
                return <td key={j} className={c}>{vide && j > options.aujourdhui ? <span className="libre">–</span> : <button type="button" className={`case ${x.ton}${x.j?.payees > 8.01 ? " plusd" : ""}${choisi === f.employe.id && jourChoisi === j ? " choisi" : ""}`} style={{ "--f": `${Math.round(Math.min(34, 8 + Math.max(0, x.heures - 4) * 4))}%` }} onClick={() => onChoisir(f, j)} title={jourTitre(x)}>{x.heures > 0 ? serre(x.heures) : x.dit}</button>}</td>;
              }, (s, c) => { const h = somme(s.jours.map((j) => total(f, j))), p = plusDe(f, s); return <td key={s.dimanche} className={c}>{h > 0 ? serre(h) : <Rien />}{p > 0 && <small>+{serre(p)}</small>}</td>; })}
              <td className="tt">{texteHeures(heuresAPayer(f))}</td>
            </tr>
          ))}
        </tbody>
        {feuilles.length > 1 && (
          <tfoot><tr>
            <td>{feuilles.length === toutes ? "Équipe" : "Ensemble"}</td>
            {colonnes((j, c) => { const h = equipe.get(j), ferie = h > 0 && feuilles.every((f) => !f.jours.find((x) => x.dateStr === j)?.payees); return <td key={j} className={`${c} pile`}><i className={ferie ? "ferie" : undefined} style={{ height: Math.round((h / haut) * 26) }} />{h > 0 ? serre(h) : "–"}</td>; }, (s, c) => <td key={s.dimanche} className={c}>{serre(somme(s.jours.map((j) => equipe.get(j))))}</td>)}
            <td className="tt">{texteHeures(totauxFeuilles(feuilles).aPayer)}</td>
          </tr></tfoot>
        )}
      </table>
      <p className="fdt-legende">
        <span><i className="h" />Heures payées</span>
        {feries && <span><i className="ferie" />Congé férié</span>}
        {plus && <span><b>+2{"\u202f"}h</b>Au-delà de 40 h dans la semaine</span>}
        {etat.code !== "VERROUILLEE" && feuilles.some((f) => f.nbAnomalies > 0) && <span><i className="rouge" />À corriger ou à vérifier</span>}
      </p>
    </>
  );
}

// Les corrections, de la plus récente à la plus vieille, groupées par le jour où
// elles ont été faites. journal : les lignes trouvées par la recherche ; total :
// combien il y en a en tout
const JOUR_FAIT = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
export function VueCorrections({ journal, total, employes, aujourdhui, moi }) {
  const groupes = [];
  for (const c of journal) {
    const jour = JOUR_FAIT.format(new Date(c.creeLe)), g = groupes[groupes.length - 1];
    if (g?.jour === jour) g.liste.push(c); else groupes.push({ jour, liste: [c] });
  }
  return (
    <>
      {groupes.map(({ jour, liste }) => {
        const dit = jour === aujourdhui ? "Aujourd'hui" : jourComplet(jour), an = jour.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : ` ${jour.slice(0, 4)}`;
        return (
          <div key={jour}>
            <p className="mois">{dit.charAt(0).toUpperCase()}{dit.slice(1)}{an} <span>{liste.length}</span></p>
            {liste.map((c) => {
              const { quoi, avant, apres, ton, raison } = correctionEnClair(c), e = employes.find((x) => x.id === c.employeId);
              return (
                <div key={c.id} className="fdt-trace">
                  <Av e={e || { nom: c.employeNom || "Équipe", role: "GERANT" }} petit />
                  <b>{c.employeNom || "Toute l'équipe"}</b>
                  <span>{quoi}{(avant || apres) && " : "}{avant && <s>{avant}</s>} {apres && <em className={ton}>{apres}</em>}</span>
                  <small>{raison && `${raison.replace(/[.\s]+$/, "")}. `}{c.parNom === moi ? "Toi" : c.parNom}, à{"\u00a0"}{heureCorrection(c)}</small>
                </div>
              );
            })}
          </div>
        );
      })}
      {!journal.length && <p className="note">{total ? "Aucune correction ne correspond à ta recherche." : "Aucune correction dans cette période."}</p>}
      <p className="note">Rien n&apos;est jamais effacé : chaque correction garde l&apos;heure d&apos;avant, la raison et qui l&apos;a faite.{total >= 300 && " Les 300 dernières sont montrées."}</p>
    </>
  );
}
