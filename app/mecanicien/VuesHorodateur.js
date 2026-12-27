"use client";

// Les trois vues de l'Horodateur : les tâches internes, puis les travaux à
// faire dans l'ordre où les prendre, un gros bouton par ligne ; l'équipe (gérant), les temps dépassés
// d'abord ; et sa journée, heure par heure, avec sa semaine. Styles :
// .hor-rang, .hor-internes, .hor-jour, .hor-fil et .hor-sem, globals.css.

import { Fragment, useState } from "react";
import Link from "next/link";
import { heureDecimale, libelleHeure } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { fenetreJournee, heureDe, heuresJour, heuresJours, jourCourt, joursMontres, texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { GROUPES_EQUIPE, dureeChrono, filJournee, prevuDuBon, tempsTravail, textePrevu, texteReste } from "@/lib/horodateurVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { vignetteTravail } from "@/lib/visuelBon";
import { Icone } from "../components/StyleSection";
import { Jauge, Piste, SEMAINE_NORMALE } from "../gerant/employes/VisuelEmploye";
import { Av, BLEU, BoutonChrono, GRIS, Jouer, ROUGE, VERT, Vignette, NoBon } from "./MorceauxHorodateur";

const AMBRE = "#c98a0c", MAUVE = "#8a6bbd";
const Groupe = ({ nom, n, couleur, droite }) => <p className="mois" style={{ "--c": couleur }}><i className="rond" />{nom}<span>{n}</span>{droite && <em>{droite}</em>}</p>;
const Avancement = ({ t, couleur }) => (t.prevu ? <Jauge part={t.part} couleur={t.trop ? ROUGE : couleur} /> : null);
const Reste = ({ t }) => { const dit = texteReste(t); return dit && <b className={t.trop ? "danger" : undefined}>{dit}</b>; };

// La recherche fouille le véhicule, le client, le numéro, les travaux et ceux
// qui y sont
const trouve = (q) => (l) => correspondRecherche(q, l.bon.numero, l.bon.client, l.bon.vehicule, l.bon.taches.flatMap((t) => [t.nom, ...t.actifs.map((a) => a.nom)]), l.bon.pour?.nom);

// Le temps d'une ligne : à gauche où ça en est, à droite ce qu'il reste
function Temps({ l: { bon, tache }, moiId, maintenant }) {
  const actifs = tache?.actifs || [], mien = actifs.some((a) => a.employeId === moiId), prevu = prevuDuBon(bon);
  if (actifs.length) {
    const t = tempsTravail(tache, maintenant), autres = actifs.filter((a) => a.employeId !== moiId), fait = t.prevu ? `${dureeChrono(t.fait)} sur ${dureeChrono(t.prevu)}` : dureeChrono(t.fait);
    return (
      <span className="temps">
        <span>{mien ? <span>{fait}{autres.length > 0 && `, avec ${autres.map((a) => prenomDe(a.nom)).join(" et ")}`}</span> : <span className="qui"><Av e={autres[0]} petit /><span>{autres.map((a) => prenomDe(a.nom)).join(" et ")}, {dureeChrono(t.fait)}</span></span>}{t.prevu ? <Reste t={t} /> : <span>Depuis {heureDe(actifs[0].debut)}</span>}</span>
        <Avancement t={t} couleur={mien ? VERT : BLEU} />
      </span>
    );
  }
  const fait = bon.taches.reduce((s, t) => s + t.fait, 0), pour = bon.pour;
  if (fait > 0 && !pour) {
    const t = { fait, prevu, trop: false, part: prevu ? Math.min(100, (fait / prevu) * 100) : 0 };
    return <span className="temps"><span><span>Déjà {dureeChrono(fait)}</span>{prevu && <span>sur {textePrevu(prevu)}</span>}</span><Avancement t={t} couleur={GRIS} /></span>;
  }
  const quand = pour ? (pour.employeId === moiId ? <b>À {heureDe(pour.debut)}</b> : <span>{prenomDe(pour.nom)}, à {heureDe(pour.debut)}</span>) : bon.avenir ? <span>À {heureDe(bon.datePrevue)}</span> : <span>{bon.taches.length ? "Pas commencé" : "Aucun travail inscrit"}</span>;
  return <span className="temps"><span>{quand}<span>{textePrevu(prevu)}</span></span></span>;
}

// objet : le travail montré dans l'aperçu
const choisi = ({ bon, tache }, objet) => objet?.bon.id === bon.id && (!tache?.actifs.length || objet.tache?.id === tache.id);
function Rang({ l, objet, choisir, moiId, maintenant, poincons, reprendre, sansBouton }) {
  const { bon, tache, n } = l, mien = tache?.actifs.some((a) => a.employeId === moiId), aide = !mien && tache?.actifs.length > 0;
  const bouton = !sansBouton && tache && moiId;
  return (
    <div className={`hor-rang${bouton ? "" : " simple"}`} aria-current={choisi(l, objet) || undefined}>
      <Vignette nom={tache?.vignette}><Icone nom="document" taille={20} /></Vignette>
      <button type="button" className="quoi" onClick={() => choisir(tache?.id || bon.id)}><NoBon {...bon} />{tache && <b>{tache.nom}</b>}<small>{bon.vehicule}</small></button>
      <Temps l={l} moiId={moiId} maintenant={maintenant} />
      {bouton && (
        <span className="action">
          {n > 1 && !mien && !aide && !reprendre
            ? <button type="button" className="hor-go" onClick={() => choisir(tache.id)} aria-label={`Choisir parmi les ${n} travaux du bon ${bon.numero}`}><Jouer />{n} travaux</button>
            : <BoutonChrono tache={tache} poincons={poincons} arreter={mien} aider={aide} texte={reprendre ? "Reprendre" : undefined} />}
        </span>
      )}
    </div>
  );
}

function Repli({ nom, dit, ouvert, children }) {
  const [deplie, setDeplie] = useState(false), montre = deplie || ouvert;
  return <><button type="button" className="replis" aria-expanded={montre} onClick={() => setDeplie(!montre)}>{nom} <span>{dit}</span><Icone nom="chevron" taille={15} /></button>{montre && children}</>;
}

// ---------- À faire ----------
// travaux : listeTravaux ; q : la recherche
export function VueTravaux({ travaux, internes, q, moiId, gerant, ...commun }) {
  const filtre = trouve(q), montrer = (lignes) => (q ? lignes.filter(filtre) : lignes);
  const rangs = (lignes, plus) => lignes.map((l) => <Rang key={l.cle} l={l} moiId={moiId} {...commun} {...plus} />);
  const [miens, reprendre, prevus, continuer, commencer, autres, prets] = [travaux.miens, travaux.reprendre ? [travaux.reprendre] : [], travaux.prevus, travaux.continuer, travaux.commencer, travaux.autres, travaux.prets].map(montrer);
  const avenir = travaux.avenir.map((j) => ({ ...j, lignes: montrer(j.lignes) })).filter((j) => j.lignes.length), nAvenir = avenir.reduce((n, j) => n + j.lignes.length, 0);
  const attendus = travaux.attendus.filter((p) => correspondRecherche(q, p.travail, p.vehicule)), taches = internes.filter((t) => correspondRecherche(q, t.nom, t.actifs.map((a) => a.nom)));
  const prevues = [...prevus.map((l) => prevuDuBon(l.bon) || l.bon.pour.duree), ...attendus.map((p) => p.duree)].reduce((s, x) => s + x, 0);
  const rien = ![miens, reprendre, prevus, continuer, commencer, autres, prets, avenir, attendus, taches].some((x) => x.length);
  if (rien) return <div className="vide"><span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : "crochet"} taille={26} couleur="var(--success)" /></span><p>{q ? "Aucun travail ne correspond à cette recherche." : "Aucun bon ouvert pour le moment."}</p></div>;
  return (
    <div>
      {taches.length > 0 && <><Groupe nom="Tâches internes" n={taches.length} couleur={MAUVE} droite="Sans bon" /><Internes taches={taches} moiId={moiId} {...commun} /></>}
      {miens.length > 0 && <div className="hor-miens"><Groupe nom="En ce moment" n={miens.length} couleur={VERT} />{rangs(miens)}</div>}
      {reprendre.length > 0 && <div className="hor-miens"><Groupe nom="À reprendre" n={1} couleur={VERT} droite="Ton dernier travail" />{rangs(reprendre, { reprendre: true })}</div>}
      {prevus.length + attendus.length > 0 && <Groupe nom="Prévu pour toi" n={prevus.length + attendus.length} couleur={BLEU} droite={`${dureeChrono(prevues)} de travail`} />}
      {rangs(prevus)}
      {attendus.map((p) => (
        <div key={p.id} className="hor-rang simple attendu">
          <Vignette nom={vignetteTravail(p.travail, estVr)} /><span className="quoi"><b>{p.travail}</b><small>{p.vehicule}</small></span>
          <span className="temps"><span><b>À {heureDe(p.debut)}</b><span>Le bon n&apos;est pas ouvert</span></span></span>
        </div>
      ))}
      {continuer.length > 0 && <Groupe nom="À continuer" n={continuer.length} couleur={AMBRE} droite="Personne dessus" />}{rangs(continuer)}
      {commencer.length > 0 && <Groupe nom="À commencer" n={commencer.length} couleur={AMBRE} droite="Personne dessus" />}{rangs(commencer)}
      {autres.length > 0 && <Groupe nom={gerant ? "En marche" : "Avec les autres"} n={autres.length} couleur={GRIS} />}{rangs(autres)}
      {prets.length > 0 && <Repli nom="Prêts" dit={`${prets.length}, ${prets.slice(0, 2).map((l) => l.bon.court || l.bon.client).join(" et ")}${prets.length > 2 ? "…" : ""}`} ouvert={!!q}>{rangs(prets, { sansBouton: true })}</Repli>}
      {nAvenir > 0 && <Repli nom="À venir" dit={avenir.length === 1 ? `${nAvenir}, ${avenir[0].libelle.toLowerCase()}` : `${nAvenir}, dont ${avenir[0].lignes.length} ${avenir[0].libelle.toLowerCase()}`} ouvert={!!q}>{avenir.map((j) => <Fragment key={j.cle}><p className="hor-date">{j.libelle}</p>{rangs(j.lignes)}</Fragment>)}</Repli>}
    </div>
  );
}

function Internes({ taches, moiId, maintenant, poincons }) {
  return (
    <div className="hor-internes">
      {taches.map((t) => {
        const mien = t.actifs.find((a) => a.employeId === moiId), autres = t.actifs.filter((a) => a !== mien), attend = poincons.occupe === `interne:${t.id}`;
        const dit = [mien && dureeChrono(tempsTravail({ actifs: [mien] }, maintenant).fait), ...autres.map((a) => prenomDe(a.nom))].filter(Boolean).join(", ");
        return (
          <button key={t.id} type="button" className={mien ? "vif" : undefined} aria-pressed={!!mien} disabled={poincons.bloque || !moiId} onClick={() => poincons.interne(t, !!mien)} title={mien ? "Arrêter ton chrono" : "Démarrer ton chrono"}>
            {mien ? <Icone nom="horloge" taille={16} /> : <Jouer />}{attend ? "Un instant…" : t.nom}{dit && !attend && <small>{dit}</small>}{mien && !attend && <em>Arrêter</em>}
          </button>
        );
      })}
    </div>
  );
}

// ---------- L'équipe ----------
// groupes, absents : equipeEnCe ; commencer, continuer : les bons que personne
// n'a pris
export function VueEquipe({ groupes, absents, commencer, continuer, q, acces, objet, choisir, ...commun }) {
  const garde = ({ e, chrono, fait }) => correspondRecherche(q, e.nom, e.nomRole, chrono?.numero, chrono?.client, chrono?.travail, chrono?.vehicule, fait.titre), montres = groupes.map((g) => ({ ...g, membres: g.membres.filter(garde) })).filter((g) => g.membres.length);
  const [libres, entames] = [commencer, continuer].map((l) => (q ? l.filter(trouve(q)) : l)), sans = absents.filter((e) => correspondRecherche(q, e.nom, e.nomRole));
  const rang = ({ e, chrono, autres, fait, droite, cle }) => {
    const t = chrono?.temps, poste = e.journee[0], id = chrono?.bonId ? chrono.tacheId : null;
    const qui = <><b>{e.nom}</b><small>{cle !== "FINI" && poste ? `Au travail depuis ${heureDe(poste.debut)}` : e.nomRole}</small></>;
    return (
      <div key={e.id} className="hor-rang equipe" aria-current={(id && objet?.tache?.id === id) || undefined}>
        <Av e={e} couleur={GROUPES_EQUIPE[cle].couleur} />
        {id ? <button type="button" className="quoi" onClick={() => choisir(id)}>{qui}</button> : acces.fiches ? <Link className="quoi" href={`/gerant/employes?voir=${e.id}`}>{qui}</Link> : <span className="quoi">{qui}</span>}
        <span className="fait"><Vignette nom={chrono?.vignette}><Icone nom={fait.icone} taille={20} /></Vignette><span>{chrono?.numero && <NoBon {...chrono} />}<b>{fait.titre}</b><small>{fait.sous}{autres > 0 && `, et ${autres} autre${autres > 1 ? "s" : ""} chrono${autres > 1 ? "s" : ""}`}</small></span></span>
        {(t || droite) && <span className="temps">
          {!t ? <span><span className={droite === "En retard" ? "danger" : undefined}>{droite}</span></span> : t.prevu ? <><span><span>{dureeChrono(t.fait)} sur {dureeChrono(t.prevu)}</span><Reste t={t} /></span><Avancement t={t} couleur={BLEU} /></> : <span><b>{dureeChrono(t.fait)}</b>{chrono.genre === "bon" && <span>Temps prévu inconnu</span>}</span>}
        </span>}
      </div>
    );
  };
  const rangs = (lignes) => lignes.map((l) => <Rang key={l.cle} l={l} objet={objet} choisir={choisir} moiId={null} sansBouton {...commun} />);
  return (
    <div>
      {montres.map((g) => <Fragment key={g.cle}><Groupe nom={GROUPES_EQUIPE[g.cle].nom} n={g.membres.length} couleur={GROUPES_EQUIPE[g.cle].couleur} />{g.membres.map(rang)}</Fragment>)}
      {sans.length > 0 && <p className="hor-absents">Rien de poinçonné aujourd&apos;hui : {sans.map((e) => e.nom).join(", ")}.</p>}
      {entames.length > 0 && <Groupe nom="Bons à continuer" n={entames.length} couleur={BLEU} droite="Personne dessus" />}{rangs(entames)}
      {libres.length > 0 && <Groupe nom="Bons à commencer" n={libres.length} couleur={BLEU} droite="Personne dessus" />}{rangs(libres)}
      {!montres.length && !sans.length && !entames.length && !libres.length && <div className="vide"><p>{q ? "Personne ne correspond à cette recherche." : "Aucun employé encore."}</p></div>}
    </div>
  );
}

// ---------- Ma journée ----------
const ICONES = { arrivee: "horloge", depart: "sortie", interne: "outils", pause: "tasse", bon: "outils", prevu: "outils" };
export function VueMaJournee({ moi, regles, semaine, aujourdhui, temps, quarts }) {
  const { maintenant } = temps, fenetre = fenetreJournee(aujourdhui, regles, [moi], maintenant), { debut, fin, diner } = fenetre, ici = heureDecimale(maintenant), pct = (h) => `${((h - debut) / (fin - debut)) * 100}%`;
  const fil = filJournee(moi, maintenant), jours = joursMontres(semaine, regles.heures, [moi]), total = heuresJours(moi, semaine, temps), haut = Math.max(10, ...jours.map((j) => heuresJour(moi, j, temps)));
  const genres = new Set(moi.journee.map((s) => s.genre));
  return (
    <>
      <div className="emp-jour hor-jour">
        <div className="heures" aria-hidden="true">
          {Array.from({ length: fin - debut - 1 }, (_, i) => debut + i + 1).map((h) => <span key={h} style={{ left: pct(h) }}>{Math.abs(h - ici) >= 0.75 && libelleHeure(h)}</span>)}
          {ici >= debut && ici <= fin && <span className="mnt" style={{ left: pct(ici) }}>{heureDe(maintenant)}</span>}
        </div>
        <Piste e={moi} fenetre={fenetre} maintenant={maintenant} textes />
      </div>
      <p className="emp-legende">
        <span><i className="bon" />Sur un bon</span>
        {genres.has("interne") && <span><i className="interne" />Tâche interne</span>}
        {quarts && <span><i className="poste" />En poste</span>}
        {genres.has("pause") && <span><i className="pause" />Pause</span>}
        {diner && <span><i className="diner" />Dîner</span>}
        {moi.prevus.length > 0 && <span><i className="prevu" />Prévu pour toi</span>}
      </p>
      {fil.length > 0 ? (
        <ul className="hor-fil">
          {fil.map((x) => (
            <li key={x.cle} className={x.genre === "prevu" ? "futur" : undefined}>
              <b>{x.heure}</b><Vignette nom={x.travail && vignetteTravail(x.travail, estVr)}><Icone nom={x.diner ? "diner" : ICONES[x.genre]} taille={20} /></Vignette>
              <span>{x.numero && <NoBon {...x} />}<b>{x.titre}</b>{x.sous && <small>{x.sous}</small>}</span>
              <b className={x.vif ? "vif" : undefined}>{x.heures === null ? "" : x.genre === "prevu" ? textePrevu(x.heures) : dureeChrono(x.heures)}</b>
            </li>
          ))}
        </ul>
      ) : <p className="hor-absents">Rien de poinçonné encore aujourd&apos;hui.</p>}
      <Groupe nom="Ta semaine" n={`${total ? texteHeures(total) : "rien encore"} sur ${SEMAINE_NORMALE}`} couleur={VERT} />
      <div className="hor-sem" style={{ "--j": jours.length }}>
        {jours.map((j) => { const h = heuresJour(moi, j, temps); return <span key={j} className={j === aujourdhui ? "auj" : undefined}><i><u style={{ height: `${(h / haut) * 100}%` }} /></i><b>{h ? texteHeures(h) : "\u00a0"}</b>{jourCourt(j)}</span>; })}
      </div>
    </>
  );
}
