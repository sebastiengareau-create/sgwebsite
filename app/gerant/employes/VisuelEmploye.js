"use client";

// Les morceaux de l'accueil des Employés : la pastille de chacun (sa photo ou
// ses initiales, et son état), ce qu'il fait, sa journée heure par heure et la
// barre de sa semaine. Styles : .emp, globals.css.

import { heureDecimale, libelleHeure } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { ETATS_EMPLOYE as ETATS, groupeEmploye, heureDe, urlPhotoEmploye } from "@/lib/employesVisuel";
import { couleurRole } from "@/lib/equipeVisuel";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import { Icone } from "../../components/StyleSection";

export const SEMAINE_NORMALE = 40; // au-delà, taux et demi (lib/heuresPaie.js)

export const initiales = (nom) => { const m = nom.replace(/\s*\(.*\)\s*$/, "").trim().split(/\s+/); return `${m[0]?.[0] || "?"}${m.length > 1 ? m[m.length - 1][0] : ""}`.toUpperCase(); };

export function AvatarEmploye({ e, acces }) {
  return (
    <i className="av" style={{ "--q": couleurRole(e.role), "--c": ETATS[groupeEmploye(e, acces)].couleur }} aria-hidden="true">
      {e.photoLe ? <img src={urlPhotoEmploye(e)} alt="" /> : initiales(e.nom)}
      {acces.pointage && e.actif && <u />}
    </i>
  );
}

// fait : texteFait
export const ImageFait = ({ fait, taille = 20 }) => <span className="im">{fait.image ? <img src={imageTravail(fait.image)} alt="" /> : <Icone nom={fait.icone} taille={taille} />}</span>;

export const Jauge = ({ part, couleur }) => <span className="jauge" style={{ "--g": couleur }} aria-hidden="true"><u style={{ width: `${Math.min(100, Math.max(0, part))}%` }} /></span>;

// Sa journée : son quart, ses pauses, ses travaux, et ce que le calendrier lui
// réserve. fenetre : fenetreJournee ; textes : les travaux nommés sur la piste
export function Piste({ e, fenetre: { debut: a, fin: b, diner }, maintenant, textes = false }) {
  const pct = (h) => ((h - a) / (b - a)) * 100, ici = heureDecimale(maintenant);
  const place = (de, a2) => ({ left: `calc(${pct(de)}% + 1px)`, width: `max(3px, calc(${pct(a2) - pct(de)}% - 2px))` });
  const segments = e.journee.map((s) => ({ ...s, de: heureDecimale(s.debut), a: s.fin ? heureDecimale(s.fin) : ici })).filter((s) => s.a >= s.de);
  const rang = { poste: 0, pause: 1, interne: 2, bon: 3 };
  const quand = (s) => `${libelleHeure(s.de)} à ${s.fin ? heureDe(s.fin) : "maintenant"}`;
  const noms = { poste: "En poste", pause: "Pause", interne: "Tâche interne", bon: "Sur un bon" };
  return (
    <span className="emp-piste" style={{ "--n": b - a }}>
      {diner && <i className="diner" style={place(diner.debut, diner.fin)} />}
      {e.prevus.map((p) => { const de = heureDecimale(p.debut), fin = de + p.duree; return fin > ici && <i key={p.id} className="prevu" style={place(Math.max(de, ici), Math.min(fin, b))} title={`Prévu à ${libelleHeure(de)} : ${p.travail}, ${p.vehicule}`}>{textes && <Bloc travail={p.travail} vehicule={p.vehicule} />}</i>; })}
      {segments.sort((x, y) => rang[x.genre] - rang[y.genre]).map((s) => (
        <i key={`${s.genre}${s.id}`} className={s.genre} style={place(s.de, s.a)} title={`${[s.genre === "pause" && s.diner ? "Dîner" : s.travail || noms[s.genre], s.vehicule].filter(Boolean).join(", ")} : ${quand(s)}`}>
          {textes && s.genre === "bon" && <Bloc travail={s.travail} vehicule={s.vehicule} />}
        </i>
      ))}
      {ici >= a && ici <= b && <i className="trait" style={{ left: `${pct(ici)}%` }} />}
    </span>
  );
}
const Bloc = ({ travail, vehicule }) => <><img src={imageTravail(vignetteTravail(travail, estVr))} alt="" /><span><b>{travail}</b><small>{vehicule}</small></span></>;
