"use client";

// Les points d'une section de l'inspection : un clic par état ; la mesure, ce
// qu'on a vu, le travail recommandé et les photos dans « Détails ».

import { useState } from "react";
import { ETATS_POINT, avecUnite, estARecommander, etatPropose, resume } from "@/lib/grillesInspection";
import { useChoixPhoto } from "@/app/components/ChoixPhoto";
import { Champ, Icone, Section, dateCourte } from "@/app/components/PiecesPage";

// Dans l'ordre où le technicien les cherche (noms du profil au besoin : ETATS_POINT)
export const COULEURS_ETAT = { OK: "#2f8f4f", SURVEILLER: "#b7791f", URGENT: "#c0392b", NA: "#6b7280" };

export default function PointsInspection({ id, section, inspId, remplissable, comptoir, seuils, historique, onToutOk, onAjouter, ...gestes }) {
  const r = resume(section.points), [ajout, setAjout] = useState(null), [occupe, setOccupe] = useState(false); // ajout : texte du nouveau point
  async function ajouter(e) {
    e.preventDefault();
    if (!ajout?.trim()) return;
    setOccupe(true);
    if (await onAjouter(section.titre, ajout.trim())) setAjout(null);
    setOccupe(false);
  }
  return (
    <Section id={id} icone={r.aVerifier ? "listePlate" : "crochet"} titre={section.titre}
      droite={<span className="insp-tete">{r.total - r.aVerifier} sur {r.total}{remplissable && r.aVerifier > 0 && <button type="button" className="bon-bouton" onClick={() => onToutOk(section)}>Le reste : {ETATS_POINT.OK.libelle}</button>}</span>}>
      <div className="insp-points">{section.points.map((p) => <Point key={p.id} point={p} precedent={historique[p.libelle.toLowerCase()]} {...{ inspId, remplissable, comptoir, seuils }} {...gestes} />)}</div>
      {remplissable && (ajout === null ? <button type="button" className="insp-plus" onClick={() => setAjout("")}>+ Ajouter un point</button> : (
        <form className="insp-ajout" onSubmit={ajouter}>
          <input autoFocus className="champ" value={ajout} maxLength={120} placeholder="Support de pare-chocs" aria-label={`Nouveau point dans ${section.titre}`} onChange={(e) => setAjout(e.target.value)} />
          <button type="submit" className="bon-bouton plein" disabled={occupe || !ajout.trim()}>Ajouter</button><button type="button" className="bon-bouton" onClick={() => setAjout(null)}>Annuler</button>
        </form>
      ))}
    </Section>
  );
}

function Point({ point: p, inspId, remplissable, comptoir, seuils, precedent, onMaj, onPhotos, onRetirerPhoto, onSupprimer }) {
  // Point avec unité (plaquettes, pneus, batterie…) : la mesure se prend sur la
  // ligne même, et l'état est proposé selon les seuils (Paramètres)
  const enLigne = !!p.unite, propose = etatPropose(p.mesure, p.unite, seuils), rempli = !!((!enLigne && p.mesure) || p.constat || p.recommandation || p.photos.length);
  const [ouvert, setOuvert] = useState(estARecommander(p) || rempli), [envoi, setEnvoi] = useState(false);
  const photo = useChoixPhoto(async (fichiers) => { setEnvoi(true); await onPhotos(p.id, fichiers); setEnvoi(false); }, { multiple: true });
  const maj = (champs) => onMaj(p.id, champs), aVoir = (etat) => etat === "SURVEILLER" || etat === "URGENT";
  function choisir(etat) {
    if (etat === p.etat) return;
    maj({ etat });
    if (aVoir(etat)) setOuvert(true);
  }
  // Mesure enregistrée : sur un point pas encore vérifié, l'état proposé
  // s'applique du même coup (le technicien peut le changer)
  function mesurer(mesure) {
    const pr = etatPropose(mesure, p.unite, seuils);
    if (!pr || p.etat) return maj({ mesure });
    if (aVoir(pr.etat)) setOuvert(true);
    return maj({ mesure, etat: pr.etat });
  }
  const photos = (p.photos.length > 0 || remplissable) && (
    <div className="jointes">
      {p.photos.map((ph) => (
        <span key={ph.id} className="page">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <a href={`/api/inspections/${inspId}/photos/${ph.id}`} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand"><img src={`/api/inspections/${inspId}/photos/${ph.id}`} alt={`Photo : ${p.libelle}`} loading="lazy" /></a>
          {remplissable && <button type="button" onClick={() => onRetirerPhoto(p.id, ph.id)} aria-label="Retirer la photo">✕</button>}
        </span>
      ))}
      {remplissable && <button type="button" className={`ajouter${p.photos.length ? "" : " seul"}`} disabled={envoi} onClick={photo.ouvrir}><Icone nom="camera" taille={18} />{envoi ? "Envoi…" : "Photo"}</button>}
      {photo.element}
    </div>
  );
  return (
    <div className="insp-point" style={p.etat ? { "--c": COULEURS_ETAT[p.etat] } : undefined}>
      <div className="nom">
        <b>{p.libelle}{p.ajoute && <small>ajouté</small>}</b>
        {remplissable ? <button type="button" className={`plus${rempli ? " plein" : ""}`} aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{ouvert ? "Fermer" : p.photos.length ? `Détails, ${p.photos.length} photo${p.photos.length > 1 ? "s" : ""}` : "Détails"}</button>
          : <>{enLigne && p.mesure && <small>{avecUnite(p.mesure, p.unite)}</small>}<span className="abo-etat" style={{ "--c": p.etat ? COULEURS_ETAT[p.etat] : "#6b7280" }}>{p.etat ? ETATS_POINT[p.etat].libelle : "Non vérifié"}</span></>}
      </div>
      {precedent && <p className="avant" style={precedent.etat ? { "--c": COULEURS_ETAT[precedent.etat] } : undefined}>Le {dateCourte(precedent.date)} : <b>{[precedent.mesure && avecUnite(precedent.mesure, precedent.unite), precedent.etat && ETATS_POINT[precedent.etat].libelle].filter(Boolean).join(", ")}</b></p>}
      {remplissable && enLigne && (
        <div className="mesure">
          <label>Mesure <ChampEnregistre valeur={p.mesure ?? ""} inputMode="decimal" aria-label={`Mesure : ${p.libelle} (${p.unite})`} placeholder={p.unite === "mm" ? "3" : p.unite === "V" ? "12,6" : "5"} onEnregistrer={mesurer} /> {p.unite}</label>
          {propose && (p.etat === propose.etat ? <span>{propose.regle}</span> : p.etat && p.etat !== "NA" && <span style={{ "--c": COULEURS_ETAT[propose.etat] }}>{propose.regle} : plutôt <em>{ETATS_POINT[propose.etat].libelle}</em> <button type="button" onClick={() => choisir(propose.etat)}>Appliquer</button></span>)}
        </div>
      )}
      {remplissable && <div className="insp-etats" role="group" aria-label={`État : ${p.libelle}`}>{Object.entries(COULEURS_ETAT).map(([etat, couleur]) => <button key={etat} type="button" aria-pressed={p.etat === etat} style={{ "--c": couleur }} onClick={() => choisir(etat)}>{ETATS_POINT[etat].libelle}</button>)}</div>}
      {(remplissable ? ouvert : rempli) && (
        <div className="insp-details">
          {remplissable ? (
            <>
              {!enLigne && <Champ label="Mesure"><ChampEnregistre valeur={p.mesure ?? ""} placeholder="32 lb/po²" onEnregistrer={(mesure) => maj({ mesure })} /></Champ>}
              <div className={enLigne ? "tout" : undefined}><Champ label="Ce que tu as vu (le client le lit)"><ChampEnregistre valeur={p.constat ?? ""} placeholder="Usure avancée, fissures" onEnregistrer={(constat) => maj({ constat })} /></Champ></div>
              {(estARecommander(p) || p.recommandation) && <><div className={comptoir ? undefined : "tout"}><Champ label="Travail recommandé"><ChampEnregistre valeur={p.recommandation ?? ""} placeholder="Remplacer les plaquettes avant" onEnregistrer={(recommandation) => maj({ recommandation })} /></Champ></div>{comptoir && <Champ label="Prix avant taxes"><ChampEnregistre valeur={p.prixEstime ?? ""} inputMode="decimal" placeholder="0,00" onEnregistrer={(prixEstime) => maj({ prixEstime })} /></Champ>}</>}
            </>
          ) : [["Mesure", !enLigne && p.mesure], ["Constat", p.constat], ["Recommandé", p.recommandation]].map(([nom, v]) => v && <p key={nom}><span>{nom} : </span>{v}</p>)}
          {photos}
          {remplissable && p.ajoute && <p><button type="button" className="bon-lien" onClick={() => onSupprimer(p.id)}>Retirer ce point</button></p>}
        </div>
      )}
    </div>
  );
}

// Champ enregistré quand on le quitte (ou Entrée), seulement s'il a changé
export function ChampEnregistre({ valeur, onEnregistrer, multiligne = false, ...reste }) {
  const [texte, setTexte] = useState(String(valeur ?? "")), [base, setBase] = useState(String(valeur ?? ""));
  // Valeur changée ailleurs (ex. remise comme avant après une erreur)
  if (String(valeur ?? "") !== base) { setBase(String(valeur ?? "")); setTexte(String(valeur ?? "")); }
  async function enregistrer() {
    if (texte.trim() !== base.trim() && await onEnregistrer(texte.trim()) === false) setTexte(base);
  }
  const commun = { value: texte, onChange: (e) => setTexte(e.target.value), onBlur: enregistrer, className: "champ", ...reste };
  return multiligne ? <textarea rows={3} {...commun} /> : <input {...commun} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />;
}
