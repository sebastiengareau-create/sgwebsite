"use client";

// Les travaux d'une soumission : chaque tâche avec son temps estimé (et le
// temps habituel de l'atelier), et ses pièces, écrites ou choisies dans
// l'inventaire. Styles : .nbon, globals.css.

import { useEffect, useMemo, useRef, useState } from "react";
import { CLIENT, estVr } from "@/lib/client";
import { pieceCorrespond } from "@/lib/codesBarres";
import { argent } from "@/lib/format";
import { arrondirQte, formaterQte, montantLigne } from "@/lib/quantites";
import IndiceBareme from "../../../../components/IndiceBareme";
import { Icone } from "../../../../components/StyleSection";
import { VignetteTravail } from "../../../nouveau/TravauxDuBon";

export function nouvelleTache() {
  return { id: Math.random().toString(36).slice(2), description: "", tempsEstime: "", pieces: [] };
}
export function nouvellePiece() {
  return { id: Math.random().toString(36).slice(2), nom: "", prixEstime: "", qte: "1", pieceId: null };
}
// Pièce choisie dans l'inventaire : nom et prix de vente de la fiche (le prix
// reste modifiable). Rien ne sort du stock ici — seulement quand la
// soumission devient un bon ou une facture.
function pieceDeLInventaire(piece) {
  return { id: Math.random().toString(36).slice(2), nom: piece.nom, prixEstime: String(piece.prix ?? ""), qte: "1", pieceId: piece.id };
}
// Ajoute une pièce de l'inventaire à une liste : déjà là, sa quantité monte
export function ajouterDeLInventaire(liste, piece) {
  const existante = liste.find((p) => p.pieceId === piece.id);
  if (!existante) return [...liste, pieceDeLInventaire(piece)];
  return liste.map((p) => (p === existante ? { ...p, qte: String(arrondirQte((Number(String(p.qte).replace(",", ".")) || 0) + 1)) } : p));
}
export const ligneDuFormulaire = (p) => ({ id: p.id, nom: p.nom, prixEstime: String(p.prixEstime), qte: String(p.qte), pieceId: p.pieceId || null });
// Quantité saisie (« 0,5 » ou « 0.5 ») → nombre
export const qteNombre = (v) => Number(String(v ?? "").replace(",", ".")) || 0;

// « 3 en stock », ou pour un kit : combien le stock permet d'en faire
function libelleStock(p) {
  if (!p.estKit) return `${formaterQte(p.qte)} en stock${p.fraction ? " · au dixième" : ""}`;
  return p.qte >= 999 ? "kit" : `kit · ${p.qte} possible${p.qte > 1 ? "s" : ""}`;
}

const Retirer = ({ titre, onClick }) => <button type="button" className="outil" onClick={onClick} title={titre} aria-label={titre}><Icone nom="poubelle" taille={17} /></button>;

function LignePiece({ piece: p, inventaire, onChange, onSupprimer }) {
  // Pièce de l'inventaire : son nom vient de la fiche ; le stock affiché
  // n'est qu'indicatif — rien n'est réservé ni déduit avant le transfert
  const fiche = p.pieceId ? inventaire.find((x) => x.id === p.pieceId) : null;
  const qte = qteNombre(p.qte);
  const manque = fiche && !CLIENT.stockNegatifBons && arrondirQte(qte) > arrondirQte(fiche.qte);
  // Pièce de l'inventaire à l'unité : nombre entier ; vendue en fraction ou
  // en texte libre : au dixième (lib/quantites.js)
  const enFraction = !p.pieceId || (!!fiche?.fraction && !fiche?.estKit);
  return (
    <div className="piece">
      {p.pieceId
        ? <span className="nom" title="Pièce de l'inventaire, déduite du stock seulement quand la soumission devient un bon ou une facture"><Icone nom="boite" taille={16} />{p.nom}</span>
        : <input className="champ nom" placeholder="Nom de la pièce" aria-label="Nom de la pièce" value={p.nom} onChange={(e) => onChange("nom", e.target.value)} />}
      <input className="champ qte" type="number" min={0} step={enFraction ? 0.1 : 1} inputMode={enFraction ? "decimal" : "numeric"} placeholder="Qté" aria-label="Quantité" value={p.qte} onChange={(e) => onChange("qte", e.target.value)} />
      <input className="champ prix" type="number" min={0} step="0.01" placeholder="Prix $" aria-label="Prix unitaire" value={p.prixEstime} onChange={(e) => onChange("prixEstime", e.target.value)} />
      <b>{argent(montantLigne(qte, Number(p.prixEstime) || 0))}</b>
      <Retirer titre="Retirer la pièce" onClick={onSupprimer} />
      {p.pieceId && (
        <small className={manque ? "manque" : undefined}>
          {fiche ? `${fiche.numero ? `#${fiche.numero} · ` : ""}${libelleStock(fiche)}${manque ? ", pas assez pour transférer en ce moment" : ""}` : "Pièce désactivée ou retirée : elle ne pourra pas sortir du stock"}
        </small>
      )}
    </div>
  );
}

// Pièces les plus listées d'un coup dans le choix : l'inventaire peut en
// compter des milliers, la recherche trouve les autres
const MAX_SUGGESTIONS_PIECES = 50;

// Boutons d'ajout d'une pièce : estimée en texte libre, ou choisie dans
// l'inventaire (recherche par nom, numéro ou code-barres)
function AjoutPieces({ inventaire, onAjouterLibre, onAjouterInventaire }) {
  const [ouvert, setOuvert] = useState(false);
  const [recherche, setRecherche] = useState("");
  const boite = useRef(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => { if (!boite.current?.contains(e.target)) setOuvert(false); };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [ouvert]);

  const trouvees = useMemo(() => {
    const q = recherche.trim();
    return q ? inventaire.filter((p) => pieceCorrespond(p, q)) : inventaire;
  }, [recherche, inventaire]);
  function choisir(piece) {
    onAjouterInventaire(piece);
    setOuvert(false);
    setRecherche("");
  }
  return (
    <div className="ajout-pieces" ref={boite}>
      {inventaire.length > 0 && <button type="button" className="bon-bouton" aria-expanded={ouvert} onClick={() => { setOuvert(!ouvert); setRecherche(""); }}><Icone nom="boite" taille={16} />Pièce de l&apos;inventaire</button>}
      <button type="button" className="bon-bouton" onClick={onAjouterLibre}><Icone nom="plus" taille={16} />Pièce estimée</button>
      {ouvert && (
        <div className="trouves">
          <div className="cherche">
            <input className="champ" autoFocus value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, numéro ou code-barres" aria-label="Chercher une pièce"
              onKeyDown={(e) => { if (e.key === "Escape") setOuvert(false); if (e.key === "Enter") { e.preventDefault(); if (trouvees.length) choisir(trouvees[0]); } }} />
            <p>Le stock ne bouge pas avant que la soumission devienne un bon ou une facture.</p>
          </div>
          {!trouvees.length && <p>Aucune pièce trouvée</p>}
          {trouvees.slice(0, MAX_SUGGESTIONS_PIECES).map((p) => (
            <button key={p.id} type="button" onClick={() => choisir(p)}>
              <span><b>{p.nom}</b><small>{p.numero ? `#${p.numero} · ` : ""}<i className={p.qte <= 0 ? "manque" : undefined}>{libelleStock(p)}</i></small></span><strong>{argent(Number(p.prix || 0))}</strong>
            </button>
          ))}
          {trouvees.length > MAX_SUGGESTIONS_PIECES && <p>Et {trouvees.length - MAX_SUGGESTIONS_PIECES} autres : écris un nom ou un numéro pour préciser.</p>}
        </div>
      )}
    </div>
  );
}

// Une liste de pièces et ses boutons. onListe(changement : liste → liste)
export function PiecesEstimees({ pieces, inventaire, onListe }) {
  return (
    <div className="pieces">
      {pieces.map((p) => (
        <LignePiece key={p.id} piece={p} inventaire={inventaire} onChange={(champ, valeur) => onListe((l) => l.map((x) => (x.id === p.id ? { ...x, [champ]: valeur } : x)))} onSupprimer={() => onListe((l) => l.filter((x) => x.id !== p.id))} />
      ))}
      <AjoutPieces inventaire={inventaire} onAjouterLibre={() => onListe((l) => [...l, nouvellePiece()])} onAjouterInventaire={(piece) => onListe((l) => ajouterDeLInventaire(l, piece))} />
    </div>
  );
}

// taches : [{ id, description, tempsEstime, pieces }] ; onTaches(changement) ;
// avecPieces : les pièces de chacune (sinon elles sont en haut, profil
// piecesEnHautDuBon) ; marque : celle du véhicule, pour le barème de temps
export default function TravauxEstimes({ taches, onTaches, avecPieces, inventaire, taux, marque }) {
  const boite = useRef(null), viser = useRef(null);
  useEffect(() => {
    if (viser.current === null) return;
    boite.current.querySelectorAll("input.quoi")[viser.current]?.focus();
    viser.current = null;
  }, [taches.length]);
  const changer = (id, morceau) => onTaches((l) => l.map((t) => (t.id === id ? { ...t, ...morceau(t) } : t)));
  const ajouter = (i) => { viser.current = i + 1; onTaches((l) => [...l.slice(0, i + 1), nouvelleTache(), ...l.slice(i + 1)]); };
  // Entrée : le temps, puis la tâche suivante — jamais envoyer à moitié écrit
  function entree(e, i) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (e.target.classList.contains("quoi")) return e.target.closest(".estimee").querySelector("input.temps").focus();
    const suivante = boite.current.querySelectorAll("input.quoi")[i + 1];
    if (suivante) suivante.focus();
    else if (taches[i].description.trim()) ajouter(i);
  }
  return (
    <div className="estimees" ref={boite}>
      {taches.map((t, i) => (
        <div className="estimee" key={t.id}>
          <div className="ligne">
            {t.description.trim() ? <VignetteTravail texte={t.description} /> : <span className="vignette vide">{i + 1}</span>}
            <input className="champ quoi" value={t.description} onChange={(e) => changer(t.id, () => ({ description: e.target.value }))} onKeyDown={(e) => entree(e, i)} aria-label={`Tâche ${i + 1}`} placeholder={estVr ? "Ex. : Remplacer la toile de l'auvent" : "Ex. : Remplacement des plaquettes de frein"} />
            <label className="duree"><input className="champ temps" type="number" min={0} step="0.25" placeholder="0" value={t.tempsEstime} onChange={(e) => changer(t.id, () => ({ tempsEstime: e.target.value }))} onKeyDown={(e) => entree(e, i)} aria-label={`Temps estimé de la tâche ${i + 1}, en heures`} />h</label>
            <b>{argent((Number(t.tempsEstime) || 0) * taux)}</b>
            {taches.length > 1 && <Retirer titre="Retirer la tâche" onClick={() => onTaches((l) => l.filter((x) => x.id !== t.id))} />}
          </div>
          {/* Temps habituel de ce travail à l'atelier (barème appris des poinçons) */}
          <IndiceBareme description={t.description} marque={marque} valeur={t.tempsEstime} onUtiliser={(h) => changer(t.id, () => ({ tempsEstime: String(h) }))} />
          {avecPieces && <PiecesEstimees pieces={t.pieces} inventaire={inventaire} onListe={(changement) => changer(t.id, (x) => ({ pieces: changement(x.pieces) }))} />}
        </div>
      ))}
      <button type="button" className="bon-plus" onClick={() => ajouter(taches.length - 1)}>Ajouter une tâche</button>
    </div>
  );
}
