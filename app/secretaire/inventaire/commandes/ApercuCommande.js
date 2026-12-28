"use client";

// Aperçu à côté du tableau des Commandes (par-dessus la page au téléphone et à
// la tablette) : une commande — où elle en est, ses pièces, les bons qui
// l'attendent —, ou ce qu'il y a à commander chez un fournisseur. Un seul gros
// bouton. Styles : .facture-apercu, .bon-apercu, .dep-apercu, .piece-apercu,
// .fourn-apercu et .cmd-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { COLONNES_COMMANDES, estEnAttente, piecesCommandees, raisonCommander, texteDepuis, totalCommande, totalPieces } from "@/lib/commandesVisuel";
import { argent } from "@/lib/format";
import { nbPieces } from "@/lib/fournisseurVisuel";
import { appeler } from "../../../bons/outilsBon";
import { Icone } from "../../../components/StyleSection";
import { usePanneauApercu } from "../../../components/usePanneauApercu";
import { ImageFournisseur } from "../../../gerant/fournisseurs/VisuelFournisseur";
import { Arrivee, Etapes, OptionsFournisseurs, Pastille, etatAffiche } from "./VisuelCommande";

const PAGE = "/secretaire/inventaire/commandes", API = "/api/commandes-fournisseurs";

// commande ou groupe : ce qui est montré ; fournisseur : le sien ; ouvert :
// par-dessus la page, sur un petit écran ; message : { texte, alerte, lien }
export default function ApercuCommande({ commande: c, groupe: g, fournisseur, ouvert, maintenant, message, onFermer, ...reste }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const etat = c ? etatAffiche(c, maintenant) : { court: "À commander", icone: "panier", classe: "attente", couleur: COLONNES_COMMANDES.COMMANDER.couleur };
  const titre = c ? c.numero : fournisseur?.nom || "Sans fournisseur";
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cmd-apercu${ouvert ? " ouvert" : ""}`} aria-label={titre} style={{ "--c": etat.couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{titre}</h2><span>{c ? c.fournisseur.nom : nbPieces(g.pieces.length)}</span></div>
          <Pastille etat={etat} />
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        {c ? <Commande key={`${c.id} ${c.statut}`} {...{ c, fournisseur, maintenant, message, ...reste }} /> : <Groupe key={`${g.id} ${g.pieces.map((p) => p.id).join(" ")}`} {...{ g, fournisseur, message, ...reste }} />}
      </aside>
    </>
  );
}

const Message = ({ message }) => message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}{message.lien && <> <Link href={message.lien.href}>{message.lien.texte}</Link></>}</span></p>;

const numeroTel = (f) => f?.telephone?.replace(/[^\d+]/g, "");
export const lienCourriel = (f, c) => `mailto:${f.courriel}${c ? `?subject=${encodeURIComponent(`Commande ${c.numero}`)}` : ""}`;

export function CarteFournisseurApercu({ f, nom, children }) {
  const tel = numeroTel(f);
  return (
    <div className="vehicule">
      <span className="cliche"><ImageFournisseur f={f || { image: "colis" }} /></span>
      <div>
        <b>{nom}</b>
        {tel && <a href={`tel:${tel}`}>{f.telephone}</a>}
        {f?.courriel && <a href={`mailto:${f.courriel}`} title={f.courriel}>{f.courriel}</a>}
        {children}
      </div>
    </div>
  );
}

export function Joindre({ f, c }) {
  const tel = numeroTel(f);
  return (
    <>
      {tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à la fiche du fournisseur"><Icone nom="telephone" taille={16} />Appeler</button>}
      {f?.courriel ? <a href={lienCourriel(f, c)}><Icone nom="courriel" taille={16} />Écrire</a> : <button type="button" disabled title="Aucun courriel à la fiche du fournisseur"><Icone nom="courriel" taille={16} />Écrire</button>}
    </>
  );
}

function Commande({ c, fournisseur, maintenant, message, voirFournisseurs, voirBons, onChange }) {
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState("");
  const fiche = `${PAGE}/${c.id}`, attendue = estEnAttente(c), facture = c.depenses[c.depenses.length - 1];

  async function changer(statut, texte) {
    setRefus("");
    setEnCours(true);
    const res = await appeler(`${API}/${c.id}`, "PATCH", { statut });
    setEnCours(false);
    if (!res.ok) return setRefus(res.erreur);
    onChange({ texte });
  }

  let principal;
  if (c.statut === "BROUILLON") principal = c.lignes.length
    ? <button type="button" className="principal" disabled={enCours} title="Une fois commandée chez le fournisseur : au comptoir, au téléphone ou sur son site" onClick={() => changer("ENVOYEE", `${c.numero} est passée : elle est en route.`)}><Icone nom="camion" taille={18} />{enCours ? "Un instant…" : `Commande passée · ${argent(totalCommande(c))}`}</button>
    : <Link className="principal" href={fiche}><Icone nom="plus" taille={18} />Ajouter des pièces</Link>;
  else if (attendue) principal = <Link className="principal" href={`${fiche}?recevoir=1`}><Icone nom="boite" taille={18} />{c.statut === "RECUE_PARTIELLE" ? "Recevoir le reste" : "Recevoir la marchandise"}</Link>;
  else if (c.statut === "ANNULEE") principal = <button type="button" className="principal" disabled={enCours} onClick={() => changer("BROUILLON", `${c.numero} est rouverte : à vérifier, puis à envoyer.`)}><Icone nom="echange" taille={18} />Rouvrir la commande</button>;
  else if (facture && voirFournisseurs) principal = <Link className="principal" href={`/gerant/comptabilite/comptes-a-payer/${facture.id}`}><Icone nom="banque" taille={18} />{facture.statut === "IMPAYEE" ? `Payer sa facture · ${argent(facture.montant)}` : "Voir sa facture"}</Link>;
  else principal = <Link className="principal" href={fiche}><Icone nom="oeil" taille={18} />Voir la commande</Link>;

  return (
    <>
      <div className="corps">
        <Message message={message} />
        <CarteFournisseurApercu f={fournisseur} nom={c.fournisseur.nom}><span>{texteDepuis(c, maintenant)}{c.creePar && `, par ${c.creePar}`}</span></CarteFournisseurApercu>
        <Etapes statut={c.statut} />
        {attendue && <div className="ensemble"><Arrivee c={c} maintenant={maintenant} /></div>}
        <div className="ensemble">
          <h3><span>{c.lignes.length ? nbPieces(piecesCommandees(c)) : "Aucune pièce encore"}</span><span>{argent(totalCommande(c))} avant taxes</span></h3>
          {c.lignes.map((l) => <div key={l.id} className="rangee"><span>{l.piece.nom}<small>{l.qteRecue > 0 && l.reste > 0 ? `${l.qteRecue} sur ${l.qteCommandee} reçues` : pluriel(l.qteCommandee, "unité")}, {l.numeroFournisseur || l.piece.numero}</small></span><b>{argent(l.qteCommandee * l.coutUnitaire)}</b></div>)}
        </div>
        {c.bons.length > 0 && c.statut !== "RECUE" && <p className="avis"><Icone nom="outils" taille={16} /><span>{c.bons.length > 1 ? "Des bons attendent" : "Un bon attend"} ces pièces : {c.bons.map((b, i) => <span key={b.id}>{i > 0 && ", "}{voirBons ? <Link href={`/bons/${b.id}`}>{b.numero}</Link> : b.numero}</span>)}</span></p>}
        {c.note && <p className="derniere"><Icone nom="bulle" taille={14} /><span>{c.note}</span></p>}
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {principal}
        <div className="autres">
          {c.statut === "BROUILLON" && c.lignes.length > 0 ? <Link href={fiche}><Icone nom="crayon" taille={16} />Modifier</Link> : <a href={`${API}/${c.id}/pdf`} target="_blank" rel="noopener"><Icone nom="imprimante" taille={16} />PDF</a>}
          <Joindre f={fournisseur} c={c} />
        </div>
        <div className="liens">
          <Link href={fiche}>Voir la fiche complète</Link>
          {c.statut === "BROUILLON" && c.lignes.length > 0 && <a href={`${API}/${c.id}/pdf`} target="_blank" rel="noopener">Bon de commande (PDF)</a>}
        </div>
      </div>
    </>
  );
}

// Les pièces à commander chez un fournisseur : lesquelles, combien, ou plutôt
// chez un autre. Elles vont dans une commande à vérifier.
function Groupe({ g, fournisseur, fournisseurs, message, onChez, onCommandee }) {
  const [pris, setPris] = useState(() => g.pieces.map((p) => p.id));
  const [qtes, setQtes] = useState({});
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState("");
  const qte = (p) => Math.max(0, Math.floor(Number(qtes[p.id] ?? p.qte) || 0));
  const choisies = g.pieces.filter((p) => pris.includes(p.id) && qte(p) > 0).map((p) => ({ ...p, qte: qte(p) }));
  const tout = g.pieces.every((p) => pris.includes(p.id)), montant = totalPieces(choisies);

  async function commander() {
    setRefus("");
    setEnCours(true);
    const res = await appeler(API, "POST", { fournisseurId: g.fournisseurId, ajouterAuBrouillon: true, lignes: choisies.map((p) => ({ pieceId: p.id, qte: p.qte })) });
    setEnCours(false);
    if (!res.ok) return setRefus(res.erreur);
    onCommandee(res.data, choisies.length);
  }
  const chezAutre = (p) => (
    <select value={g.fournisseurId || ""} onChange={(e) => onChez(p, e.target.value)} aria-label={`Fournisseur pour ${p.nom}`} title="Commander chez un autre fournisseur">
      {!g.fournisseurId && <option value="">Chez qui ?</option>}
      <OptionsFournisseurs fournisseurs={fournisseurs} texte={(f) => { const prix = p.prix.find((x) => x.id === f.id)?.cout; return prix != null ? ` : ${argent(prix)}` : ""; }} />
    </select>
  );

  return (
    <>
      <div className="corps">
        <Message message={message} />
        {fournisseur ? <CarteFournisseurApercu f={fournisseur} nom={fournisseur.nom}>{fournisseur.delai && <span>Livre en {pluriel(fournisseur.delai, "jour")} d&apos;habitude</span>}</CarteFournisseurApercu>
          : <p className="avis"><Icone nom="immeuble" taille={16} /><span>La fiche de ces pièces ne dit pas chez qui les commander. Choisis un fournisseur pour chacune.</span></p>}
        <div className="ensemble cmd-pieces">
          <h3><span>Pièces à commander</span>{g.fournisseurId && g.pieces.length > 1 && <button type="button" onClick={() => setPris(tout ? [] : g.pieces.map((p) => p.id))}>{tout ? "Rien cocher" : "Tout cocher"}</button>}</h3>
          {g.pieces.map((p) => {
            const { texte, alerte } = raisonCommander(p);
            return (
              <div key={p.id} className="piece">
                <label>{g.fournisseurId && <input type="checkbox" checked={pris.includes(p.id)} onChange={() => setPris(pris.includes(p.id) ? pris.filter((x) => x !== p.id) : [...pris, p.id])} />}<span>{p.nom}<small className={alerte ? "danger" : undefined}>{texte}</small></span></label>
                {g.fournisseurId && <input type="number" min={1} step={1} className="qte" value={qtes[p.id] ?? p.qte} onChange={(e) => setQtes({ ...qtes, [p.id]: e.target.value })} aria-label={`Quantité de ${p.nom}`} />}
                <b>{argent(qte(p) * p.cout)}</b>
                {chezAutre(p)}
              </div>
            );
          })}
        </div>
      </div>
      {g.fournisseurId && (
        <div className="pied">
          {refus && <p className="refus" role="alert">{refus}</p>}
          <button type="button" className="principal" disabled={!choisies.length || enCours} onClick={commander}><Icone nom="panier" taille={18} />{enCours ? "Un instant…" : `Commander${choisies.length > 1 ? ` ${choisies.length} pièces` : ""}${montant > 0 ? ` · ${argent(montant)}` : ""}`}</button>
          <p className="aide">Elles vont dans une commande à vérifier : rien ne part tout de suite.</p>
        </div>
      )}
    </>
  );
}
