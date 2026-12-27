"use client";

// Aperçu d'un travail à côté de la liste (par-dessus la page au téléphone et à
// la tablette) : sa montre, qui y est, tous les travaux du bon avec leurs
// chronos, l'inspection à remplir et les pièces à prendre. Un seul gros bouton,
// d'après la situation : démarrer ou arrêter son chrono, ou ouvrir le bon.
// Styles : .facture-apercu, .bon-apercu, .fourn-apercu et .hor-apercu,
// globals.css.

import { Fragment } from "react";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { estVr } from "@/lib/client";
import { heureDe } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { ETATS_TRAVAIL, dureeChrono, etatTravail, tempsTravail, textePrevu } from "@/lib/horodateurVisuel";
import { numeroTexto } from "@/lib/textos";
import { vignettePiece } from "@/lib/visuelBon";
import BoutonTexto from "../components/BoutonTexto";
import { Icone } from "../components/StyleSection";
import { usePanneauApercu } from "../components/usePanneauApercu";
import { Jauge } from "../gerant/employes/VisuelEmploye";
import { Av, BLEU, BoutonChrono, Carre, GRIS, Jouer, Montre, Vignette } from "./MorceauxHorodateur";

// Où en est un travail du bon, sous son nom
function ditTravail(t, moiId, maintenant) {
  if (t.actifs.length) return t.actifs.map((a) => `${a.employeId === moiId ? "Toi" : prenomDe(a.nom)}, depuis ${heureDe(a.debut)}`).join(" ; ");
  const { fait, prevu } = tempsTravail(t, maintenant);
  if (fait < 1 / 60) return textePrevu(prevu) || "Pas commencé";
  const faits = prevu ? `${dureeChrono(fait)} sur ${dureeChrono(prevu)}` : `Déjà ${dureeChrono(fait)}`;
  return t.mien >= 1 / 60 && fait - t.mien >= 1 / 60 ? `${faits}, dont ${dureeChrono(t.mien)} toi` : faits;
}

// d : chargerHorodateur ; poincons : usePoincons ; choisir(id d'un travail)
export default function ApercuHorodateur({ bon, tache, d, maintenant, poincons, ouvert, choisir, fermer }) {
  const { cadre, fermer: croix, superpose } = usePanneauApercu(ouvert, fermer);
  const moiId = d.moi?.id || null, etat = ETATS_TRAVAIL[etatTravail(bon, tache, maintenant)], actifs = tache?.actifs || [];
  const mien = actifs.some((a) => a.employeId === moiId), la = actifs.filter((a) => a.employeId !== moiId).map((a) => ({ ...a, e: d.equipe.find((e) => e.id === a.employeId) })), n = bon.taches.length;
  const inspections = bon.taches.filter((t) => t.inspection).sort((a, b) => (b === tache) - (a === tache));
  return (
    <>
      {superpose && <div className="facture-voile" onClick={fermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu hor-apercu${ouvert ? " ouvert" : ""}`} aria-label={`Bon ${bon.numero}`} style={{ "--c": actifs.length ? etat.couleur : GRIS }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{[`Bon ${bon.numero}`, bon.client].filter(Boolean).join(", ")}</h2><span>{[tache?.nom, bon.vehicule].filter(Boolean).join(", ")}</span></div>
          <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.nom}</span>
          <button ref={croix} type="button" className="fermer" onClick={fermer} aria-label="Fermer l'aperçu">✕</button>
        </header>
        <div className="corps">
          {tache ? <div className="cadran"><Montre key={tache.id} tache={tache} bon={bon} moiId={moiId} depart={maintenant} /></div> : <p className="hor-absents">Aucun travail n&apos;est inscrit sur ce bon. Ouvre-le pour en ajouter un.</p>}
          {la.length > 0 && (
            <div className="bloc">
              {la.map((a) => <div key={a.id} className="qui-la"><Av e={a.e || a} couleur={etat.couleur} /><span><b>{a.nom}</b><small>Sur ce travail depuis {heureDe(a.debut)}{a.e?.journee[0]?.genre === "poste" && `, au poste depuis ${heureDe(a.e.journee[0].debut)}`}</small></span></div>)}
            </div>
          )}
          {!actifs.length && bon.pour && <p className="hor-pour"><Icone nom="calendrier" taille={16} />Prévu pour {bon.pour.employeId === moiId ? "toi" : prenomDe(bon.pour.nom)} à {heureDe(bon.pour.debut)}</p>}
          {!actifs.length && bon.pretLe && moiId && <p className="hor-pour"><Icone nom="crochet" taille={16} />Ce bon est prêt. Démarrer un chrono le remet en cours.</p>}
          {n > 0 && (
            <div className="bloc">
              <p className="t">Travaux du bon {bon.numero}<span>{n > 1 && `${n} travaux`}</span></p>
              {bon.taches.map((t, i) => {
                const moi = t.actifs.some((a) => a.employeId === moiId), dit = <>{t.nom}<small>{ditTravail(t, moiId, maintenant)}</small></>;
                return (
                  <div key={t.id} className={`tache${t.actifs.length ? " vive" : ""}`} aria-current={(n > 1 && t === tache) || undefined}>
                    <i>{i + 1}</i>
                    {n > 1 ? <button type="button" className="nom" onClick={() => choisir(t.id)}>{dit}</button> : <span className="nom">{dit}</span>}
                    {moiId && <BoutonChrono tache={t} poincons={poincons} arreter={moi} aider={!moi && t.actifs.length > 0} />}
                  </div>
                );
              })}
            </div>
          )}
          {inspections.map(({ id, inspection: x }) => (
            <div key={id} className="bloc">
              <Link className="insp" href={`/bons/${bon.id}/inspection/${x.id}?retour=horodateur`}>
                <span className="ic"><Icone nom="presse" taille={18} /></span>
                <span><b>{x.terminee ? "Inspection terminée" : x.faits ? "Continuer l'inspection" : "Ouvrir l'inspection"}</b><small>{pluriel(x.faits, "point")} vérifié{x.faits > 1 ? "s" : ""} sur {x.total}</small></span>
                <Icone nom="chevron" taille={16} />
                <Jauge part={x.total ? (x.faits / x.total) * 100 : 0} couleur={BLEU} />
              </Link>
            </div>
          ))}
          {bon.pieces.length > 0 && (
            <div className="bloc">
              <p className="t">Pièces du bon<span>{bon.pieces.some((p) => p.bo) && "Certaines sont à venir"}</span></p>
              <ul className="pieces">{bon.pieces.map((p) => <li key={p.id}><Vignette nom={vignettePiece(p.nom, p.categorie, estVr)} /><span>{p.nom}{p.bo && <small>En commande</small>}</span><b>{p.qte}</b></li>)}</ul>
            </div>
          )}
        </div>
        <Pied {...{ bon, tache, d, moiId, mien, la, poincons, inspection: inspections[0]?.inspection }} />
      </aside>
    </>
  );
}

function Pied({ bon, tache, d, moiId, mien, la, poincons, inspection }) {
  const { fiches, feuilles } = d.acces, page = `/bons/${bon.id}`, autre = !mien && la[0], occupe = tache && poincons.occupe === `tache:${tache.id}`;
  // Le gérant regarde le travail d'un autre : de quoi le joindre, plutôt que de
  // quoi s'y mettre (« Aider » reste à côté du travail)
  const suit = d.gerant && autre, demarre = moiId && tache && !mien && !suit, e = suit && fiches && autre.e, tel = e?.telephone?.replace(/[^\d+]/g, "");
  const attend = occupe && "Un instant…", ouvrir = <Link href={page}><Icone nom="document" taille={16} />Ouvrir le bon</Link>;
  const photo = tache && <button type="button" onClick={() => poincons.photo(bon.id, tache.id)} disabled={poincons.bloque}><Icone nom="camera" taille={16} />{poincons.occupe === `photo:${tache.id}` ? "Envoi…" : `Photo${tache.photos ? ` (${tache.photos})` : ""}`}</button>;
  const inspecter = inspection && <Link href={`${page}/inspection/${inspection.id}?retour=horodateur`}><Icone nom="presse" taille={16} />Inspection</Link>;
  const gestes = e
    ? [
      tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>,
      numeroTexto(e.telephone) ? <BoutonTexto telephone={e.telephone} message={`Bonjour ${prenomDe(e.nom)}, `} type="MESSAGE" libelle={<><Icone nom="bulle" taille={16} />Écrire</>} /> : <a href={`mailto:${e.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>,
      feuilles ? <Link href={`/gerant/feuilles-temps?employe=${e.id}`}><Icone nom="horloge" taille={16} />Ses heures</Link> : <Link href={`/gerant/employes?voir=${e.id}`}><Icone nom="personne" taille={16} />Sa fiche</Link>,
    ]
    : [photo, inspecter, (mien || demarre) && ouvrir].filter(Boolean);
  return (
    <div className="pied">
      {mien ? <button type="button" className="principal arret" onClick={() => poincons.poinconner(tache, true)} disabled={poincons.bloque}><Carre taille={14} />{attend || "Arrêter le chrono"}</button>
        : demarre ? <button type="button" className="principal depart" onClick={() => poincons.poinconner(tache, false)} disabled={poincons.bloque}><Jouer taille={15} />{attend || (autre ? `Aider ${prenomDe(autre.nom)}` : tache.fait ? "Reprendre le chrono" : "Démarrer le chrono")}</button>
          : <Link className="principal" href={page}><Icone nom="document" taille={18} />Ouvrir le bon</Link>}
      {gestes.length > 0 && <div className="autres" style={{ gridTemplateColumns: `repeat(${gestes.length}, minmax(0, 1fr))` }}>{gestes.map((g, i) => <Fragment key={i}>{g}</Fragment>)}</div>}
    </div>
  );
}
