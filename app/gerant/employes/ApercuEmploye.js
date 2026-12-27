"use client";

// Aperçu d'un employé à côté de l'équipe (par-dessus la page au téléphone et à
// la tablette) : son badge, avec sa photo ; ce qu'il fait et le temps prévu ;
// sa journée et ce qui l'attend ; sa semaine ; ses vacances et sa dernière
// paie, avec l'accès à la Paie. Une sortie oubliée se corrige ici, d'un clic.
// Un seul gros bouton, d'après la situation. Styles : .facture-apercu,
// .bon-apercu, .fourn-apercu, .cli-apercu et .emp-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { heureDecimale, libelleDuree, libelleHeure } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import {
  ETATS_EMPLOYE as ETATS, anciennete, enCours, etatEmploye, fenetreJournee, groupeEmploye, heureDe, heuresJour, heuresJours, jourCourt, numeroCourt, tempsDuTravail, texteFait,
  texteHeures, texteOubli, urlPhotoEmploye,
} from "@/lib/employesVisuel";
import { couleurRole, prenomDe } from "@/lib/equipeVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { numeroTexto } from "@/lib/textos";
import BoutonTexto from "../../components/BoutonTexto";
import { useChoixPhoto } from "../../components/ChoixPhoto";
import { Icone } from "../../components/StyleSection";
import { useDetailApercu, usePanneauApercu } from "../../components/usePanneauApercu";
import SortieOubliee, { envoyer, useSortieOubliee } from "./SortieOubliee";
import { ImageFait, Jauge, Piste, SEMAINE_NORMALE, initiales } from "./VisuelEmploye";

// e : l'employé, tel que chargé avec la page ; version : useDetailApercu ;
// temps : { charge, maintenant } ; ouvert : par-dessus la page, sur un petit
// écran ; message : { texte, alerte } ; onChange(message) : quelque chose a
// changé
export default function ApercuEmploye({ e, initial, version, acces, nomsRoles, regles, aujourdhui, semaine, passee, jours, temps, ouvert, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail, erreur, reessayer } = useDetailApercu(e.id, `/api/employes/${e.id}`, initial, version);
  const etat = acces.pointage || !e.actif ? ETATS[groupeEmploye(e, acces)] : null;
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu emp-apercu${ouvert ? " ouvert" : ""}`} aria-label={e.nom} style={{ "--c": etat?.couleur, "--q": couleurRole(e.role) }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{e.nom}</h2><span>{[nomsRoles[e.role], e.assignation].filter(Boolean).join(", ")}</span></div>
          {etat && <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.nom}</span>}
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer l'aperçu">✕</button>
        </header>
        <Contenu key={`${e.id} ${e.oublis[0]?.id || ""}`} {...{ e, nomRole: nomsRoles[e.role], d: detail, erreur, reessayer, acces, regles, aujourdhui, semaine, passee, jours, temps, message, onChange }} />
      </aside>
    </>
  );
}

// À côté de sa fiche complète : le même, sans ce que la fiche montre déjà.
// onModifier : ouvrir le formulaire ; lettre : adresse pour lui en écrire une
export function CoteFiche({ e, initial, version, acces, nomsRoles, message, onChange, onModifier, lettre, ...reste }) {
  const { detail, erreur, reessayer } = useDetailApercu(e.id, `/api/employes/${e.id}`, initial, version);
  const etat = acces.pointage || !e.actif ? ETATS[groupeEmploye(e, acces)] : null;
  return (
    <aside className="facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu emp-apercu nbon-apercu" aria-label="En ce moment" style={{ "--c": etat?.couleur, "--q": couleurRole(e.role) }}>
      <header>
        <div><h2>{acces.pointage ? "En ce moment" : "Son badge"}</h2><span>{[nomsRoles[e.role], e.assignation].filter(Boolean).join(", ")}</span></div>
        {etat && <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.nom}</span>}
      </header>
      <Contenu key={e.oublis[0]?.id || ""} {...{ e, nomRole: nomsRoles[e.role], d: detail, erreur, reessayer, acces, message, onChange, ...reste }} surFiche={{ onModifier, lettre }} />
    </aside>
  );
}

function Contenu({ e, nomRole, d, erreur, reessayer, acces, regles, aujourdhui, semaine, passee, jours, temps, message, onChange, surFiche }) {
  const [occupe, setOccupe] = useState(""); // « photo » ou « sortie »
  const [refus, setRefus] = useState(null);
  const photo = useChoixPhoto(([fichier]) => {
    const corps = new FormData();
    corps.append("fichier", fichier);
    agir("photo", () => envoyer(`/api/employes/${e.id}/photo`, "POST", corps), e.photoLe ? "Photo remplacée." : "Photo ajoutée à son badge.");
  });
  const { maintenant } = temps, prenom = prenomDe(e.nom), oubli = e.oublis[0], sortie = useSortieOubliee(oubli, (geste, texte) => agir("sortie", geste, texte)), etat = etatEmploye(e, acces), cours = enCours(e);

  async function agir(quoi, geste, texte) {
    setRefus(null);
    setOccupe(quoi);
    try {
      await geste();
      onChange({ texte });
    } catch (err) {
      setRefus(err.message);
    } finally {
      setOccupe("");
    }
  }
  const tel = e.telephone?.replace(/[^\d+]/g, ""), fiche = `/gerant/employes/${e.id}`;
  const feuille = `/gerant/feuilles-temps?employe=${e.id}`, appelEnGrand = !oubli && etat === "PAS" && tel;
  const versFiche = !oubli && !appelEnGrand && !(acces.feuilles && e.actif);
  let principal = <Link className="principal" href={fiche}><Icone nom="personne" taille={18} />Voir sa fiche complète</Link>;
  if (oubli) principal = <button type="button" className="principal" onClick={sortie.choisirHeure} disabled={!!occupe}><Icone nom="horloge" taille={18} />{texteOubli(oubli, aujourdhui).action}</button>;
  else if (appelEnGrand) principal = <a className="principal" href={`tel:${tel}`}><Icone nom="telephone" taille={18} />Appeler {prenom}</a>;
  else if (surFiche && versFiche) principal = tel ? <a className="principal" href={`tel:${tel}`}><Icone nom="telephone" taille={18} />Appeler {prenom}</a> : <a className="principal" href={`mailto:${e.courriel}`}><Icone nom="courriel" taille={18} />Lui écrire</a>;
  else if (!versFiche) principal = <Link className="principal" href={feuille}><Icone nom="horloge" taille={18} />Voir sa feuille de temps</Link>;

  return (
    <>
      <div className="corps">
        {message && !refus && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        <div className="carte-id">
          <div className="emp-badge">
            {e.gerable
              ? <button type="button" className="photo" onClick={photo.ouvrir} disabled={occupe === "photo"} title={e.photoLe ? "Changer sa photo" : "Ajouter sa photo"}><Portrait e={e} />{!e.photoLe && <small><Icone nom="camera" taille={12} />{occupe === "photo" ? "Un instant…" : "Sa photo"}</small>}</button>
              : <span className="photo"><Portrait e={e} /></span>}
            <b>{prenom}</b><small>{e.numero ? `No ${numeroCourt(e.numero)}` : nomRole}</small>
          </div>
          <div className="coord">
            {(acces.pointage || !e.actif) && <b>{presence(e, etat, cours, maintenant)}</b>}
            {tel ? <a href={`tel:${tel}`}>{e.telephone}</a> : <span>Pas de téléphone à sa fiche</span>}
            {e.courriel && <a href={`mailto:${e.courriel}`} title={e.courriel}>{e.courriel}</a>}
            {d?.embauche && anciennete(d.embauche, aujourdhui) && <span title={`Depuis le ${dateFacture(`${d.embauche}T12:00:00Z`, maintenant)}`}>Avec nous depuis {anciennete(d.embauche, aujourdhui)}</span>}
            {e.photoLe && e.gerable && <button type="button" onClick={() => agir("photo", () => envoyer(`/api/employes/${e.id}/photo`, "DELETE"), "Photo retirée.")} disabled={occupe === "photo"}>Retirer sa photo</button>}
          </div>
        </div>
        {photo.element}
        {refus && <p className="message alerte" role="alert"><Icone nom="alerte" taille={16} /><span>{refus}</span></p>}
        {oubli && <SortieOubliee {...{ oublis: e.oublis, aujourdhui, sortie, occupe: occupe === "sortie" }} />}
        {acces.pointage && e.actif && <Travail e={e} travail={d?.travail} acces={acces} maintenant={maintenant} />}
        {acces.pointage && (e.journee.length > 0 || e.prevus.length > 0) && <Journee e={e} regles={regles} aujourdhui={aujourdhui} temps={temps} />}
        {acces.pointage && e.dernier && <Semaine e={e} jours={jours} semaine={semaine} temps={temps} />}
        <ul className="faits">
          {acces.pointage && e.dernier && <li><Icone nom="horloge" taille={15} /><span>Semaine passée : <Passee heures={heuresJours(e, passee, temps)} /></span></li>}
          {!surFiche && d?.paie && <li><Icone nom="cadeau" taille={15} /><span>Vacances accumulées : <b>{argent(d.paie.vacances)}</b></span></li>}
          {!surFiche && d?.paie && <li><Icone nom="banque" taille={15} />{d.paie.derniere ? <span>Dernière paie : <b>{argent(d.paie.derniere.net)} net</b>, le {dateFacture(`${d.paie.derniere.le}T12:00:00Z`, maintenant)}</span> : <span>Aucune paie versée encore</span>}</li>}
        </ul>
        {!d && <p className="attente">{erreur ? <>Le reste de sa fiche n&apos;a pas pu être chargé. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement de sa fiche…"}</p>}
      </div>
      <div className="pied">
        {principal}
        <div className="autres">
          {appelEnGrand && acces.feuilles ? <Link href={feuille}><Icone nom="horloge" taille={16} />Ses heures</Link>
            : tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>}
          {numeroTexto(e.telephone) ? <BoutonTexto telephone={e.telephone} message={`Bonjour ${prenom}, `} type="MESSAGE" libelle={<><Icone nom="bulle" taille={16} />Écrire</>} />
            : <a href={`mailto:${e.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
          {surFiche ? (e.gerable ? <button type="button" onClick={surFiche.onModifier}><Icone nom="crayon" taille={16} />Modifier</button> : <span />) : e.gerable ? <Link href={`${fiche}?modifier=1`}><Icone nom="crayon" taille={16} />Modifier</Link> : <Link href={fiche}><Icone nom="personne" taille={16} />Sa fiche</Link>}
        </div>
        {surFiche?.lettre && <div className="liens"><Link href={surFiche.lettre}>Lui préparer une lettre</Link></div>}
        {!surFiche && ((!versFiche && e.gerable) || acces.paie) && (
          <div className="liens">
            {!versFiche && e.gerable && <Link href={fiche}>Voir sa fiche complète</Link>}
            {acces.paie && <Link href={`${fiche}#paies`}>Ses paies</Link>}
          </div>
        )}
      </div>
    </>
  );
}

const Portrait = ({ e }) => (e.photoLe ? <img src={urlPhotoEmploye(e)} alt={`Photo de ${e.nom}`} /> : initiales(e.nom));

function presence(e, etat, cours, maintenant) {
  if (cours) return `Au poste depuis ${heureDe(e.journee[0].debut)}`;
  const { titre, sous } = texteFait(e, { quarts: etat === "FINI", maintenant });
  return etat === "SANS" || etat === "OFF" ? titre : sous;
}
const Passee = ({ heures }) => <><b>{heures ? texteHeures(heures) : "aucune heure"}</b>{heures > SEMAINE_NORMALE && `, dont ${texteHeures(heures - SEMAINE_NORMALE)} en plus`}</>;

// Ce qu'il fait en ce moment ; sur un bon, le temps passé et le temps prévu
function Travail({ e, travail, acces, maintenant }) {
  const cours = enCours(e), fait = texteFait(e, { quarts: acces.quarts, vr: estVr, maintenant });
  if (!cours) return null;
  const temps = cours.genre === "bon" && tempsDuTravail(travail, maintenant), trop = temps && temps.reste < 0;
  const contenu = (
    <>
      <ImageFait fait={fait} taille={22} />
      <span><b>{fait.titre}</b><small>{fait.sous}</small></span>
      {temps && (
        <span className="temps">
          <span><span>{libelleDuree(temps.fait)} sur {libelleDuree(temps.prevu)} prévues</span><b className={trop ? "danger" : undefined}>{trop ? `${libelleDuree(-temps.reste)} de trop` : `Reste ${libelleDuree(temps.reste)}`}</b></span>
          <Jauge part={temps.part} couleur={trop ? "#d64545" : "#3b74c9"} />
        </span>
      )}
    </>
  );
  return <div className="bloc">{cours.genre === "bon" && acces.ouvrirBons ? <Link className="maintenant" href={`/bons/${cours.bon.id}`} title={`Ouvrir le bon ${cours.bon.numero}`}>{contenu}</Link> : <div className="maintenant">{contenu}</div>}</div>;
}

function Journee({ e, regles, aujourdhui, temps }) {
  const fenetre = fenetreJournee(aujourdhui, regles, [e], temps.maintenant), heures = heuresJour(e, aujourdhui, temps);
  const { debut, fin } = fenetre, milieu = Math.round((debut + fin) / 2);
  return (
    <div className="bloc">
      <p className="t">Sa journée<span>{heures ? `${texteHeures(heures)} de travail` : "rien encore"}</span></p>
      <Piste e={e} fenetre={fenetre} maintenant={temps.maintenant} />
      <div className="echelle" aria-hidden="true">{[debut, milieu, fin].map((h) => <span key={h}>{libelleHeure(h)}</span>)}</div>
      {e.prevus.length > 0 && (
        <ul className="suite">
          {e.prevus.map((p) => <li key={p.id}><b className={heureDecimale(p.debut) + p.duree < heureDecimale(temps.maintenant) ? "danger" : undefined}>{heureDe(p.debut)}</b><span title={`${p.travail}, ${p.vehicule}`}>{p.travail} <small>{p.vehicule}</small></span></li>)}
        </ul>
      )}
    </div>
  );
}

function Semaine({ e, jours, semaine, temps }) {
  const total = heuresJours(e, semaine, temps), haut = Math.max(10, ...jours.map((j) => heuresJour(e, j, temps)));
  return (
    <div className="bloc">
      <p className="t">Sa semaine<span><b>{total ? texteHeures(total) : "rien encore"}</b>{total > 0 && ` sur ${SEMAINE_NORMALE}`}</span></p>
      <div className="cinq" style={{ "--j": jours.length }}>
        {jours.map((j) => {
          const h = heuresJour(e, j, temps);
          return <span key={j} className={e.oublis.some((o) => o.jour === j) ? "voir-j" : undefined}><i><u style={{ height: `${(h / haut) * 100}%` }} /></i><b>{h ? texteHeures(h) : "\u00a0"}</b>{jourCourt(j)}</span>;
        })}
      </div>
    </div>
  );
}
