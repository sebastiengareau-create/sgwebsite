"use client";

// La grille du calendrier, à l'échelle des heures : une colonne par jour (vue
// « Semaine ») ou par mécanicien (vue « Jour »), à la largeur de ce qu'elle
// contient. Un bloc dit l'heure, le client, le véhicule et le travail selon sa
// place, dans la couleur de son état. Sur un petit écran, une seule colonne :
// les en-têtes choisissent laquelle. Trop de rendez-vous en même temps pour la
// place : la grille défile de côté, les heures restent visibles.
// Un rendez-vous se déplace en le glissant, au quart d'heure près : à la souris
// tout de suite ; au doigt, une fois choisi (un premier toucher le choisit).
// Styles : .cal-*, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ETATS_RDV as ETATS, LEGENDE, SANS_EMPLOYE, bornesGrille, chargeEmploye, dinerDuJour, disposerCouloirs, enHeures, etatRdv, heureDecimale, heureDepot, heuresDuJour, jourCourt, jourLong, journee,
  libelleDuree, libelleHeure, motifCourt, numeroJour, portionDuJour, rdvDeplacable,
} from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { nomCourtVehicule, nomVehicule } from "@/lib/clientsVisuel";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { Icone } from "../../components/StyleSection";
import { Avatar, Jauge, imageRdv } from "./VuesCalendrier";

const HEURE = 66; // hauteur d'une heure, en pixels
const PETIT = 27; // et du plus petit bloc
const COULOIR = 54, COLONNE = 88; // largeur minimale d'un bloc, d'une colonne
const HEURES = 47, MARGE = 10; // largeur des heures à gauche, marge à droite (.cal-corps)
const BORD = 90; // la page défile quand on glisse aussi près du haut ou du bas

// Glisser un bloc. → { glisse : { r, cible: { cle, jour, employeId, heure } |
// null }, attraper, vientDeGlisser }
function useGlisser({ colonnes, choisi, debut, fin, boite, onDeplacer }) {
  const [glisse, setGlisse] = useState(null);
  const depose = useRef(0), arreter = useRef(null);
  useEffect(() => () => arreter.current?.(), []);

  function attraper(e, r) {
    if (e.button !== 0 || !rdvDeplacable(r) || (e.pointerType !== "mouse" && r.id !== choisi)) return;
    const { clientX: x0, clientY: y0, pointerId } = e, prise = y0 - e.currentTarget.getBoundingClientRect().top;
    let actif = false, cible = null;
    function bouger(ev) {
      if (ev.pointerId !== pointerId) return;
      if (!actif) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        actif = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }
      ev.preventDefault();
      const el = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.dataset?.col), col = el && colonnes.find((c) => c.cle === el.dataset.col);
      cible = col ? { cle: col.cle, jour: col.jour, employeId: col.employeId, heure: heureDepot({ y: ev.clientY - el.getBoundingClientRect().top - prise, debutGrille: debut, finGrille: fin, hauteurHeure: HEURE, dureeMinutes: r.duree }) } : null;
      setGlisse({ r, cible });
      if (ev.clientY < BORD) window.scrollBy(0, -16);
      else if (ev.clientY > window.innerHeight - BORD) window.scrollBy(0, 16);
      const cadre = boite.current.getBoundingClientRect();
      if (ev.clientX > cadre.right - 36) boite.current.scrollBy(14, 0);
      else if (ev.clientX < cadre.left + HEURES + 36) boite.current.scrollBy(-14, 0);
    }
    function terminer(deposer) {
      window.removeEventListener("pointermove", bouger);
      window.removeEventListener("pointerup", lacher);
      window.removeEventListener("pointercancel", annuler);
      window.removeEventListener("keydown", touche);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      arreter.current = null;
      setGlisse(null);
      if (!actif) return;
      depose.current = Date.now();
      if (deposer && cible) onDeplacer(r, { jour: cible.jour, employeId: cible.employeId, heure: cible.heure });
    }
    const lacher = (ev) => ev.pointerId === pointerId && terminer(true);
    const annuler = (ev) => ev.pointerId === pointerId && terminer(false);
    const touche = (ev) => ev.key === "Escape" && terminer(false);
    arreter.current?.();
    arreter.current = () => terminer(false);
    window.addEventListener("pointermove", bouger, { passive: false });
    window.addEventListener("pointerup", lacher);
    window.addEventListener("pointercancel", annuler);
    window.addEventListener("keydown", touche);
  }
  // Le clic qui suit un dépôt n'ouvre pas l'aperçu
  return { glisse, attraper, vientDeGlisser: () => Date.now() - depose.current < 400 };
}

// colonnes : [{ cle, jour, liste, libre, employeId, qui }] — employeId : absent,
// la colonne d'un jour ; libre : la prochaine place, { id, debut, fin, href }.
// jour : celui montré sur un petit écran ; mec : un seul mécanicien est montré
// (son id) ; onJour(jour, déjà montré) ; onDeplacer(r, { jour, heure, employeId })
export default function GrilleCalendrier({ colonnes, jour, parEmploye, mec, regles, maintenant, choisi, equipe, onJour, onOuvrir, onDeplacer }) {
  const aujourdhui = cleJourQuebec(maintenant), heure = heureDecimale(maintenant);
  const { debut, fin } = bornesGrille(colonnes.map((c) => c.jour), regles.heures, colonnes.flatMap((c) => c.liste));
  const boite = useRef(null);
  const { glisse, attraper, vientDeGlisser } = useGlisser({ colonnes, choisi, debut, fin, boite, onDeplacer });
  const [seule, setSeule] = useState(null); // petit écran, vue « Jour » : la colonne choisie
  const montree = parEmploye ? (colonnes.find((c) => c.cle === seule) || colonnes.find((c) => c.liste.some((r) => r.id === choisi)) || colonnes.find((c) => c.liste.length) || colonnes[0]).cle : jour;
  const colonne = (cle) => boite.current?.querySelector(`[data-col="${cle}"]`);
  const estMontree = (cle) => !!colonne(cle)?.offsetParent;
  // La grille défile de côté : la journée d'aujourd'hui d'abord
  const cles = colonnes.map((c) => c.cle).join();
  useEffect(() => {
    const col = !parEmploye && colonne(aujourdhui), cadre = boite.current;
    if (!col?.offsetParent || cadre.scrollWidth <= cadre.clientWidth) return;
    cadre.scrollLeft = Math.max(0, col.offsetLeft + col.offsetWidth + MARGE - cadre.clientWidth);
  }, [cles]); // eslint-disable-line react-hooks/exhaustive-deps

  const haut = (h) => (h - debut) * HEURE, hauteur = haut(fin);
  const bande = (a, b) => { const de = Math.max(a, debut), jusqua = Math.min(b, fin); return jusqua > de ? { top: haut(de), height: (jusqua - de) * HEURE } : null; };
  const ici = colonnes.some((c) => c.jour === aujourdhui) && heure >= debut && heure <= fin;
  const disposees = colonnes.map((c) => ({ ...c, ...disposerCouloirs(c.libre ? [...c.liste, c.libre] : c.liste, PETIT / HEURE) }));
  const minimum = (c) => Math.max(COLONNE, c.max * COULOIR);
  const largeurs = disposees.map((c) => `minmax(${minimum(c)}px, ${parEmploye ? 1 : Math.min(4, Math.max(c.max, 1.5))}fr)`).join(" ");
  const etendue = { "--cols": largeurs, "--large": `${HEURES + MARGE + disposees.reduce((t, c) => t + minimum(c), 0)}px`, "--seule": `${HEURES + MARGE + minimum(disposees.find((c) => c.cle === montree) || disposees[0])}px` };
  const place = (c, r) => {
    const { couloir, sur } = c.places.get(r.id);
    return { top: haut(r.debut) + 1, height: Math.max(PETIT, (r.fin - r.debut) * HEURE) - 3, left: `calc(${(couloir / sur) * 100}% + 2px)`, width: `calc(${100 / sur}% - 4px)` };
  };

  return (
    <>
      <div ref={boite} className="cal-grille" style={etendue}>
        <div className={`cal-jours${parEmploye ? " cal-mecs" : ""}${colonnes.length > 5 ? " serre" : ""}`} style={{ "--nj": colonnes.length }}>
          {disposees.map((c) => {
            const actif = c.cle === montree ? "actif" : "";
            if (parEmploye) {
              const { prises, total } = chargeEmploye(c.jour, c.liste, regles);
              return (
                <button key={c.cle} type="button" className={actif} onClick={() => setSeule(c.cle)} title={c.qui ? `${c.qui.nom} : ${libelleHeure(prises)} sur ${libelleHeure(total)}` : "Pas encore confiés à un mécanicien"}>
                  <span className="d"><Avatar m={c.qui} /><b>{c.qui?.prenom || "À assigner"}</b><small>{c.qui ? (prises ? libelleDuree(prises) : "libre") : c.liste.length}</small></span>
                  <Jauge part={c.qui && total ? (prises / total) * 100 : 0} couleur={c.qui?.teinte || SANS_EMPLOYE} />
                </button>
              );
            }
            const { ouvert, part } = journee(c.jour, c.liste, regles, maintenant);
            const siennes = mec && chargeEmploye(c.jour, c.liste, regles), pris = siennes ? (siennes.total ? Math.round((siennes.prises / siennes.total) * 100) : 0) : part;
            return (
              <button key={c.cle} type="button" className={`${c.jour === aujourdhui ? "auj " : ""}${actif}`} onClick={() => onJour(c.jour, estMontree(c.cle))} title={`${jourLong(c.jour)}${ouvert ? ` : ${pris} % des heures prises` : ""}`}>
                <span className="d"><span>{jourCourt(c.jour)}<b>{numeroJour(c.jour)}</b></span><small>{ouvert || c.liste.length ? `${c.liste.length} rdv` : "Fermé"}</small></span>
                <Jauge part={pris} />
              </button>
            );
          })}
        </div>
        <div className="cal-corps" style={{ "--heure": `${HEURE}px` }}>
          <div className="cal-heures" style={{ height: hauteur }}>
            {Array.from({ length: fin - debut }, (_, i) => debut + i).map((h) => (ici && Math.abs(h - heure) < 0.36 ? null : <span key={h} style={{ top: haut(h) + 1 }}>{h} h</span>))}
            {ici && <span className="mnt" style={{ top: haut(heure) }}>{libelleHeure(heure)}</span>}
          </div>
          {disposees.map((c) => {
            const h = heuresDuJour(regles.heures, c.jour), diner = dinerDuJour(h, regles.diner);
            const fermees = (h ? [bande(0, enHeures(h.ouverture)), bande(enHeures(h.fermeture), 24)] : [bande(0, 24)]).filter(Boolean);
            const cible = glisse?.cible?.cle === c.cle && glisse.cible;
            return (
              <div key={c.cle} data-col={c.cle} className={`cal-col${c.jour === aujourdhui && !parEmploye ? " auj" : ""}${c.cle === montree ? " montre" : ""}`} style={{ height: hauteur }}>
                {fermees.map((b, i) => <span key={i} className="cal-ferme" style={b} title="Fermé" />)}
                {diner && <span className="cal-diner" style={bande(diner.debut, diner.fin)} title="Dîner" />}
                {regles.periodes.map((p) => {
                  const portion = portionDuJour(p, c.jour), b = portion && bande(portion.debut, portion.fin);
                  return b && <div key={p.id} className="cal-bloque" style={{ ...b, height: b.height - 3 }}><Icone nom="bloque" taille={18} />{p.motif || "Bloqué"}{portion.fin - portion.debut < 23 && <small>{libelleHeure(portion.debut)} à {libelleHeure(portion.fin)}</small>}</div>;
                })}
                {c.jour === aujourdhui && ici && <span className="cal-mnt" style={{ top: haut(heure) }} />}
                {c.libre && <Link href={c.libre.href} className="cal-rdv libre" style={place(c, c.libre)} title="Prochaine place libre : y donner un rendez-vous"><span><Icone nom="plus" taille={17} />Libre<small>{libelleHeure(c.libre.debut)} à {libelleHeure(c.libre.fin)}</small></span></Link>}
                {c.liste.map((r) => (
                  <Bloc key={r.id} r={r} etat={etatRdv(r, maintenant)} m={!parEmploye && equipe.get(r.employeId)} style={place(c, r)} choisi={r.id === choisi} enMain={glisse?.r.id === r.id}
                    onPointerDown={(e) => attraper(e, r)} onClick={() => vientDeGlisser() || onOuvrir(r)} />
                ))}
                {cible && (
                  <div className="cal-depot" aria-hidden="true" style={{ top: haut(cible.heure) + 1, height: Math.max(PETIT, (glisse.r.duree / 60) * HEURE) - 3 }}>
                    <b>{libelleHeure(cible.heure)} à {libelleHeure(cible.heure + glisse.r.duree / 60)}</b><span>{glisse.r.nom}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="cal-legende">
        {LEGENDE.map((e) => <span key={e}><i style={{ "--c": ETATS[e].couleur }} />{ETATS[e].libelle}</span>)}
        <span><Icone nom="globe" taille={13} />Réservé en ligne</span>
        <span className="souris">Glisse un rendez-vous pour le déplacer.</span><span className="doigt">Touche un rendez-vous pour le voir ou le déplacer.</span>
      </p>
    </>
  );
}

function Bloc({ r, etat, m, style, choisi, enMain, onPointerDown, onClick }) {
  const e = ETATS[etat], [prenom, ...suite] = r.nom.trim().split(/\s+/), motif = motifCourt(r.motif), fin = libelleHeure(r.fin);
  const chronos = r.bon?.chronos, deplacable = rdvDeplacable(r);
  const titre = [`${libelleHeure(r.debut)} à ${fin}, ${r.nom} (${e.libelle.toLowerCase()})`, [r.vehicule?.annee, nomVehicule(r.vehicule), r.vehicule?.plaque].filter(Boolean).join(" "), motif,
    m && `Avec ${m.prenom}`, chronos && `${chronos.join(", ")} au travail`, r.source === "WEB" && "Réservé en ligne"].filter(Boolean).join("\n");
  return (
    <button id={`rdv-${r.id}`} type="button" title={titre} aria-current={choisi || undefined} onPointerDown={onPointerDown} onClick={onClick}
      className={["cal-rdv", etat === "FACTURE" && "fini", deplacable && "mobile", enMain && "en-main"].filter(Boolean).join(" ")} style={{ ...style, "--c": e.couleur }}>
      <span>
        <span className="q">{libelleHeure(r.debut)}<span className="fin">à {fin}</span>{chronos && <i />}{r.source === "WEB" && <Icone nom="globe" taille={12} />}</span>
        <b className="long">{r.nom}</b><b className="court"><i>{prenom}</i><i>{suite.join(" ")}</i></b>
        {r.vehicule && <small className="v">{nomCourtVehicule(r.vehicule, estVr)}</small>}
        <small className="t">{motif}</small>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageRdv(r)} alt="" draggable={false} />
    </button>
  );
}
