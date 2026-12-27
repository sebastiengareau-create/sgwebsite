"use client";

// Aperçu d'une pièce à côté du tableau (par-dessus la page au téléphone et à la
// tablette) : sa photo, son stock, le rythme de ses ventes, ses prix, ses
// derniers mouvements (lib/tableauInventaire.js), et ce qu'on en fait — la
// commander avec d'autres du même fournisseur, la recevoir, l'étiqueter,
// ajuster son stock, changer son prix ou corriger sa fiche. « Commander »
// prépare un brouillon : rien ne part chez le fournisseur sans être vérifié.
// Styles : .facture-apercu, .bon-apercu, .dep-apercu et .piece-apercu,
// globals.css.

import { useState } from "react";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import { dateFacture } from "@/lib/facturesVisuel";
import { couleurCategorie, etatApercu, jaugeStock, margePiece, quantiteACommander, texteCommandee, texteReste, texteRythme, texteStock } from "@/lib/inventaireVisuel";
import { urlPhotoPiece } from "@/lib/photoPiece";
import { arrondirQte, formaterQte } from "@/lib/quantites";
import { coutPrevu, fournisseurPropose } from "@/lib/reapprovisionnement";
import { useChoixPhoto } from "../../components/ChoixPhoto";
import ImpressionEtiquettes from "../../components/ImpressionEtiquettes";
import { useDetailApercu, usePanneauApercu } from "../../components/usePanneauApercu";
import { Icone } from "../../components/StyleSection";
import { FormulaireCorrection } from "./FormulairePiece";
import { VisionneusePhotoPiece, envoyerPhotoPiece } from "./PhotoPiece";
import { ImagePiece, JaugeStock } from "./VisuelPiece";

const NOM_MOIS = new Intl.DateTimeFormat("fr-CA", { month: "short", timeZone: "UTC" });
const TYPES = { RECEPTION: "Réception", VENTE: "Vente", AJUSTEMENT: "Ajustement du stock", RETOUR: "Retour d'un client" };
const MAX_AUSSI = 5; // autres pièces à commander montrées d'emblée
const enNombre = (texte) => { const n = Number(String(texte).trim().replace(",", ".")); return String(texte).trim() && Number.isFinite(n) ? n : null; };

export async function envoyer(adresse, methode, corps) {
  const res = await fetch(adresse, { method: methode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}
// Le stock est corrigé même quand l'écriture comptable est refusée (période fermée)
export const avisComptable = (data, texte) => (data?.avertissementComptable ? { texte: `${texte} Aucune écriture comptable : ${data.avertissementComptable}`, alerte: true } : { texte });

// piece : celle de la liste ; aCommander : toutes les pièces à commander ;
// initial : l'aperçu déjà chargé avec la page ; ouvert : montré par-dessus la
// page, sur un petit écran ; version : augmente après une action ; message :
// { texte, alerte, lien } ; onChange(message) : une action a changé la pièce
export default function ApercuPiece({ piece, aCommander, initial, ouvert, version, maintenant, categories, fournisseurs, lienFournisseurs, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail: d, erreur, reessayer } = useDetailApercu(piece.id, `/api/inventaire/${piece.id}`, initial, version);
  const vue = d || piece;
  const etat = etatApercu(vue);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu${ouvert ? " ouvert" : ""}`} aria-label={vue.nom} style={{ "--c": etat.couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{vue.nom}</h2><span>{vue.numero}</span></div>
          <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.texte}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer la pièce">✕</button>
        </header>
        {d ? (
          <Contenu
            key={`${d.id} ${d.etat} ${d.suggestion?.qte}`} d={d} aussi={d.etat === "COMMANDER" && d.suggestion.fournisseurId ? aCommander.filter((p) => p.id !== d.id && p.suggestion.fournisseurId === d.suggestion.fournisseurId) : []}
            maintenant={maintenant} categories={categories} fournisseurs={fournisseurs} lienFournisseurs={lienFournisseurs} message={message} onChange={onChange}
          />
        ) : (
          <div className="corps">
            <p className="attente" role="status">
              {erreur ? <>La pièce n&apos;a pas pu être chargée. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement de la pièce…"}
            </p>
          </div>
        )}
      </aside>
    </>
  );
}

// À côté de sa fiche complète : le même, sans ce que la fiche montre déjà.
// onModifier(partie) : ouvrir le formulaire de la fiche
export function CotePiece({ piece, version, onModifier, ...reste }) {
  const { detail, erreur, reessayer } = useDetailApercu(piece.id, `/api/inventaire/${piece.id}`, piece, version);
  const d = detail || piece, etat = etatApercu(d);
  return (
    <aside className="facture-apercu bon-apercu dep-apercu piece-apercu nbon-apercu" aria-label="Sur la tablette" style={{ "--c": etat.couleur }}>
      <header>
        <div><h2>Sur la tablette</h2><span>{d.numero}</span></div>
        <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.texte}</span>
      </header>
      {erreur && <p className="attente" role="status">La pièce n&apos;a pas pu être relue. <button type="button" onClick={reessayer}>Réessayer</button></p>}
      <Contenu key={`${d.etat} ${d.suggestion?.qte}`} d={d} aussi={[]} {...reste} surFiche={{ onModifier }} />
    </aside>
  );
}

// surFiche : à côté de la fiche complète, qui a déjà ses mouvements et ses kits
function Contenu({ d, aussi, maintenant, categories, fournisseurs, lienFournisseurs, message, onChange, surFiche }) {
  const [panneau, setPanneau] = useState(null); // "stock", "prix", "etiquettes" ou "corriger"
  const [agrandie, setAgrandie] = useState(false);
  const [envoi, setEnvoi] = useState(false); // photo en route
  const [refus, setRefus] = useState(null);
  const [avec, setAvec] = useState([]); // autres pièces à commander en même temps
  const photo = useChoixPhoto(([f]) => prendre(f));
  const categorie = categories.find((c) => c.code === d.categorie);
  const chez = fournisseurPropose(d);
  const lien = d.fournisseurs.find((f) => f.fournisseurId === chez);
  const nomFournisseur = (d.fournisseurId === chez && d.fournisseur?.nom) || lien?.fournisseur.nom;
  const commande = d.attendue?.commandes.find((c) => !c.brouillon) || d.attendue?.commandes[0];
  const ouvrir = (nom) => { setRefus(null); setPanneau(panneau === nom ? null : nom); };
  const fait = (avis) => { setPanneau(null); setRefus(null); onChange(avis); };

  async function prendre(fichier) {
    setRefus(null);
    setEnvoi(true);
    try {
      await envoyerPhotoPiece(d.id, fichier);
      fait({ texte: "Photo enregistrée : elle remplace l'image générique." });
    } catch (e) {
      setRefus(e.message);
    } finally {
      setEnvoi(false);
    }
  }
  async function reactiver() {
    try {
      await envoyer(`/api/inventaire/${d.id}`, "PATCH", { actif: true });
      fait({ texte: "Pièce réactivée." });
    } catch (e) {
      setRefus(e.message);
    }
  }

  if (panneau === "corriger") {
    return (
      <div className="corps corriger">
        <FormulaireCorrection
          piece={d} categories={categories.filter((c) => c.actif || c.code === d.categorie)}
          fournisseurs={d.fournisseurId && !fournisseurs.some((f) => f.id === d.fournisseurId) ? [{ id: d.fournisseurId, nom: d.fournisseur.nom }, ...fournisseurs] : fournisseurs}
          onCorrigee={(data) => fait(avisComptable(data, "Fiche corrigée."))} onAnnuler={() => setPanneau(null)}
        />
      </div>
    );
  }

  const { haut, min } = jaugeStock(d);
  const rythme = texteRythme(d, d.rythme, d.mois);
  const plusHaut = Math.max(...d.mois.map((m) => m.qte), 1);
  const marge = margePiece(d.prix, d.coutant);
  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}{message.lien && <> <Link href={message.lien.href}>{message.lien.texte}</Link></>}</span></p>}
        <div className="vehicule">
          <span className="cliche">
            {d.photoLe ? <button type="button" className="voir" onClick={() => setAgrandie(true)} title="Voir la photo en grand"><ImagePiece piece={d} /></button> : <ImagePiece piece={d} nomCategorie={categorie?.nom} />}
            {CLIENT.photoPiece && (d.photoLe
              ? <button type="button" className="prendre" onClick={photo.ouvrir} disabled={envoi} title="Reprendre la photo" aria-label="Reprendre la photo"><Icone nom="camera" taille={16} /></button>
              : <button type="button" className="ajout" onClick={photo.ouvrir} disabled={envoi}><Icone nom="camera" taille={13} />{envoi ? "Un instant…" : "Photo"}</button>)}
          </span>
          <div>
            <b><i style={{ background: couleurCategorie(d.categorie, categories) }} />{categorie?.nom || d.categorie}</b>
            <span>{d.emplacement ? `Emplacement ${d.emplacement}` : "Sans emplacement"}</span>
            {nomFournisseur ? (lienFournisseurs ? <Link href={`/gerant/fournisseurs/${chez}`}>{nomFournisseur}</Link> : <span>{nomFournisseur}</span>) : <span>Aucun fournisseur choisi</span>}
            {lien?.numeroFournisseur && <span>Son numéro : {lien.numeroFournisseur}</span>}
          </div>
        </div>
        {photo.element}
        {agrandie && <VisionneusePhotoPiece src={urlPhotoPiece(d.id, d.photoLe)} onFermer={() => setAgrandie(false)} />}

        <div className="stock">
          <p><b>{d.qte > 0 ? `${formaterQte(d.qte)} en stock` : texteReste(d)}</b><span>{texteStock(d, { dateCourte: (x) => dateFacture(x, maintenant), argent })}</span></p>
          <JaugeStock piece={d} />
          <div className="reperes">
            <span>0</span>
            {min !== null && <span className={min > 72 ? "pres" : undefined} style={{ left: `${min}%` }}>min. {d.qteMin}</span>}
            {(min === null || min < 60) && <span>{d.qteMax > 0 && haut === d.qteMax ? `max. ${d.qteMax}` : min === null ? "sans minimum" : ""}</span>}
          </div>
        </div>
        <div className="rythme">
          <div className="barres" aria-hidden="true">{d.mois.map((m) => <span key={m.cle} title={`${formaterQte(m.qte)} vendue${m.qte > 1 ? "s" : ""}`}><u style={{ height: Math.max(3, (m.qte / plusHaut) * 34) }} />{NOM_MOIS.format(new Date(`${m.cle}-15`))}</span>)}</div>
          <div><strong>{rythme.titre}</strong>{rythme.suite}</div>
        </div>
        <div className="prix">
          <div>Prix de vente<b>{argent(d.prix)}</b></div><div>Coûtant<b>{argent(d.coutant)}</b></div><div>Marge<b className={marge !== null && marge < 0 ? "danger" : undefined}>{marge === null ? "—" : `${marge} %`}</b></div>
        </div>
        {!surFiche && d.mouvements.length > 0 && (
          <div className="lignes">
            <div className="tete"><span>Date</span><span>Derniers mouvements</span><span>Qté</span></div>
            {d.mouvements.map((m) => <div key={m.id}><span>{dateFacture(m.creeLe, maintenant)}</span><span>{m.note || TYPES[m.type] || m.type}</span><span className={m.qte > 0 ? "plus" : "moins"}>{m.qte > 0 ? "+ " : "− "}{formaterQte(Math.abs(m.qte))}</span></div>)}
          </div>
        )}
        {d.attendue?.commandes.map((c) => <p key={c.id} className="derniere"><Icone nom="panier" taille={14} /><span>{formaterQte(c.reste)} dans la <Link href={`/secretaire/inventaire/commandes/${c.id}`}>commande {c.numero}</Link>{c.brouillon ? ", pas encore envoyée" : ", à recevoir"}</span></p>)}
        {!surFiche && d.dansKits.map(({ kit }) => <p key={kit.id} className="derniere"><Icone nom="outils" taille={14} /><span>Dans le kit <Link href={`/secretaire/inventaire/${kit.id}`}>{kit.nom}</Link></span></p>)}
        {aussi.length > 0 && <AussiACommander pieces={aussi} nomFournisseur={nomFournisseur} avec={avec} onChange={setAvec} />}
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {panneau === "stock" && <AjusterStock d={d} onFait={fait} onAnnuler={() => setPanneau(null)} />}
        {panneau === "prix" && <ChangerPrix d={d} onFait={fait} onAnnuler={() => setPanneau(null)} />}
        {panneau === "etiquettes" && <ImpressionEtiquettes uneSeule pieces={[{ id: d.id, qte: d.qte }]} nombreInitial={d.etat === "RECUE" ? Math.max(1, Math.round(d.recue.qte)) : 1} onFermer={() => setPanneau(null)} />}
        {!panneau && (
          <>
            {!d.actif ? <button type="button" className="principal" onClick={reactiver}><Icone nom="crochet" taille={18} />Réactiver la pièce</button>
              : d.etat === "ROUTE" ? <Link className="principal" href={`/secretaire/inventaire/commandes/${commande.id}`}><Icone nom={commande.brouillon ? "panier" : "boite"} taille={18} />{commande.brouillon ? "Vérifier et envoyer" : "Recevoir"} la commande {commande.numero}</Link>
              : d.etat === "RECUE" ? <button type="button" className="principal" onClick={() => ouvrir("etiquettes")}><Icone nom="etiquette" taille={18} />Imprimer {Math.round(d.recue.qte) > 1 ? `${Math.round(d.recue.qte)} étiquettes` : "une étiquette"}</button>
              : d.etat === "DORT" ? <button type="button" className="principal" onClick={() => ouvrir("prix")}><Icone nom="crayon" taille={18} />Changer le prix</button>
              : <Commander d={d} avec={aussi.filter((p) => avec.includes(p.id))} chez={chez} fournisseurs={fournisseurs} onRefus={setRefus} onCommandee={fait} />}
            <div className="autres">
              <button type="button" onClick={() => ouvrir("stock")}><Icone nom="balance" taille={16} />Ajuster le stock</button>
              <button type="button" onClick={() => ouvrir("etiquettes")}><Icone nom="etiquette" taille={16} />Étiquette</button>
              <button type="button" onClick={() => (surFiche ? surFiche.onModifier("description") : ouvrir("corriger"))}><Icone nom="crayon" taille={16} />Corriger</button>
            </div>
            {!surFiche && <Link className="revenir" href={`/secretaire/inventaire/${d.id}`}>Voir la fiche complète</Link>}
          </>
        )}
      </div>
    </>
  );
}

// Les autres pièces à commander chez le même fournisseur, à cocher pour
// faire une seule commande
function AussiACommander({ pieces, nomFournisseur, avec, onChange }) {
  const [toutes, setToutes] = useState(false);
  const montrees = toutes ? pieces : pieces.slice(0, MAX_AUSSI);
  const reste = pieces.length - montrees.length;
  const tout = pieces.every((p) => avec.includes(p.id));
  return (
    <div className="ensemble">
      <h3><span>Aussi à commander chez {nomFournisseur}</span><button type="button" onClick={() => { setToutes(true); onChange(tout ? [] : pieces.map((p) => p.id)); }}>{tout ? "Rien cocher" : "Tout cocher"}</button></h3>
      {montrees.map((p) => (
        <label key={p.id}>
          <input type="checkbox" checked={avec.includes(p.id)} onChange={() => onChange(avec.includes(p.id) ? avec.filter((id) => id !== p.id) : [...avec, p.id])} />
          <span>{p.nom}<small>{texteReste(p).toLowerCase()}, commander {p.suggestion.qte}</small></span><b>{argent(p.suggestion.qte * p.suggestion.cout)}</b>
        </label>
      ))}
      {reste > 0 && <button type="button" className="suite" onClick={() => setToutes(true)}>+ {reste} autre{reste > 1 ? "s" : ""}</button>}
    </div>
  );
}

// La quantité et « Commander » : ajoute au brouillon ouvert chez ce
// fournisseur, sinon en commence un (POST /api/commandes-fournisseurs)
function Commander({ d, avec, chez, fournisseurs, onRefus, onCommandee }) {
  const enRoute = (d.attendue?.envoyee || 0) + (d.attendue?.brouillon || 0);
  const [qte, setQte] = useState(String(quantiteACommander(d, enRoute)));
  const [choisi, setChoisi] = useState(""); // sans fournisseur à la fiche
  const [enCours, setEnCours] = useState(false);
  const fournisseurId = chez || choisi;
  const n = Math.floor(Number(qte)) || 0;
  const total = n * coutPrevu(d, fournisseurId) + avec.reduce((t, p) => t + p.suggestion.qte * p.suggestion.cout, 0);
  const changer = (delta) => setQte(String(Math.max(1, n + delta)));

  async function commander(e) {
    e.preventDefault();
    onRefus(null);
    if (!fournisseurId) return onRefus("Choisis d'abord le fournisseur.");
    if (n < 1) return onRefus("Indique combien en commander.");
    setEnCours(true);
    try {
      const commande = await envoyer("/api/commandes-fournisseurs", "POST", { fournisseurId, ajouterAuBrouillon: true, lignes: [{ pieceId: d.id, qte: n }, ...avec.map((p) => ({ pieceId: p.id, qte: p.suggestion.qte }))] });
      onCommandee({ texte: texteCommandee(1 + avec.length, commande), lien: { href: `/secretaire/inventaire/commandes/${commande.id}`, texte: "La vérifier et l'envoyer" } });
    } catch (err) {
      onRefus(err.message);
      setEnCours(false);
    }
  }

  return (
    <form className="commander" onSubmit={commander}>
      {!chez && (
        <select value={choisi} onChange={(e) => setChoisi(e.target.value)} aria-label="Fournisseur">
          <option value="">Choisir le fournisseur…</option>
          {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
        </select>
      )}
      <div className="pas">
        <button type="button" aria-label="Une de moins" onClick={() => changer(-1)} disabled={n <= 1}>−</button>
        <input type="number" min={1} max={99999} step={1} inputMode="numeric" value={qte} onChange={(e) => setQte(e.target.value)} aria-label="Quantité à commander" />
        <button type="button" aria-label="Une de plus" onClick={() => changer(1)}>+</button>
      </div>
      <button type="submit" className="principal" disabled={enCours}><Icone nom="panier" taille={18} />{enCours ? "Un instant…" : <>{avec.length ? `Commander ${avec.length + 1} pièces` : "Commander"}{total > 0 && ` · ${argent(total)}`}</>}</button>
    </form>
  );
}

// Ce qu'on a compté sur la tablette remplace le stock ; l'écart est noté aux
// mouvements
function AjusterStock({ d, onFait, onAnnuler }) {
  const [valeur, setValeur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const n = enNombre(valeur);
  const ecart = n === null ? 0 : arrondirQte(n - d.qte);
  async function enregistrer(e) {
    e.preventDefault();
    if (n === null || n < 0) return setErreur("Indique la quantité comptée.");
    if (!ecart) return onAnnuler();
    setErreur("");
    setEnCours(true);
    try {
      const data = await envoyer(`/api/inventaire/${d.id}`, "PATCH", { qte: n });
      onFait(avisComptable(data, `Stock corrigé : ${formaterQte(data.qte)} en stock.`));
    } catch (err) {
      setErreur(err.message);
      setEnCours(false);
    }
  }
  return (
    <form className="payer-depense" onSubmit={enregistrer}>
      <h3><label htmlFor="stock-compte">Combien en as-tu compté ?</label></h3>
      <div className="champs">
        <input id="stock-compte" autoFocus inputMode={d.fraction ? "decimal" : "numeric"} value={valeur} onChange={(e) => setValeur(e.target.value)} placeholder={formaterQte(d.qte)} autoComplete="off" />
        <span className="ecart">{n === null ? `${formaterQte(d.qte)} au système` : ecart === 0 ? "Même quantité" : `${formaterQte(Math.abs(ecart))} de ${ecart > 0 ? "plus" : "moins"} qu'au système`}</span>
      </div>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" className="confirmer" disabled={enCours || n === null}><Icone nom="crochet" taille={18} />{enCours ? "Un instant…" : "Corriger le stock"}</button>
      <button type="button" className="annuler" onClick={onAnnuler}>Annuler</button>
    </form>
  );
}

function ChangerPrix({ d, onFait, onAnnuler }) {
  const [valeur, setValeur] = useState(String(d.prix).replace(".", ","));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const n = enNombre(valeur);
  const marge = n === null ? null : margePiece(n, d.coutant);
  async function enregistrer(e) {
    e.preventDefault();
    if (n === null || n < 0) return setErreur("Indique le prix de vente.");
    setErreur("");
    setEnCours(true);
    try {
      await envoyer(`/api/inventaire/${d.id}`, "PATCH", { prix: Math.round(n * 100) / 100 });
      onFait({ texte: `Prix de vente changé : ${argent(n)}.` });
    } catch (err) {
      setErreur(err.message);
      setEnCours(false);
    }
  }
  return (
    <form className="payer-depense" onSubmit={enregistrer}>
      <h3><label htmlFor="prix-vente">Nouveau prix de vente ($)</label></h3>
      <div className="champs">
        <input id="prix-vente" autoFocus inputMode="decimal" value={valeur} onChange={(e) => setValeur(e.target.value)} autoComplete="off" />
        <span className={`ecart${marge !== null && marge < 0 ? " perte" : ""}`}>{marge === null ? "" : marge < 0 ? `Sous le coûtant (${argent(d.coutant)})` : `${marge} % de marge`}</span>
      </div>
      {erreur && <p role="alert">{erreur}</p>}
      <button type="submit" className="confirmer" disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Un instant…" : "Enregistrer le prix"}</button>
      <button type="button" className="annuler" onClick={onAnnuler}>Annuler</button>
    </form>
  );
}
