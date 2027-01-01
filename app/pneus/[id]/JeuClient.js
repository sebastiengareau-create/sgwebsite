"use client";

// La fiche d'un jeu de pneus : son étiquette et celles des autres jeux du même
// client, ce qu'on en fait à droite (le même aperçu que dans l'Entreposage), et
// à gauche les photos du dépôt, le reçu, la fiche et l'historique.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { compresserImage } from "@/lib/images";
import { JANTES, LARGEUR_PHOTO_PNEUS, PHOTOS_MAX_JEU, QUALITE_PHOTO_PNEUS, TYPES_MOUVEMENT, entreLe, normaliserJeu, pneusDuJeu } from "@/lib/pneusCalculs";
import { couleurUsurePneu, etatPneus, etiquetteJeu, jourAnnee, jourHeure, moisEntrepose, texte32, texteJeu, texteVehicule } from "@/lib/pneusVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import CarteBarres from "../../components/CarteBarres";
import { useChoixPhoto } from "../../components/ChoixPhoto";
import { Fiche, Rang } from "../../components/CadrePage";
import { Champ, Details, Icone, Link, Refus, Section, dateCourte, dateHeure, envoyer, useAgir } from "../../components/PiecesPage";
import { CoteJeu } from "../ApercuJeu";
import ChampsJeu, { champsDuJeu } from "../ChampsJeu";

const BLEU = "#2563a8", GRIS = "#6b7280";
const ICONES = { ENTREE: "boite", SORTIE: "outils", DEPLACEMENT: "echange", REMISE: "personne" };

export default function JeuClient({ jeu, vehicules, autres, aVenir: saison, seuils, heure, courrielPret, surFiche, ...reste }) {
  const router = useRouter(), maintenant = new Date(heure), aVenir = { ...saison, debut: new Date(saison.debut) };
  const { agir, occupe, message, setMessage } = useAgir();
  const [edition, setEdition] = useState(false);
  const etatDe = (j) => etatPneus(j, { aVenir, seuils, maintenant }), etat = etatDe(jeu), ici = jeu.statut === "ENTREPOSE", depuis = entreLe(jeu) || jeu.creeLe;
  const api = `/api/pneus/${jeu.id}`, mesures = pneusDuJeu(jeu).filter((p) => p.usure != null), mois = moisEntrepose(jeu, maintenant), courriel = (jeu.client.courriel || "").trim();
  const change = (avis) => { setMessage(avis); router.refresh(); };
  const supprimer = async () => { if (window.confirm(`Supprimer ${jeu.numero} et son historique ? Seulement pour un jeu inscrit par erreur : si le client reprend ses pneus, choisis plutôt « Le client reprend ses pneus ».`) && await agir("suppr", () => envoyer(api, "DELETE"), "Jeu supprimé.")) router.push("/pneus"); };
  const phrase = [texteJeu(jeu).replace(/^./, (x) => x.toUpperCase()), ici ? `à la place ${jeu.emplacement} depuis le ${jourAnnee(depuis, maintenant)}` : jeu.statut === "POSE" ? "sur le véhicule" : "remis au client"].join(", ");

  return (
    <Fiche retour={["/pneus", "Entreposage"]} message={message}
      bandeau={{ decor: "pneus", titre: `${jeu.client.nom}, ${jeu.numero}`, phrase: `${phrase.replace(/\.$/, "")}.`, papiers: [{ ...etiquetteJeu(jeu, etat, maintenant), href: "#jeu" }, ...autres.slice(0, 3).map((a) => ({ ...etiquetteJeu(a, etatDe(a), maintenant), href: `/pneus/${a.id}` }))] }}
      boutons={!edition && <button type="button" className="bouton-bandeau" onClick={() => setEdition(true)}><Icone nom="crayon" taille={17} /><span>Modifier</span></button>}
      cartes={<>
        <CarteBarres icone={ici ? "boite" : "vehicule"} teinte={BLEU} titre="Il est" valeur={ici ? jeu.emplacement || "À placer" : jeu.statut === "POSE" ? "Sur le véhicule" : "Chez le client"} note={`depuis le ${jourAnnee(depuis, maintenant)}`} barres={[]} />
        <CarteBarres icone="tendance" teinte={etat.usureMin != null ? couleurUsurePneu(etat.usureMin, seuils) : GRIS} titre="Usure" valeur={etat.usureMin != null ? texte32(etat.usureMin) : "Pas mesurée"} note={mesures.length > 1 ? "le pneu le plus usé" : "en 32es de pouce"} barres={mesures.map((p, i) => ({ cle: i, total: p.usure, couleur: couleurUsurePneu(p.usure, seuils), titre: `${texte32(p.usure)}` }))} />
        <CarteBarres icone="calendrier" teinte={etat.age >= seuils.ageRemplacer ? "#c0392b" : etat.age >= seuils.ageSurveiller ? "#b8842a" : "#2f8f4f"} titre="Âge" valeur={etat.age != null ? (etat.age ? pluriel(etat.age, "an") : "Neufs") : "Inconnu"} note={etat.age != null ? "le plus vieux pneu" : "le code DOT le dit"} barres={[]} />
        <CarteBarres icone={etat.icone} teinte={etat.couleur} titre="État" valeur={etat.nom} note={jeu.rdv ? jourHeure(jeu.rdv.date) : ici ? (mois > 0 ? `${mois} mois à l'entrepôt` : "vient d'arriver") : jeu.rappelLe ? `rappelé le ${jourAnnee(jeu.rappelLe, maintenant)}` : "rien à faire"} barres={[]} />
      </>}
      cote={<CoteJeu jeu={jeu} etat={etat} surFiche={surFiche} {...{ aVenir, seuils, maintenant, courrielPret }} {...reste} onChange={change} />}
      formulaire={edition && <Correction {...{ jeu, vehicules, seuils }} onFini={(texte) => { setEdition(false); if (texte) change({ texte }); }} />}
      compte={<><p>Inscrit par erreur ? Supprime-le, avec son historique.</p><button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={supprimer}>Supprimer ce jeu</button></>}>
      <div id="jeu" className="adm-ancre"><Photos jeu={jeu} onChange={() => router.refresh()} /></div>
      <Section icone="document" titre="Reçu d'entreposage" sous="Ses pneus, leur usure, l'équipement gardé et les conditions, avec les signatures.">
        <div className="bon-boutons">
          <a className="bon-bouton" href={`${api}/recu`} target="_blank" rel="noopener noreferrer"><Icone nom="document" taille={16} />Ouvrir le PDF</a>
          {courrielPret && courriel && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => agir("recu", () => envoyer(`${api}/recu`, "POST", {}), (r) => `Reçu envoyé à ${r.destinataire}.`)}><Icone nom="courriel" taille={16} />{occupe === "recu" ? "Envoi…" : `Envoyer à ${courriel}`}</button>}
        </div>
        {courrielPret && !courriel && <p className="doux">Aucun courriel à son dossier : imprime le reçu.</p>}
      </Section>
      <Section icone="liste" titre="Le jeu" droite={<button type="button" className="bon-bouton" onClick={() => setEdition(true)}>Modifier</button>}>
        <Details paires={[["Véhicule", jeu.vehicule ? `${texteVehicule(jeu.vehicule)}${jeu.vehicule.plaque ? `, ${jeu.vehicule.plaque}` : ""}` : "Pas précisé"], ["Pneus", [jeu.marque, jeu.modele].filter(Boolean).join(" ")], ["Dimension", jeu.dimension], ["Jantes", JANTES[jeu.jantes]], ["Fabriqués en", jeu.anneeFabrication && String(jeu.anneeFabrication)], ["Note", jeu.note], ["Inscrit le", dateCourte(jeu.creeLe)]]} />
      </Section>
      <Section icone="horloge" titre="Historique">
        <div className="abo-rangs">
          {jeu.historique.map((m) => <Rang key={m.id} href={m.bon ? `/bons/${m.bon.id}` : undefined} icone={ICONES[m.type] || "horloge"} couleur={BLEU} titre={`${TYPES_MOUVEMENT[m.type] || m.type}${m.emplacement && ["ENTREE", "DEPLACEMENT"].includes(m.type) ? `, place ${m.emplacement}` : ""}`} sous={[dateHeure(m.date), m.employeNom, m.note].filter(Boolean).join(", ")} etat={m.bon ? `Bon ${m.bon.numero}` : undefined} etatCouleur={BLEU} />)}
        </div>
      </Section>
    </Fiche>
  );
}

function Correction({ jeu, vehicules, seuils, onFini }) {
  const [champs, setChamps] = useState(() => champsDuJeu(jeu)), [vehiculeId, setVehiculeId] = useState(jeu.vehiculeId || ""), [refus, setRefus] = useState(""), [occupe, setOccupe] = useState(false);
  async function enregistrer(e) {
    e.preventDefault();
    const { erreur } = normaliserJeu(champs);
    if (erreur) return setRefus(erreur);
    const { emplacement: _, ...sansPlace } = champs;
    setOccupe(true);
    try { await envoyer(`/api/pneus/${jeu.id}`, "PATCH", { ...sansPlace, vehiculeId: vehiculeId || null }); onFini("Fiche enregistrée."); } catch (x) { setRefus(x.message); setOccupe(false); }
  }
  return (
    <Section icone="crayon" titre="Modifier le jeu">
      <form className="pn-fiche" onSubmit={enregistrer}>
        <Champ label="Véhicule"><select className="champ" value={vehiculeId} onChange={(e) => setVehiculeId(e.target.value)}>{vehicules.map((v) => <option key={v.id} value={v.id}>{libelleVehicule(v)}{v.plaque ? `, ${v.plaque}` : ""}</option>)}<option value="">Pas précisé</option></select></Champ>
        <ChampsJeu champs={champs} onChange={setChamps} seuils={seuils} />
        <Refus texte={refus} />
        <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={occupe}>{occupe ? "Un instant…" : "Enregistrer"}</button><button type="button" className="bon-bouton" onClick={() => onFini()}>Annuler</button></div>
      </form>
    </Section>
  );
}

// L'état des pneus au dépôt, réduit avant l'envoi ; un clic ouvre en grand
function Photos({ jeu, onChange }) {
  const [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");
  const choix = useChoixPhoto(ajouter, { multiple: true }), photos = jeu.photos, adresse = (p) => `/api/pneus/${jeu.id}/photos/${p.id}`;
  async function ajouter(fichiers) {
    setOccupe(true); setRefus("");
    const places = PHOTOS_MAX_JEU - photos.length;
    try {
      for (const f of fichiers.slice(0, places)) await envoyer(`/api/pneus/${jeu.id}/photos`, "POST", { dataUrl: await compresserImage(f, LARGEUR_PHOTO_PNEUS, QUALITE_PHOTO_PNEUS) });
      if (fichiers.length > places) setRefus(`${PHOTOS_MAX_JEU} photos au plus : les dernières n'ont pas été gardées.`);
    } catch (x) { setRefus(x.message); }
    setOccupe(false); onChange();
  }
  async function retirer(p) {
    if (!window.confirm("Retirer cette photo ?")) return;
    try { await envoyer(adresse(p), "DELETE"); onChange(); } catch { setRefus("La photo n'a pas pu être retirée. Réessaie."); }
  }
  return (
    <Section icone="camera" titre="Photos au dépôt" sous={photos.length ? undefined : "L'état des pneus et des jantes à l'arrivée, si le client pose une question plus tard."}>
      <div className="jointes">
        {photos.map((p) => (
          <span key={p.id} className="page">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <a href={adresse(p)} target="_blank" rel="noopener noreferrer" title="Ouvrir en grand"><img src={adresse(p)} alt="Photo du jeu" loading="lazy" /></a>
            <button type="button" onClick={() => retirer(p)} aria-label="Retirer cette photo">✕</button>
          </span>
        ))}
        {photos.length < PHOTOS_MAX_JEU && <button type="button" className={`ajouter${photos.length ? "" : " seul"}`} disabled={occupe} onClick={choix.ouvrir}><Icone nom="camera" taille={18} />{occupe ? "Un instant…" : photos.length ? "Ajouter" : "Ajouter des photos"}</button>}
      </div>
      <Refus texte={refus} />
      {choix.element}
    </Section>
  );
}
