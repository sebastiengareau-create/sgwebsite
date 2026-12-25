"use client";

// Les quatre cartes du Calendrier : les clients d'aujourd'hui, heure par heure ;
// les heures prises cette semaine ; la prochaine place libre, et ce qui reste
// les jours suivants ; les clients à rappeler pour la prochaine journée.

import { pluriel } from "@/lib/bonsVisuel";
import { ETATS_RDV as ETATS, enHeures, etatRdv, heureDecimale, heuresDuJour, jourLong, jourProche, joursDes, journee, libelleHeure, semaineDe } from "@/lib/calendrierVisuel";
import { cleJourQuebec, decalerCle } from "@/lib/regroupementDates";
import CarteBarres from "../../components/CarteBarres";

const VIDE = [{ cle: "vide", total: 0 }];
const VIOLET = ETATS.PLANIFIE.couleur, BLEU = "#3b74c9", VERT = "#2f8f4f", ORANGE = "#c2611f";
const JOURS_LIBRES = 5; // jours ouverts dans la carte « Prochaine place »
const pale = (couleur, part) => `color-mix(in srgb, ${couleur} ${part}%, var(--surface))`;

// place : la prochaine, { jour, debut, fin, employeId, href } ; suivante :
// prochaineJournee ; rappelAuto : heure du texto de la veille, ou null ; choix :
// la carte dont on voit le détail
export default function ChiffresCalendrier({ parJour, regles, equipe, place, suivante, rappelAuto, maintenant, choix, onJour, onSemaine, onRappeler }) {
  const aujourdhui = cleJourQuebec(maintenant), heure = heureDecimale(maintenant), siens = parJour.get(aujourdhui) || [];
  const etats = siens.map((r) => [r, etatRdv(r, maintenant)]);
  const retards = etats.filter(([, e]) => e === "RETARD").length, prochain = etats.filter(([, e]) => e === "PLANIFIE").map(([r]) => r).sort((a, b) => a.debut - b.debut)[0];
  const ouvre = heuresDuJour(regles.heures, aujourdhui);
  const heures = ouvre ? Array.from({ length: Math.ceil(enHeures(ouvre.fermeture)) - Math.floor(enHeures(ouvre.ouverture)) }, (_, i) => Math.floor(enHeures(ouvre.ouverture)) + i) : [];
  const parHeure = heures.map((h) => ({ cle: h, n: siens.filter((r) => r.debut < h + 1 && r.fin > h).length }));

  const semaine = semaineDe(aujourdhui).map((j) => ({ j, n: (parJour.get(j) || []).length, ...journee(j, parJour.get(j) || [], regles, maintenant) })).filter((x) => x.ouvert || x.n);
  const total = semaine.reduce((s, x) => s + x.total, 0), pris = semaine.reduce((s, x) => s + x.prises, 0), rendezVous = semaine.reduce((s, x) => s + x.n, 0);

  const libres = joursDes(aujourdhui, 14).map((j) => ({ j, ...journee(j, parJour.get(j) || [], regles, maintenant) })).filter((x) => x.ouvert).slice(0, JOURS_LIBRES);
  const { jour, attendus, aRappeler } = suivante;
  const quand = jour && `${jourProche(jour, aujourdhui).toLowerCase()}`, veille = jour && decalerCle(jour, -1) === aujourdhui;
  const nomJour = (j) => jourLong(j).split(" ")[0];
  return (
    <div className="factures-cartes">
      <div className="grille">
        <CarteBarres icone="calendrier" teinte={VIOLET} titre="Aujourd'hui" valeur={pluriel(siens.length, "client")} aide="Voir la journée, par mécanicien"
          note={retards ? <b style={{ color: "var(--danger)" }}>{retards} en retard</b> : prochain ? `Prochain à ${libelleHeure(prochain.debut)}` : ouvre ? (siens.length ? "plus personne d'attendu" : "rien de prévu") : "fermé"}
          barres={parHeure.length ? parHeure.map(({ cle, n }) => ({ cle, total: n, couleur: cle + 1 <= heure ? pale(VIOLET, 40) : VIOLET, titre: `${libelleHeure(cle)} : ${pluriel(n, "client")}` })) : VIDE} actif={choix === "JOUR"} onClick={onJour} />
        <CarteBarres icone="grille" teinte={BLEU} titre="Cette semaine" valeur={`${total ? Math.round((pris / total) * 100) : 0} % pris`} note={`${rendezVous} rendez-vous`} aide="Part des heures ouvertes déjà prises ; voir la semaine"
          barres={semaine.length ? semaine.map((x) => ({ cle: x.j, total: x.part, couleur: x.j === aujourdhui ? BLEU : pale(BLEU, 42), titre: `${nomJour(x.j)} : ${x.part} % pris` })) : VIDE} actif={choix === "SEMAINE"} onClick={onSemaine} />
        <CarteBarres icone="horloge" teinte={VERT} titre="Prochaine place" valeur={place ? `${libelleHeure(place.debut)} à ${libelleHeure(place.fin)}` : "Complet"} aide={place && `Y donner un rendez-vous (${pluriel(regles.places, "place")} à la fois)`}
          note={place ? `${jourProche(place.jour, aujourdhui)}${equipe.has(place.employeId) ? `, avec ${equipe.get(place.employeId).prenom}` : ""}` : "pour cinq semaines"}
          barres={libres.length ? libres.map((x) => ({ cle: x.j, total: x.libres, couleur: x.j === place?.jour ? VERT : pale(VERT, 42), titre: `${nomJour(x.j)} : ${Math.round(x.libres)} h libres` })) : VIDE} href={place?.href} />
        <CarteBarres icone="bulle" teinte={ORANGE} titre="À rappeler" valeur={attendus.length && !aRappeler.length ? "C'est fait" : pluriel(aRappeler.length, "client")}
          note={!jour ? "personne d'attendu" : aRappeler.length && veille && rappelAuto !== null ? `Texto auto dès ${libelleHeure(rappelAuto)}` : `Attendu${attendus.length > 1 ? "s" : ""} ${quand}`}
          aide={jour ? `Attendus ${quand}, pas encore rappelés` : undefined}
          barres={attendus.length ? attendus.slice(0, 12).map((r) => ({ cle: r.id, total: r.rappel ? 0.55 : 1, couleur: r.rappel ? pale(ORANGE, 30) : ORANGE, titre: `${r.nom}${r.rappel ? " : rappelé" : ""}` })) : VIDE} actif={choix === "RAPPELER"} onClick={onRappeler} />
      </div>
    </div>
  );
}
