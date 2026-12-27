"use client";

// Les commandes de la Paie, au-dessus de la liste : la paie d'avant et d'après,
// le calendrier des paies, l'état, les menus « Paie » et « Gouvernement »,
// l'impression, et l'œil qui cache les montants ; au téléphone, le tout derrière
// « … ». Styles : .fdt-periode, .pai, globals.css.

import { useState } from "react";
import { argent } from "@/lib/format";
import { MOIS_LONGS, dateCourte, ecrireNombre, periodeCourte } from "@/lib/paieVisuel";
import { decalerCle } from "@/lib/regroupementDates";
import { Icone } from "../../components/StyleSection";
import { Choix, Menu, Points } from "../feuilles-temps/OutilsFeuilles";
import { BLEU, GRIS, M, MAUVE, ORANGE, ROUGE, VERT } from "./MorceauxPaie";

const PAGE = "/gerant/paie", DATES = "Choisir une paie";

// navigation : { avant, apres } (des fonctions, ou null) ; affiche : { texte,
// periode, versement } ; etat : { libelle, couleur } ; lot : la paie choisie,
// si elle n'est pas encore traitée (ouverte) ou l'est (traitee) ; annees : pour
// la vue de l'année
export default function OutilsPaie({ navigation, affiche, etat, vue, annee, lots, prochaine, aujourdhui, lot, remises, feuillets, reglages, acces, cache, onCache, onLot, onNouvelle, onAnnee, onOublie, onSupprimer, onCotisations }) {
  const [menu, setMenu] = useState(""), fermer = () => setMenu(""), puis = (geste) => () => { fermer(); geste(); };
  const ouverte = lot?.statut === "BROUILLON", talons = lot?.statut === "COMPTABILISEE" ? lot.nb : 0, du = remises ? remises.arc + remises.rq : 0;
  const paie = (
    <>
      <Choix icone="calculatrice" titre="Paie régulière" sous={acces.quarts ? "Les heures viennent des feuilles de temps" : "Les heures viennent des poinçons"} couleur={BLEU} onClick={puis(() => onNouvelle(false))} />
      <Choix icone="tasse" titre="Paie de vacances" sous="Prises en congé, ou en plus du salaire" couleur={MAUVE} onClick={puis(() => onNouvelle(true))} />
    </>
  );
  const encore = ouverte ? (
    <>
      <Choix icone="utilisateurPlus" titre="Ajouter un oublié" sous={`À la paie du ${dateCourte(lot.versement)}`} couleur={VERT} onClick={puis(onOublie)} />
      <Choix icone="poubelle" titre="Supprimer cette paie" sous="Possible tant qu'elle n'est pas traitée" couleur={ROUGE} onClick={puis(onSupprimer)} />
    </>
  ) : acces.employes && <Choix icone="utilisateurPlus" titre="Nouvel employé" sous="Sa fiche, son taux, ses retenues" couleur={VERT} page="/gerant/employes?nouveau=1" onClick={fermer} />;
  const gouvernement = (complet) => (
    <>
      {acces.compta && <Choix icone="banque" titre="Payer les remises" sous={du > 0 ? <><M>{argent(du)}</M> à l&apos;ARC et à Revenu Québec</> : "Rien à remettre pour l'instant"} couleur={ORANGE} page="/gerant/comptabilite/remise-gouvernementale" onClick={fermer} />}
      <Choix icone="document" titre={`T4 et RL-1 de ${feuillets}`} sous="À remettre au plus tard à la fin de février" couleur={ROUGE} page={`${PAGE}/fin-annee?annee=${feuillets}`} onClick={fermer} />
      {complet && <Choix icone="liste" titre="Sommaires T4 et RL-1" sous="Les montants, case par case" couleur={GRIS} page={`${PAGE}/feuillets?annee=${feuillets}`} onClick={fermer} />}
      <Choix icone="sortie" titre="Relevés d'emploi" sous="Au départ d'un employé" couleur={BLEU} page={`${PAGE}/releves-emploi`} onClick={fermer} />
      <Choix icone="reglages" titre="Tes cotisations d'employeur" sous={`FSS ${ecrireTaux(reglages.fss ?? reglages.fssParDefaut)}\u00a0%, CNESST ${reglages.cnesst === null ? "à régler" : `${ecrireNombre(reglages.cnesst)}\u00a0$`}`} couleur={MAUVE} onClick={puis(onCotisations)} />
    </>
  );
  const dates = affiche.periode ? `?debut=${affiche.periode.debut}&fin=${affiche.periode.fin}` : "";
  const imprimer = (
    <>
      {talons > 0 && <Choix icone="document" titre={talons > 1 ? `Les ${talons} talons` : "Le talon"} sous={`Paie du ${dateCourte(lot.versement)}`} couleur={VERT} href={`${PAGE}/lots/${lot.id}/talons`} onClick={fermer} />}
      <Choix icone="livre" titre="Journal de paie" sous="Toutes les paies d'une période" couleur={BLEU} page={`${PAGE}/journal${dates}`} onClick={fermer} />
      <Choix icone="grille" titre="Cumulatifs" sous="Une ligne par employé" couleur={MAUVE} page={`${PAGE}/cumulatifs?debut=${annee.annee}-01-01&fin=${annee.annee}-12-31&par=versement`} onClick={fermer} />
    </>
  );
  const fleche = (sens, geste) => <button type="button" className={`fdt-outil fleche${sens === "avant" ? " avant" : ""}`} aria-label={vue === "ANNEE" ? (sens === "avant" ? "Année précédente" : "Année suivante") : sens === "avant" ? "Paie précédente" : "Paie suivante"} disabled={!geste} onClick={geste || undefined}><Icone nom="chevron" taille={16} /></button>;
  return (
    <div className="fdt-periode">
      {fleche("avant", navigation.avant)}
      <Menu nom={DATES} classe="dates" ouvert={menu === DATES} onOuvrir={setMenu} bouton={<><Icone nom="calendrier" taille={16} /><span>{affiche.texte}</span></>}>
        {vue === "ANNEE"
          ? <div className="fdt-menu pai-annees">{annee.annees.map((a) => <button key={a} type="button" aria-pressed={a === annee.annee} onClick={puis(() => onAnnee(a))}>{a}</button>)}</div>
          : <CalendrierPaies {...{ lots, prochaine, aujourdhui }} depart={affiche} onLot={(id) => { fermer(); onLot(id); }} onProchaine={puis(() => onNouvelle(false))} />}
      </Menu>
      {fleche("apres", navigation.apres)}
      <span className="etat" style={{ "--c": etat.couleur }}><i /><span>{etat.libelle}</span></span>
      <span className="fin">
        <Menu nom="Nouvelle paie" classe="bureau" ouvert={menu === "Nouvelle paie"} onOuvrir={setMenu} bouton={<><Icone nom="plus" taille={16} />Paie</>}><div className="fdt-menu">{paie}{encore}</div></Menu>
        <Menu nom="Gouvernement" classe="bureau" ouvert={menu === "Gouvernement"} onOuvrir={setMenu} bouton={<><Icone nom="banque" taille={16} /><span className="mot">Gouvernement</span></>}><div className="fdt-menu">{gouvernement(true)}</div></Menu>
        <Menu nom="Imprimer" classe="bureau" ouvert={menu === "Imprimer"} onOuvrir={setMenu} bouton={<Icone nom="imprimante" taille={16} />}><div className="fdt-menu">{imprimer}</div></Menu>
        <button type="button" className="fdt-outil i-cache" title={cache ? "Montrer les montants" : "Cacher les montants"} aria-label="Cacher les montants" aria-pressed={cache} onClick={onCache}><Icone nom={cache ? "oeilBarre" : "oeil"} taille={17} /></button>
        <Menu nom="Autres commandes" classe="tout" ouvert={menu === "Autres commandes"} onOuvrir={setMenu} bouton={<Points />}><div className="fdt-menu long">{paie}{ouverte && encore}{gouvernement(false)}{imprimer}</div></Menu>
      </span>
    </div>
  );
}
const ecrireTaux = (n) => String(n).replace(".", ",");

// Le mois, et ses paies : versées, à traiter, prévue ; la période de la paie
// affichée en fond. depart : { periode, versement }
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
function CalendrierPaies({ lots, prochaine, aujourdhui, depart, onLot, onProchaine }) {
  const [mois, setMois] = useState((depart.versement || aujourdhui).slice(0, 7)), [a, m] = mois.split("-").map(Number);
  const aller = (n) => { const d = new Date(Date.UTC(a, m - 1 + n, 1)); setMois(d.toISOString().slice(0, 7)); };
  const premier = `${mois}-01`, debut = decalerCle(premier, -new Date(`${premier}T12:00:00Z`).getUTCDay()), nb = Math.ceil((new Date(`${premier}T12:00:00Z`).getUTCDay() + new Date(Date.UTC(a, m, 0)).getUTCDate()) / 7) * 7;
  const cases = Array.from({ length: nb }, (_, i) => decalerCle(debut, i));
  return (
    <div className="fdt-menu pai-calendrier">
      <div className="tete"><button type="button" aria-label="Mois précédent" onClick={() => aller(-1)}><Icone nom="chevronGauche" taille={16} /></button><b>{MOIS_LONGS[m - 1]} {a}</b><button type="button" aria-label="Mois suivant" onClick={() => aller(1)}><Icone nom="chevron" taille={16} /></button></div>
      <div className="jours">
        {JOURS.map((j) => <small key={j}>{j}</small>)}
        {cases.map((cle) => {
          const siens = lots.filter((l) => l.versement === cle), l = siens.find((x) => x.statut === "BROUILLON") || siens[0], hors = cle.slice(0, 7) !== mois ? " hors" : "";
          const periode = depart.periode && cle >= depart.periode.debut && cle <= depart.periode.fin ? " per" : "", n = Number(cle.slice(8));
          if (l) return <button key={cle} type="button" className={`${l.statut === "BROUILLON" ? "afaire" : "fait"}${hors}`} title={`${l.vacances ? "Vacances" : "Paie"}, ${periodeCourte(l)}`} onClick={() => onLot(l.id)}>{n}</button>;
          if (cle === prochaine.versement) return <button key={cle} type="button" className={`prevu${hors}`} title={`Prochaine paie, ${periodeCourte(prochaine)}`} onClick={onProchaine}>{n}</button>;
          return <span key={cle} className={`${periode}${hors}`.trim() || undefined}>{n}</span>;
        })}
      </div>
      <p><span><i className="fait" />Traitée</span><span><i className="afaire" />À traiter</span><span><i className="prevu" />Prochaine</span></p>
    </div>
  );
}
