"use client";

// Calendrier : le ruban des jours de la vue « Jour », le mois (ce qui est pris
// chaque jour) et la liste. Styles : .cal-*, globals.css.

import { pluriel } from "@/lib/bonsVisuel";
import {
  ETATS_RDV as ETATS, SANS_EMPLOYE, etatRdv, heuresDuJour, jourCourt, jourLong, jourTitre, journee, libelleDuree, libelleHeure, motifCourt, nomJour, numeroJour, portionDuJour, semainesDuMois,
} from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { nomVehicule } from "@/lib/clientsVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";

export const imageRdv = (r) => imageTravail(vignetteTravail(motifCourt(r.motif), estVr));

// L'initiale d'un employé dans sa couleur ; m absent : personne d'assigné
export function Avatar({ m }) {
  return <i className={`av${m ? "" : " sans"}`} style={{ "--q": m?.teinte || SANS_EMPLOYE }} aria-hidden="true">{m?.lettre || "?"}</i>;
}
export function Jauge({ part, couleur }) {
  return <span className="jauge" style={couleur && { "--g": couleur }}><u style={{ width: `${Math.min(100, part)}%` }} /></span>;
}

export function RubanJours({ jours, jour, parJour, regles, maintenant, onJour }) {
  return (
    <div className="cal-ruban" style={{ "--nj": jours.length }} role="group" aria-label="Jours de la semaine">
      {jours.map((j) => {
        const siens = parJour.get(j) || [], { part, ouvert } = journee(j, siens, regles, maintenant);
        return (
          <button key={j} type="button" aria-pressed={j === jour} onClick={() => onJour(j)} title={`${jourLong(j)}${ouvert ? ` : ${part} % des heures prises` : ""}`}>
            <span><span>{jourCourt(j)} <b>{numeroJour(j)}</b></span><small>{ouvert || siens.length ? `${siens.length} rdv` : "Fermé"}</small></span>
            <Jauge part={part} />
          </button>
        );
      })}
    </div>
  );
}

const TOUS = [0, 1, 2, 3, 4, 5, 6];
export function MoisCalendrier({ jour, parJour, regles, maintenant, onJour }) {
  const semaines = semainesDuMois(jour), mois = jour.slice(0, 7), aujourdhui = cleJourQuebec(maintenant);
  const utiles = TOUS.filter((i) => semaines.some((s) => heuresDuJour(regles.heures, s[i]) || parJour.has(s[i])));
  const montres = utiles.length ? utiles : TOUS.slice(0, 5);
  return (
    <div className="cal-mois" style={{ "--nj": montres.length }}>
      {montres.map((i) => <span key={i}>{nomJour(semaines[0][i])}</span>)}
      {semaines.flatMap((s) => montres.map((i) => {
        const j = s[i], siens = parJour.get(j) || [], { ouvert, part, libres } = journee(j, siens, regles, maintenant);
        const dehors = j.slice(0, 7) !== mois, classes = [j === aujourdhui && "auj", j < aujourdhui && "passe", dehors && "autre"].filter(Boolean).join(" ");
        const numero = <span className="n"><i>{numeroJour(j)}</i></span>;
        if (!ouvert && !siens.length) return <div key={j} className={`ferme ${classes}`}>{numero}<small>{regles.periodes.find((p) => portionDuJour(p, j))?.motif || "Fermé"}</small></div>;
        return (
          <button key={j} type="button" className={classes || undefined} style={{ "--f": `${Math.round(part / 4)}%` }} onClick={() => onJour(j)} title={`${jourLong(j)} : ${pluriel(siens.length, "client")}, ${part} % des heures prises`}>
            {numero}
            <span><small><b>{siens.length} rdv</b>{j >= aujourdhui && ouvert && <span className="lib">, {libres < 0.25 ? "complet" : `${Math.round(libres)} h libres`}</span>}</small><Jauge part={part} /></span>
          </button>
        );
      }))}
    </div>
  );
}

// rdvs : ceux à montrer, les annulés compris ; parJour : tous, pour la part prise
export function ListeRendezVous({ rdvs, parJour, regles, equipe, maintenant, choisi, onOuvrir }) {
  const aujourdhui = cleJourQuebec(maintenant), jours = [...new Set(rdvs.map((r) => r.jour))].sort();
  return (
    <div className="cal-rangs">
      {jours.map((j) => {
        const siens = rdvs.filter((r) => r.jour === j).sort((a, b) => a.debut - b.debut), { ouvert, part } = journee(j, parJour.get(j) || [], regles, maintenant);
        return [
          <h3 key={j} className="mois">{jourTitre(j, aujourdhui)}<span>{siens.filter((r) => !r.annule).length}</span>{ouvert && <small>{part} % pris</small>}</h3>,
          ...siens.map((r) => {
            const etat = ETATS[etatRdv(r, maintenant)], m = equipe.get(r.employeId), vehicule = nomVehicule(r.vehicule);
            return (
              <button key={r.id} id={`rdv-${r.id}`} type="button" className={r.annule ? "annule" : undefined} aria-current={r.id === choisi || undefined} onClick={() => onOuvrir(r)}>
                <span className="hr"><b>{libelleHeure(r.debut)}</b><small>{libelleDuree(r.duree / 60)}</small></span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className="im"><img src={imageRdv(r)} alt="" loading="lazy" /></span>
                <span className="quoi"><b>{r.nom}</b><small>{motifCourt(r.motif)}</small></span>
                <span className="veh">{vehicule || "Véhicule à préciser"}<small>{r.vehicule?.plaque || r.vehicule?.annee || r.tel}</small></span>
                <span className="par"><Avatar m={m} /><span>{m?.prenom || "À assigner"}</span></span>
                <span className={`facture-statut pas ${etat.classe}`}>{etat.libelle}</span>
              </button>
            );
          }),
        ];
      })}
    </div>
  );
}
