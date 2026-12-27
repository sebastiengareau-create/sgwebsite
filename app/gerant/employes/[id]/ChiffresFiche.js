"use client";

// Les chiffres en tête d'une fiche d'employé : sa semaine, ses heures depuis la
// dernière paie, ses paies et ses vacances ; sans accès à la Paie, sa semaine
// passée, sa part de temps sur les bons et son ancienneté.

import { anciennete, heuresJour, heuresJours, jourLong, partSurLesBons, texteHeures } from "@/lib/employesVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { tauxVacancesApplique } from "@/lib/vacances";
import CarteBarres from "../../../components/CarteBarres";
import { SEMAINE_NORMALE } from "../VisuelEmploye";

const VIDE = [{ cle: "vide", total: 0 }];
const VERT = "#2f8f4f", BLEU = "#3b74c9", ORANGE = "#c2611f", MAUVE = "#8a6bbd";
const pale = (couleur) => `color-mix(in srgb, ${couleur} 45%, var(--surface))`;
const midi = (cle) => `${cle}T12:00:00Z`;

export default function ChiffresFiche({ e, employe, acces, aujourdhui, semaine, passee, jours, temps, detail, paies, depuisPaie }) {
  const { maintenant } = temps, feuille = acces.feuilles ? { href: `/gerant/feuilles-temps?employe=${e.id}`, aide: "Ouvrir sa feuille de temps" } : {};
  const barresJours = (cles, couleur) => (cles.length ? cles.map((j) => ({ cle: j, total: heuresJour(e, j, temps), couleur: j === aujourdhui ? couleur : pale(couleur), titre: `${jourLong(j)} : ${texteHeures(heuresJour(e, j, temps))}` })) : VIDE);
  const total = heuresJours(e, semaine, temps), avant = heuresJours(e, passee, temps), { part } = partSurLesBons([e], semaine.concat(passee));
  const regulieres = paies.filter((p) => p.statut !== "CORRIGEE" && p.typePaie !== "VACANCES"), derniere = regulieres[0], suite = regulieres.slice(0, 6).reverse();
  const cartes = [];
  if (acces.pointage) {
    cartes.push(<CarteBarres key="semaine" icone="horloge" teinte={VERT} titre="Cette semaine" valeur={total ? texteHeures(total) : "0 h"} note={heuresJour(e, aujourdhui, temps) ? `Dont ${texteHeures(heuresJour(e, aujourdhui, temps))} aujourd'hui` : "rien encore aujourd'hui"} barres={barresJours(jours, VERT)} {...feuille} />);
    if (depuisPaie) {
      const cles = Object.keys(depuisPaie).sort(), somme = cles.reduce((t, c) => t + depuisPaie[c], 0);
      cartes.push(<CarteBarres key="depuis" icone="calendrier" teinte={BLEU} titre="Depuis sa paie" valeur={somme ? texteHeures(somme) : "0 h"} note={`Terminée le ${dateFacture(derniere.periodeFin, maintenant)}`} {...feuille}
        barres={cles.length ? cles.slice(-8).map((c) => ({ cle: c, total: depuisPaie[c], couleur: BLEU, titre: `${dateFacture(midi(c), maintenant)} : ${texteHeures(depuisPaie[c])}` })) : VIDE} />);
    } else cartes.push(<CarteBarres key="passee" icone="calendrier" teinte={BLEU} titre="Semaine passée" valeur={avant ? texteHeures(avant) : "0 h"} note={avant > SEMAINE_NORMALE ? `Dont ${texteHeures(avant - SEMAINE_NORMALE)} en plus` : "du dimanche au samedi"} barres={barresJours(passee.filter((j) => jours.includes(j) || heuresJour(e, j, temps)).slice(-7), BLEU)} {...feuille} />);
  }
  if (acces.paie) {
    cartes.push(<CarteBarres key="paie" icone="banque" teinte={MAUVE} titre="Dernière paie" valeur={derniere ? argent(derniere.salaireNet) : "Aucune"} note={derniere ? "net, après les retenues" : "aucune paie encore"} {...(derniere && { href: `/gerant/paie/${derniere.id}/talon`, aide: "Voir le talon" })}
      barres={suite.length ? suite.map((p, i) => ({ cle: p.id, total: p.salaireNet, couleur: i === suite.length - 1 ? MAUVE : pale(MAUVE), titre: `${dateFacture(p.periodeFin, maintenant)} : ${argent(p.salaireNet)} net` })) : VIDE} />);
    cartes.push(<CarteBarres key="vacances" icone="cadeau" teinte={ORANGE} titre="Vacances" valeur={argent(detail?.paie?.vacances || 0)} note={`accumulées à ${String(tauxVacancesApplique(employe, aujourdhui).taux).replace(".", ",")} %`}
      barres={suite.length ? suite.map((p) => ({ cle: p.id, total: p.vacancesAccumulees || 0, couleur: ORANGE, titre: `${dateFacture(p.periodeFin, maintenant)} : ${argent(p.vacancesAccumulees || 0)}` })) : VIDE} />);
  } else {
    if (acces.pointage) cartes.push(<CarteBarres key="part" icone="outils" teinte={ORANGE} titre={`Sur les ${acces.bons ? "bons" : "tâches"}`} valeur={part === null ? "—" : `${part} %`} note={part === null ? "rien de poinçonné" : "de son temps, en 2 semaines"} barres={part === null ? VIDE : [{ cle: "part", total: part, couleur: ORANGE }, { cle: "reste", total: 100 - part, couleur: pale(ORANGE) }]} />);
    cartes.push(<CarteBarres key="anciennete" icone="personne" teinte={MAUVE} titre="Ancienneté" valeur={anciennete(detail?.embauche, aujourdhui) || "—"} note={detail?.embauche ? `Depuis le ${dateFacture(midi(detail.embauche), maintenant)}` : "date d'embauche à inscrire"} barres={VIDE} />);
  }
  return <div className={`factures-cartes${cartes.length < 4 ? " emp-cartes" : ""}`}><div className="grille">{cartes}</div></div>;
}
