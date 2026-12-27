"use client";

// Une tâche du bon, sur une ligne : ce que c'est, où elle en est, son temps et
// ses pièces. Ouverte : le chrono, les notes, les photos, le temps de chacun,
// et le reste sous « ••• » (nom, ordre, temps oublié, poste comptable…).
// Styles : .bon-tache, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { fourchetteLisible, heuresLisibles } from "@/lib/baremeTemps";
import { duree, heureBon, heuresFaites, jourBon, noms, pluriel } from "@/lib/bonsVisuel";
import { estVr } from "@/lib/client";
import { argent } from "@/lib/format";
import { compresserImage } from "@/lib/images";
import { tacheAuForfait } from "@/lib/kits";
import { formaterQte, montantLigne } from "@/lib/quantites";
import { tempsTache } from "@/lib/suiviBon";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import { useChoixPhoto } from "../components/ChoixPhoto";
import { Icone } from "../components/StyleSection";
import AjoutPiece from "./AjoutPiece";
import MenuBon from "./MenuBon";
import RetourPiece from "./RetourPiece";
import { appeler, nombreSaisi } from "./outilsBon";

const PRINCIPAL = "MAIN_OEUVRE"; // poste par défaut : facturé aux heures poinçonnées
const COMPTE_MAIN_OEUVRE = "4000"; // celui de lib/comptabilite.js, qui charge Prisma
const NOMS_POSTES_RESERVES = { 4000: "Main-d'œuvre", 4010: "Pièces" }; // absents de postesRevenu

// Qui y travaille, qui l'a fait, ou où elle en est : [point, texte]
function situation(tache, etat, verrouille) {
  const { qui } = tempsTache(tache);
  if (etat === "VIF") return ["vif", `${noms(qui) || "Quelqu'un"} y ${qui.length > 1 ? "travaillent" : "travaille"}`];
  const parQui = noms([...new Set(tache.entreesTemps.map((t) => t.employe?.nom).filter(Boolean))]);
  if (etat === "FAIT") return ["fini", parQui ? `Fait par ${parQui}` : verrouille ? "Fait" : "Terminé"];
  return etat === "COMMENCE" ? ["entame", `Commencé par ${parQui || "l'atelier"}`] : ["", "Pas commencé"];
}

// faites, prevues : heures ; la jauge jaunit passé le temps prévu
export function JaugeTemps({ faites, prevues }) {
  return prevues > 0 && <i className={`bon-jauge${faites > prevues * 1.02 ? " trop" : ""}`} aria-hidden="true"><u style={{ width: `${Math.min(100, (faites / prevues) * 100)}%` }} /></i>;
}

// etat : lib/suiviBon.js, etatTache ; prevues : heures prévues, ou null ;
// droits : { modifier, poinconner, arreterChrono, gerant } ; piecesParTache :
// les pièces s'ajoutent à la tâche (sinon, sur la carte des pièces seulement)
export default function TacheBon({ bonId, tache, index, etat, prevues, maintenant, ouverte, onBasculer, comptoir, verrouille, droits, moi, employes, postesRevenu, piecesParTache, inventaire, fournisseurs, peutCommander, onMonter, onDescendre, onSupprimer, onRechercherPieces, onRafraichir }) {
  const [volet, setVolet] = useState(null); // nom | temps | poste | piece | retour
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { fait, actifs } = tempsTache(tache);
  const faites = heuresFaites({ fait, actifs }, maintenant);
  const montant = tache.pieces.reduce((s, l) => s + montantLigne(l.qte, l.prix), 0);
  const [point, texte] = situation(tache, etat, verrouille);
  const poste = tache.categorieRevenu || PRINCIPAL;
  const modifiable = droits.modifier && !verrouille;
  // Pas d'horodateur sur une facture comptoir, sauf du temps déjà entré
  const avecTemps = !comptoir || tache.entreesTemps.length > 0;
  const monChrono = tache.entreesTemps.find((t) => t.employeId === moi && !t.fin);
  const photo = useChoixPhoto(ajouterPhotos, { multiple: true });

  useEffect(() => {
    if (!confirmation) return;
    const minuterie = setTimeout(() => setConfirmation(""), 4000);
    return () => clearTimeout(minuterie);
  }, [confirmation]);

  // Une action du serveur, puis la page relue ; → vrai si c'est fait
  async function agir(url, methode, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(url, methode, corps);
    setEnCours(false);
    if (!res.ok) { setErreur(res.erreur); return false; }
    onRafraichir();
    return true;
  }
  const modifierTache = (champs) => agir(`/api/bons/${bonId}/problemes/${tache.id}`, "PATCH", champs);

  // Plusieurs photos choisies d'un coup : envoyées une à une, arrêt à la
  // première refusée (les précédentes restent sur la tâche)
  async function ajouterPhotos(fichiers) {
    setErreur("");
    setEnCours(true);
    try {
      for (const fichier of fichiers) {
        const res = await appeler(`/api/bons/${bonId}/photos`, "POST", { problemeId: tache.id, dataUrl: await compresserImage(fichier) });
        if (!res.ok) { setErreur(res.erreur); return; }
      }
    } catch (e) {
      setErreur("Impossible de traiter cette photo : " + e.message);
    } finally {
      setEnCours(false);
      onRafraichir();
    }
  }
  const supprimerPhoto = (id) => window.confirm("Supprimer définitivement cette photo ?") && agir(`/api/bons/${bonId}/photos/${id}`, "DELETE");

  const basculerVolet = (nom) => { setErreur(""); setVolet((v) => (v === nom ? null : nom)); };
  const nomPoste = poste === PRINCIPAL ? "Main-d'œuvre" : postesRevenu.find((c) => c.numero === poste)?.nom || NOMS_POSTES_RESERVES[poste] || poste;

  return (
    <article className={`bon-tache${ouverte ? " ouverte" : ""}`}>
      <button type="button" className="rang" onClick={onBasculer} aria-expanded={ouverte}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageTravail(vignetteTravail([tache.description], estVr))} alt="" />
        <span className="nom"><b>{index + 1}. {tache.description}</b><small>{!comptoir && <><i className={point} />{texte}</>}</small></span>
        <span className="duree">{avecTemps && (faites > 0 ? <><span><b>{duree(faites)}</b>{prevues > 0 && ` / ${duree(prevues)}`}</span><JaugeTemps faites={faites} prevues={prevues} /></> : prevues > 0 && <span>Prévu : {duree(prevues)}</span>)}</span>
        <span className="droite">{tache.pieces.length > 0 && piecesParTache ? <><b>{argent(montant)}</b>{pluriel(tache.pieces.length, "pièce")}</> : tache.photos.length > 0 && pluriel(tache.photos.length, "photo")}</span>
        <span className="chev"><Icone nom="chevron" taille={16} /></span>
      </button>

      {ouverte && (
        <div className="detail">
          {tache.inspection && <LienInspection bonId={bonId} inspection={tache.inspection} />}
          {!verrouille && (
            <div className="actions">
              {droits.poinconner && avecTemps && (
                <button type="button" className={`bon-bouton ${monChrono ? "arret" : "plein"}`} disabled={enCours} onClick={() => agir(`/api/taches/${tache.id}/poinconner`, "POST", { action: monChrono ? "arreter" : "demarrer" })}>
                  <Icone nom="horloge" taille={16} />{monChrono ? "Arrêter mon poinçon" : "Démarrer mon poinçon"}
                </button>
              )}
              <button type="button" className="bon-bouton" disabled={enCours} onClick={photo.ouvrir}><Icone nom="camera" taille={16} />Photo</button>
              {photo.element}
              {modifiable && (piecesParTache
                ? <button type="button" className="bon-bouton" aria-expanded={volet === "piece"} onClick={() => basculerVolet("piece")}><Icone nom="boite" taille={16} />Ajouter une pièce</button>
                : onRechercherPieces && <button type="button" className="bon-bouton" onClick={onRechercherPieces}><Icone nom="loupe" taille={16} />Chercher une pièce</button>)}
              {modifiable && (
                <MenuBon nom="Autres réglages de la tâche" classe="bon-bouton points" choix={[
                  { icone: "crayon", titre: "Renommer", action: () => basculerVolet("nom") },
                  onMonter && { icone: "echange", titre: "Monter d'un rang", action: onMonter },
                  onDescendre && { icone: "echange", titre: "Descendre d'un rang", action: onDescendre },
                  avecTemps && employes?.length > 0 && { icone: "horloge", titre: "Ajouter du temps oublié", action: () => basculerVolet("temps") },
                  { icone: "livre", titre: "Poste comptable", detail: nomPoste, action: () => basculerVolet("poste") },
                  piecesParTache && onRechercherPieces && { icone: "loupe", titre: "Chercher chez les fournisseurs", action: onRechercherPieces },
                  piecesParTache && { icone: "boite", titre: "Retourner une pièce", action: () => basculerVolet("retour") },
                  onSupprimer && { icone: "poubelle", titre: "Supprimer la tâche", danger: true, action: onSupprimer },
                ]} />
              )}
            </div>
          )}

          {modifiable && volet === "nom" && <NomTache nom={tache.description} enCours={enCours} onFermer={() => setVolet(null)} onEnregistrer={async (description) => { if (await modifierTache({ description })) setVolet(null); }} />}
          {modifiable && volet === "piece" && (
            <div className="bon-case"><h3>Ajouter une pièce à cette tâche</h3>
              <AjoutPiece bonId={bonId} problemeId={tache.id} inventaire={inventaire} fournisseurs={fournisseurs} peutCommander={peutCommander} libelle="Nom ou numéro de la pièce…" onRafraichir={onRafraichir} />
            </div>
          )}
          {modifiable && volet === "retour" && (
            <div className="bon-case"><RetourPiece bonId={bonId} problemeId={tache.id} inventaire={inventaire} onFermer={() => setVolet(null)} onFait={(t) => { setVolet(null); setConfirmation(t); onRafraichir(); }} /></div>
          )}
          {modifiable && volet === "temps" && (
            <div className="bon-case"><h3>Ajouter du temps oublié</h3>
              <FormulaireTemps employes={employes} enCours={enCours} onFermer={() => setVolet(null)} onEnregistrer={async (valeurs) => { if (await agir(`/api/taches/${tache.id}/temps-manuel`, "POST", valeurs)) setVolet(null); }} />
            </div>
          )}
          {(volet === "poste" || poste !== PRINCIPAL) && (modifiable || verrouille) && (
            <PosteTache tache={tache} poste={poste} nomPoste={nomPoste} postesRevenu={postesRevenu} modifiable={modifiable} gerant={droits.gerant} choix={volet === "poste"} enCours={enCours} modifierTache={modifierTache} />
          )}
          {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
          {confirmation && <p role="status" className="bon-succes">{confirmation}</p>}

          <div className="moitie">
            <div className="bon-case">
              <h3>Notes des travaux, imprimées sur la facture</h3>
              <NotesTache bonId={bonId} tache={tache} modifiable={(droits.modifier || droits.poinconner) && !verrouille} onRafraichir={onRafraichir} />
              {(tache.photos.length > 0 || !verrouille) && (
                <div className="photos">
                  {tache.photos.map((p) => (
                    <span key={p.id}>
                      <a href={`/api/bons/${bonId}/photos/${p.id}`} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/bons/${bonId}/photos/${p.id}`} alt="Photo des travaux" loading="lazy" />
                      </a>
                      {!verrouille && <button type="button" onClick={() => supprimerPhoto(p.id)} disabled={enCours} title="Supprimer cette photo" aria-label="Supprimer cette photo">×</button>}
                    </span>
                  ))}
                  {!verrouille && <button type="button" className="ajouter" onClick={photo.ouvrir} disabled={enCours} title="Ajouter une photo" aria-label="Ajouter une photo"><Icone nom="plus" taille={18} /></button>}
                </div>
              )}
            </div>
            {avecTemps && (
              <div className="bon-case">
                <h3>Temps{poste !== PRINCIPAL ? ", pour la paie seulement" : tacheAuForfait(tache) ? ", compris dans le prix du kit" : ""}</h3>
                <TempsTache tache={tache} droits={droits} moi={moi} verrouille={verrouille} maintenant={maintenant} enCours={enCours} agir={agir} />
                {tache.bareme?.suffisant && <Habituel bareme={tache.bareme} fait={fait} />}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

// Temps habituel de ce travail à l'atelier, appris des poinçons
// (lib/baremeTemps.js) ; les travaux qui l'ont donné au survol
function Habituel({ bareme: b, fait }) {
  const h = (texte) => texte.replace(/ h$/, "\u00a0h"); // « 16,05 h » ne se coupe pas
  return (
    <p className="habituel" title={`Derniers travaux semblables :\n${b.exemples.map((x) => `• ${x.description} — ${heuresLisibles(x.heures)}`).join("\n")}`}>
      Habituel à l&apos;atelier : <b>{h(heuresLisibles(b.mediane))}</b> ({b.n} travaux, {h(fourchetteLisible(b.bas, b.haut))})
      {b.marque && <> · sur {b.marque.nom} : {h(heuresLisibles(b.marque.mediane))}</>}
      {fait > b.haut * 1.1 && <strong> Déjà au-delà du temps habituel.</strong>}
    </p>
  );
}

// Le temps de chacun sur la tâche : les chronos qui tournent, puis les heures
// inscrites, que le bureau peut corriger ou retirer
function TempsTache({ tache, droits, moi, verrouille, maintenant, enCours, agir }) {
  const [edition, setEdition] = useState(null);
  const enMarche = tache.entreesTemps.filter((t) => !t.fin);
  const finies = tache.entreesTemps.filter((t) => t.fin);
  const heures = (t) => (new Date(t.fin) - new Date(t.debut)) / 3600000;
  // Sans le droit de les corriger : un total par personne
  const totaux = droits.modifier ? [] : [...finies.reduce((par, t) => par.set(t.employe.nom, (par.get(t.employe.nom) || 0) + heures(t)), new Map())];
  if (!tache.entreesTemps.length) return <p className="vide">Aucun temps inscrit.</p>;

  const arreter = (t) => window.confirm(`Arrêter le chrono de ${t.employe?.nom || "cet employé"} sur cette tâche maintenant ?`) && agir(`/api/entrees-temps/${t.id}/arreter`, "POST");
  // Chrono oublié sur un bon déjà facturé : ses heures ne sont pas sur la
  // facture, on peut seulement l'annuler
  const annuler = (t) => window.confirm(`Annuler le chrono de ${t.employe?.nom || "cet employé"} ? Il est resté ouvert après la facture : ses heures ne sont ni sur la facture ni dans la paie, rien d'autre ne change.`) && agir(`/api/entrees-temps/${t.id}`, "DELETE");
  const retirer = async (t) => { if (window.confirm("Supprimer cette entrée de temps ?") && await agir(`/api/entrees-temps/${t.id}`, "DELETE")) setEdition(null); };

  return (
    <div className="temps">
      {enMarche.map((t) => (
        <div key={t.id} className="qui vif">
          <span><b>{t.employe.nom}</b><small>depuis {heureBon(t.debut)}</small></span>
          <b>{duree(heuresFaites({ actifs: [t.debut] }, maintenant))}</b>
          {!verrouille && droits.arreterChrono && !(droits.poinconner && t.employeId === moi) && <button type="button" className="bon-lien danger" onClick={() => arreter(t)} disabled={enCours}>Arrêter</button>}
          {verrouille && droits.modifier && <button type="button" className="bon-lien danger" onClick={() => annuler(t)} disabled={enCours}>Annuler ce chrono</button>}
        </div>
      ))}
      {totaux.map(([nom, h]) => <div key={nom} className="qui"><span><b>{nom}</b></span><b>{duree(h)}</b></div>)}
      {droits.modifier && finies.map((t) => (edition === t.id ? (
        <FormulaireTemps key={t.id} entree={t} enCours={enCours} onFermer={() => setEdition(null)} onRetirer={() => retirer(t)}
          onEnregistrer={async ({ debut, fin }) => { if (await agir(`/api/entrees-temps/${t.id}`, "PATCH", { debut, fin })) setEdition(null); }} />
      ) : (
        <div key={t.id} className="qui">
          <span><b>{t.employe.nom}</b><small>{jourBon(t.debut)}, {heureBon(t.debut)} à {heureBon(t.fin)}</small></span>
          <b>{duree(heures(t))}</b>
          {!verrouille && <button type="button" className="bon-outil" onClick={() => setEdition(t.id)} aria-label={`Corriger le temps de ${t.employe.nom}`} title="Corriger ou retirer"><Icone nom="crayon" taille={15} /></button>}
        </div>
      )))}
    </div>
  );
}

// Du temps inscrit à la main : pour un employé qui a oublié de poinçonner
// (employes : on choisit qui), ou pour corriger une entrée
function FormulaireTemps({ employes, entree, enCours, onEnregistrer, onRetirer, onFermer }) {
  const [valeurs, setValeurs] = useState({ employeId: "", debut: champLocal(entree?.debut), fin: champLocal(entree?.fin) });
  const champ = (cle) => ({ className: "champ", value: valeurs[cle], onChange: (e) => setValeurs({ ...valeurs, [cle]: e.target.value }), required: true });
  return (
    <form className="bon-formulaire" onSubmit={(e) => { e.preventDefault(); onEnregistrer(valeurs); }}>
      {entree ? <b>{entree.employe.nom}</b> : (
        <label>Employé<select {...champ("employeId")}><option value="">Choisir…</option>{employes.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></label>
      )}
      <div className="deux">
        <label>Début<input type="datetime-local" max="9999-12-31T23:59" {...champ("debut")} /></label>
        <label>Fin<input type="datetime-local" max="9999-12-31T23:59" {...champ("fin")} /></label>
      </div>
      <div className="bon-boutons">
        <button type="submit" className="bon-bouton plein" disabled={enCours}>{entree ? "Enregistrer" : "Ajouter"}</button>
        {onRetirer && <button type="button" className="bon-bouton danger" disabled={enCours} onClick={onRetirer}><Icone nom="poubelle" taille={15} />Retirer</button>}
        <button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button>
      </div>
    </form>
  );
}
// Date et heure pour <input type="datetime-local">
function champLocal(date) {
  if (!date) return "";
  const d = new Date(date), deux = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

function NomTache({ nom, enCours, onEnregistrer, onFermer }) {
  const [valeur, setValeur] = useState(nom);
  return (
    <form className="bon-case bon-formulaire" onSubmit={(e) => { e.preventDefault(); if (valeur.trim()) onEnregistrer(valeur.trim()); }}>
      <label>Nom de la tâche<input className="champ" value={valeur} onChange={(e) => setValeur(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onFermer(); }} autoFocus required /></label>
      <div className="bon-boutons">
        <button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button>
        <button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button>
      </div>
    </form>
  );
}

// Poste comptable de la tâche. Un autre que « Main-d'œuvre » se facture à prix
// fixe (quantité × prix), sans égard au temps poinçonné
function PosteTache({ tache, poste, nomPoste, postesRevenu, modifiable, gerant, choix, enCours, modifierTache }) {
  const [v, setV] = useState({ description: tache.factureDescription || "", prix: tache.facturePrixUnitaire != null ? String(tache.facturePrixUnitaire) : "", qte: String(tache.factureQte ?? 1) });
  const [enregistre, setEnregistre] = useState(false);
  const champ = (cle) => ({ className: "champ", value: v[cle], onChange: (e) => { setEnregistre(false); setV({ ...v, [cle]: e.target.value }); } });
  const fixe = poste !== PRINCIPAL;

  async function enregistrer(e) {
    e.preventDefault();
    const qte = nombreSaisi(v.qte);
    if (await modifierTache({ factureDescription: v.description, facturePrixUnitaire: nombreSaisi(v.prix) || 0, factureQte: Number.isFinite(qte) && qte >= 0 ? qte : 1 })) setEnregistre(true);
  }
  if (!modifiable) {
    return (
      <div className="bon-case">
        <h3>Facturé à prix fixe, au poste {nomPoste}</h3>
        {tache.factureDescription && <p>{tache.factureDescription}</p>}
        <div className="qui"><span>{formaterQte(tache.factureQte ?? 1, { decimalesMax: 2 })} × {argent(tache.facturePrixUnitaire || 0)}</span><b>{argent(montantLigne(tache.factureQte ?? 1, tache.facturePrixUnitaire || 0))}</b></div>
      </div>
    );
  }
  return (
    <form className="bon-case bon-formulaire" onSubmit={enregistrer}>
      {(choix || fixe) && (
        <label>Poste comptable<select className="champ" value={poste} disabled={enCours} onChange={(e) => modifierTache({ categorieRevenu: e.target.value })}>
          <option value={PRINCIPAL}>{COMPTE_MAIN_OEUVRE} — Main-d&apos;œuvre</option>
          {postesRevenu.map((c) => <option key={c.numero} value={c.numero} disabled={!c.actif}>{c.numero} — {c.nom}{c.actif ? "" : " (désactivé)"}</option>)}
        </select></label>
      )}
      {choix && gerant && <Link href="/gerant/comptabilite" target="_blank" className="bon-lien">Ajouter ou retirer un poste, dans le plan comptable</Link>}
      {fixe && (
        <>
          <small>Facturé à prix fixe : le temps poinçonné ne compte que pour la paie.</small>
          <label>Description sur la facture<input {...champ("description")} placeholder="Ex. Remorquage aller-retour" /></label>
          <div className="trois">
            <label>Prix unitaire ($)<input inputMode="decimal" placeholder="0,00" {...champ("prix")} /></label>
            <label>Quantité<input inputMode="decimal" {...champ("qte")} /></label>
            <span className="total">Total<b>{argent((nombreSaisi(v.prix) || 0) * (nombreSaisi(v.qte) || 0))}</b></span>
          </div>
          <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button>{enregistre && <span role="status" className="bon-succes">Enregistré.</span>}</div>
        </>
      )}
    </form>
  );
}

// Notes des travaux — enregistrées en quittant le champ, imprimées sous la
// tâche sur la facture
function NotesTache({ bonId, tache, modifiable, onRafraichir }) {
  const [valeur, setValeur] = useState(tache.notes || "");
  const [etat, setEtat] = useState(null); // { texte, erreur }
  const zone = useRef(null);

  useEffect(() => {
    const z = zone.current;
    if (z) { z.style.height = "auto"; z.style.height = `${z.scrollHeight}px`; }
  }, [valeur]);

  async function enregistrer() {
    if ((tache.notes || "") === valeur.trim()) return;
    setEtat({ texte: "Enregistrement…" });
    const { ok, erreur } = await appeler(`/api/bons/${bonId}/problemes/${tache.id}`, "PATCH", { notes: valeur });
    if (!ok) return setEtat({ texte: erreur, erreur: true });
    setEtat({ texte: "Notes enregistrées." });
    onRafraichir();
    setTimeout(() => setEtat(null), 2500);
  }

  if (!modifiable) return <p className={tache.notes ? "notes" : "vide"}>{tache.notes || "Aucune note."}</p>;
  return (
    <>
      <textarea ref={zone} className="champ" rows={2} value={valeur} onChange={(e) => setValeur(e.target.value)} onBlur={enregistrer} placeholder="Décris ce qui a été fait…" aria-label="Notes des travaux" />
      {etat && <p role={etat.erreur ? "alert" : "status"} className={etat.erreur ? "bon-erreur" : "vide"}>{etat.texte}</p>}
    </>
  );
}

// Tâche qui porte une inspection : où elle en est, et le lien pour la remplir
function LienInspection({ bonId, inspection }) {
  const faits = inspection.points.filter((p) => p.etat).length;
  const terminee = inspection.statut === "TERMINEE";
  return (
    <Link href={`/bons/${bonId}/inspection/${inspection.id}`} className={`inspection${terminee ? " faite" : ""}`}>
      <Icone nom="listePlate" taille={18} />
      <span><b>{terminee ? "Inspection terminée" : faits ? "Continuer l'inspection" : "Faire l'inspection"}</b><small>{faits} sur {inspection.points.length} points vérifiés</small></span>
      <Icone nom="chevron" taille={16} />
    </Link>
  );
}
