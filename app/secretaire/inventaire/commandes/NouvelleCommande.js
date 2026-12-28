"use client";

// Panneau « Nouvelle commande » : chez qui, et les pièces qu'il y a déjà à
// commander chez lui. La suite se fait sur la fiche de la commande. Styles :
// .emp-nouveau et .cmd-nouvelle, globals.css.

import { useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { nbPieces } from "@/lib/fournisseurVisuel";
import { Tete } from "../../../components/CarteDossier";
import { Icone } from "../../../components/StyleSection";
import { OptionsFournisseurs } from "./VisuelCommande";

// groupes : groupesACommander ; brouillons : commandes pas encore envoyées ;
// onCreer(fournisseurId, lignes)
export default function NouvelleCommande({ fournisseurs, initial, groupes, brouillons, voirFournisseurs, enCours, erreur, onCreer, onAnnuler }) {
  const [id, setId] = useState(fournisseurs.some((f) => f.id === initial) ? initial : "");
  const [avec, setAvec] = useState(true);
  const groupe = id && groupes.find((g) => g.fournisseurId === id), brouillon = id && brouillons.find((c) => c.fournisseurId === id);
  const lignes = groupe && avec ? groupe.pieces.map((p) => ({ pieceId: p.id, qte: p.qte })) : [];
  return (
    <form className="bon-carte emp-nouveau cmd-nouvelle" onSubmit={(e) => { e.preventDefault(); if (id) onCreer(id, lignes); }}>
      <Tete icone="panier" titre="Nouvelle commande"><span>Rien ne part chez le fournisseur sans ton accord</span></Tete>
      <div className="corps">
        <label className="etiquette" htmlFor="cmd-chez">Chez quel fournisseur ?</label>
        <select id="cmd-chez" className="champ" value={id} onChange={(e) => setId(e.target.value)} required>
          <option value="">Choisir…</option>
          <OptionsFournisseurs fournisseurs={fournisseurs} />
        </select>
        {groupe && <label className="case"><input type="checkbox" checked={avec} onChange={(e) => setAvec(e.target.checked)} /><span>Y mettre ce qu&apos;il y a à commander chez lui<small>{nbPieces(groupe.pieces.length)}, {argent(groupe.total)} : {groupe.pieces.slice(0, 3).map((p) => p.nom).join(", ")}{groupe.pieces.length > 3 && "…"}</small></span></label>}
        {brouillon && <p className="deja"><Icone nom="document" taille={16} /><span>La <Link href={`/secretaire/inventaire/commandes/${brouillon.id}`}>commande {brouillon.numero}</Link> chez lui n&apos;est pas encore envoyée{lignes.length > 0 && " : ces pièces s'y ajouteront"}.</span></p>}
        {!fournisseurs.length && <p className="deja"><Icone nom="alerte" taille={16} /><span>Aucun fournisseur actif : ajoute-le d&apos;abord dans les Fournisseurs.</span></p>}
      </div>
      <footer>
        {erreur && <p role="alert">{erreur}</p>}
        {voirFournisseurs && <Link className="bon-lien" href="/gerant/fournisseurs">Il n&apos;est pas dans la liste ?</Link>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={!id || enCours}><Icone nom="panier" taille={17} />{enCours ? "Un instant…" : brouillon && lignes.length ? "Les ajouter" : "Créer la commande"}</button>
      </footer>
    </form>
  );
}
