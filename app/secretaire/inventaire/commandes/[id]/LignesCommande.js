"use client";

// Les pièces d'une commande : son numéro chez le fournisseur, la quantité et le
// prix, à corriger tant que rien n'est reçu ; ce qu'elle coûte ailleurs ; et le
// champ pour en ajouter, qui cherche aussi dans la liste de prix du
// fournisseur. Styles : .cmd-lignes et .cmd-ajout, globals.css.

import { useEffect, useState } from "react";
import { fournisseurPropose } from "@/lib/recherchePieces";
import { prixVenteArticle, cleNumero } from "@/lib/catalogueFournisseur";
import { CLIENT } from "@/lib/client";
import { trouverPieceParScan, pieceCorrespond } from "@/lib/codesBarres";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { appeler } from "../../../../bons/outilsBon";
import ScannerCodeBarres from "../../../../components/ScannerCodeBarres";
import { Icone } from "../../../../components/StyleSection";
import { ImagePiece } from "../../VisuelPiece";

const MAX_SUGGESTIONS = 50; // l'inventaire peut compter des milliers de pièces

// Un prix dans son champ : 9,2 → « 9.20 », 0,125 tel quel
export const enPrix = (n) => (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? Number(n).toFixed(2) : String(n));

// Le site du fournisseur de la commande en premier (même nom, à peu près)
export function triesParFournisseur(sites, nom) {
  const proche = (s) => (fournisseurPropose(s.nom, [{ id: 1, nom }]) ? 0 : 1);
  return [...sites].sort((a, b) => proche(a) - proche(b));
}

// ligne : celle à l'écran ; enregistree : celle du serveur (ce qui est reçu)
export function LigneCommande({ ligne, piece, enregistree, nomCategorie, fournisseurId, modifiable, onChange, onRetirer }) {
  const prix = Number(ligne.coutUnitaire) || 0, nom = piece?.nom || "?";
  const ailleurs = (piece?.fournisseurs || []).filter((f) => f.fournisseurId !== fournisseurId && f.coutant != null).sort((a, b) => a.coutant - b.coutant);
  const recue = enregistree?.qteRecue || 0;
  return (
    <div className={`ligne${modifiable ? "" : " fixe"}`}>
      <span className="im"><ImagePiece piece={piece || { nom: "" }} nomCategorie={nomCategorie} taille={42} /></span>
      <span className="quoi">
        <b>{nom}</b>
        <small>{[piece?.numero, !modifiable && ligne.numeroFournisseur && ligne.numeroFournisseur !== piece?.numero && `chez lui ${ligne.numeroFournisseur}`, piece?.qte != null && `en stock ${formaterQte(piece.qte)}`].filter(Boolean).join(" · ")}</small>
        {ailleurs.length > 0 && modifiable && <small>Ailleurs : {ailleurs.slice(0, 3).map((f, i) => <span key={f.id} className={f.coutant < prix ? "moins" : undefined}>{i > 0 && ", "}{f.fournisseur?.nom} {argent(f.coutant)}</span>)}</small>}
        {recue > 0 && <small className={recue >= enregistree.qteCommandee ? "recue" : "partie"}>{recue >= enregistree.qteCommandee ? "Tout est reçu" : `${recue} sur ${enregistree.qteCommandee} reçues`}</small>}
      </span>
      {modifiable ? (
        <>
          <label className="no"><span>Numéro chez lui</span><input className="champ" value={ligne.numeroFournisseur} onChange={(e) => onChange("numeroFournisseur", e.target.value)} placeholder="facultatif" aria-label={`Numéro de ${nom} chez le fournisseur`} /></label>
          <label className="qte"><span>Qté</span><input className="champ" type="number" min={1} value={ligne.qteCommandee} onChange={(e) => onChange("qteCommandee", e.target.value)} aria-label={`Quantité de ${nom}`} /></label>
          <label className="prix"><span>Prix</span><input className="champ" type="number" min={0} step="0.01" value={ligne.coutUnitaire} onChange={(e) => onChange("coutUnitaire", e.target.value)} aria-label={`Prix de ${nom}`} /></label>
        </>
      ) : <span className="calcul">{ligne.qteCommandee} × {argent(prix)}</span>}
      <b className="total">{argent((parseInt(ligne.qteCommandee) || 0) * prix)}</b>
      {modifiable && <button type="button" className="bon-outil" onClick={onRetirer} aria-label={`Retirer ${nom}`} title="Retirer de la commande"><Icone nom="poubelle" taille={15} /></button>}
    </div>
  );
}

// catalogue : sur une commande pas encore envoyée, la liste de prix du
// fournisseur (lib/catalogueFournisseur.js) est cherchée aussi ; un article
// s'ajoute par la recherche de pièces (fiche d'inventaire créée au besoin) :
// { commande, onAjoutee, avantAjout }
export function AjoutPiece({ pieces, onAjouter, catalogue = null }) {
  const [recherche, setRecherche] = useState("");
  const [scanner, setScanner] = useState(false);
  const [message, setMessage] = useState(null); // { texte, alerte }
  const [articles, setArticles] = useState([]);
  const [ajoutEnCours, setAjoutEnCours] = useState(null);

  const q = recherche.trim().toLowerCase();
  const suggestions = q ? pieces.filter((p) => pieceCorrespond(p, q)) : [];

  // Liste de prix du fournisseur : cherchée une demi-seconde après la frappe
  const fournisseurId = catalogue?.commande.fournisseurId;
  useEffect(() => {
    if (!fournisseurId || q.length < 2) { setArticles([]); return; }
    let annule = false;
    const minuterie = setTimeout(async () => {
      const res = await appeler(`/api/fournisseurs/${fournisseurId}/catalogue?q=${encodeURIComponent(q)}`, "GET");
      if (!annule) setArticles(res.ok ? res.data.articles || [] : []);
    }, 500);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [q, fournisseurId]);
  // Un article déjà en inventaire (même numéro ou même numéro chez ce
  // fournisseur) paraît déjà dans les pièces : pas deux fois
  const cles = new Set(suggestions.flatMap((p) => [p.numero, ...(p.fournisseurs || []).filter((f) => f.fournisseurId === fournisseurId).map((f) => f.numeroFournisseur)]).filter(Boolean).map(cleNumero));
  const nouveaux = articles.filter((a) => !cles.has(a.numeroCle));

  useEffect(() => {
    if (!message) return;
    const minuterie = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(minuterie);
  }, [message]);

  function choisir(p) {
    onAjouter(p);
    setRecherche("");
    setMessage({ texte: `${p.nom} ajoutée` });
  }
  async function ajouterArticle(a) {
    if (!(await catalogue.avantAjout())) return;
    let prixVente = prixVenteArticle(a, CLIENT.margePrixVente);
    if (prixVente == null && !pieces.some((p) => cleNumero(p.numero) === a.numeroCle)) {
      prixVente = window.prompt(`Prix de vente au client de « ${a.description} » (nouvelle pièce d'inventaire) :`, a.coutant != null ? String(a.coutant) : "");
      if (prixVente === null) return;
    }
    setAjoutEnCours(a.id);
    const res = await appeler("/api/commandes-fournisseurs/recherche", "POST", { description: a.description, numero: a.numero, qte: 1, coutUnitaire: a.coutant ?? "", prixVente, commandeId: catalogue.commande.id });
    setAjoutEnCours(null);
    if (!res.ok) return setMessage({ texte: res.erreur, alerte: true });
    catalogue.onAjoutee({ piece: res.data.piece, ligne: res.data.ligne });
    setRecherche("");
    setMessage({ texte: `${a.description} ajoutée${res.data.pieceCreee ? ", avec sa fiche d'inventaire" : ""}` });
  }

  return (
    <div className="cmd-ajout">
      <div className="champs">
        <span className="chercher"><Icone nom="loupe" taille={17} /><input className="champ" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Ajouter une pièce : nom, numéro…" aria-label="Ajouter une pièce" autoComplete="off" /></span>
        <button type="button" className="bon-carre" onClick={() => setScanner(true)} title="Scanner une pièce" aria-label="Scanner une pièce"><Icone nom="camera" taille={18} /></button>
      </div>
      {q && (
        <div className="trouvees">
          {suggestions.slice(0, MAX_SUGGESTIONS).map((p) => <button key={p.id} type="button" onClick={() => choisir(p)}><span><b>{p.nom}</b><small>{p.numero} · en stock {formaterQte(p.qte)}</small></span><Icone nom="plus" taille={16} /></button>)}
          {suggestions.length > MAX_SUGGESTIONS && <p>Et {suggestions.length - MAX_SUGGESTIONS} autres : précise la recherche.</p>}
          {nouveaux.length > 0 && <p className="titre">Dans la liste de prix de {catalogue.commande.fournisseur.nom}, pas encore en inventaire</p>}
          {nouveaux.map((a) => <button key={a.id} type="button" onClick={() => ajouterArticle(a)} disabled={!!ajoutEnCours}><span><b>{a.description}</b><small>{a.numero}{a.marque ? ` · ${a.marque}` : ""}</small></span><em>{ajoutEnCours === a.id ? "…" : a.coutant != null ? argent(a.coutant) : "prix ?"}</em><Icone nom="plus" taille={16} /></button>)}
          {!suggestions.length && !nouveaux.length && <p>Aucune pièce trouvée{catalogue ? " dans l'inventaire ni dans sa liste de prix" : ""}. Ajoute-la d&apos;abord à l&apos;inventaire.</p>}
        </div>
      )}
      {message && <p className={message.alerte ? "bon-erreur" : "bon-succes"} role="status">{message.texte}</p>}
      {scanner && (
        <ScannerCodeBarres
          titre="Ajouter une pièce à la commande" onFermer={() => setScanner(false)}
          onDetecte={(texte) => {
            setScanner(false);
            const { piece, code } = trouverPieceParScan(pieces, texte);
            if (piece) choisir(piece);
            else setMessage({ texte: `Code « ${code} » inconnu dans l'inventaire.`, alerte: true });
          }}
        />
      )}
    </div>
  );
}
