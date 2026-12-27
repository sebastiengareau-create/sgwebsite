"use client";

// Carte « Pièces » du bon : toutes ses pièces d'inventaire, à modifier ou à
// retirer, et le champ pour en ajouter (AjoutPiece.js). Au garage, chaque
// pièce appartient à une tâche, dont le nom est écrit dessous (taches) ; avec
// le profil piecesEnHautDuBon ou sur une facture comptoir, les nouvelles vont
// toutes sur problemeId. Styles : .bon-pieces, globals.css.

import { useEffect, useState } from "react";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import { libelleContenuKit } from "@/lib/kits";
import { attributsChampQte, formaterQte, montantLigne } from "@/lib/quantites";
import { Icone } from "../components/StyleSection";
import AjoutPiece from "./AjoutPiece";
import RetourPiece from "./RetourPiece";
import { appeler } from "./outilsBon";

export default function PiecesBon({ titre = "Pièces", bonId, problemeId, taches = [], pieces, inventaire, fournisseurs, peutCommander, verrouille, onRechercherPieces, onRafraichir }) {
  const [edition, setEdition] = useState(null); // { id, prix, qte }
  const [retour, setRetour] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const total = pieces.reduce((s, l) => s + montantLigne(l.qte, l.prix), 0);
  const nomTache = (id) => taches.find((t) => t.id === id)?.nom;

  useEffect(() => {
    if (!confirmation) return;
    const minuterie = setTimeout(() => setConfirmation(""), 4000);
    return () => clearTimeout(minuterie);
  }, [confirmation]);

  async function agir(ligneId, methode, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bonId}/pieces/${ligneId}`, methode, corps);
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    setEdition(null);
    onRafraichir();
  }

  return (
    <section className="bon-carte" aria-label={titre}>
      <div className="bon-tete"><h2>{titre}<small>{pieces.length}</small></h2>{Math.abs(total) > 0.005 && <b>{argent(total)}</b>}</div>
      <div className="bon-pieces">
        {pieces.length > 0 && <div className="entete"><span>Description</span><span>Qté</span><span>Montant</span><span /></div>}
        {pieces.map((l) => {
          const coutant = CLIENT.coutantPiecesBon ? l.coutant ?? l.piece?.coutant : null; // à l'écran seulement, jamais sur la facture
          const details = [l.piece.numero, nomTache(l.problemeId), l.qte !== 1 && `à ${argent(l.prix)}`, coutant != null && `coûtant ${argent(coutant)}`].filter(Boolean);
          return (
            <div key={l.id} className="ligne">
              <span>
                {l.bo && <em className="bo" title="Commandée, pas encore reçue">B/O</em>}{l.retourDeId && <em className="retour" title="Pièce rapportée par le client">Retour</em>}{l.piece.nom}
                {details.length > 0 && <small>{details.join(" · ")}</small>}
                {l.bo && <small>En commande, pas encore reçue</small>}
                {l.retourDeId && <small>Facture {l.retourFacture} · {l.defectueuse ? "défectueuse, pas remise en stock" : "remise en stock"}</small>}
                {l.kit && <small>Kit, par unité : {libelleContenuKit(l.kit)}</small>}
              </span>
              <span>{formaterQte(l.qte)}</span>
              <span>{argent(montantLigne(l.qte, l.prix))}</span>
              {verrouille ? <span /> : l.retourDeId
                ? <button type="button" className="bon-outil" onClick={() => agir(l.id, "DELETE")} disabled={enCours} aria-label={`Retirer le retour de ${l.piece.nom}`} title="Retirer"><Icone nom="poubelle" taille={15} /></button>
                : <button type="button" className="bon-outil" onClick={() => { setErreur(""); setEdition(edition?.id === l.id ? null : { id: l.id, prix: String(l.prix), qte: String(l.qte) }); }} aria-expanded={edition?.id === l.id} aria-label={`Modifier ${l.piece.nom}`} title="Modifier ou retirer"><Icone nom="crayon" taille={15} /></button>}
              {edition?.id === l.id && (
                <form className="edition" onSubmit={(e) => { e.preventDefault(); agir(l.id, "PATCH", { prix: edition.prix, qte: String(edition.qte).replace(",", ".") }); }}>
                  <label>Qté<input className="champ" type="number" {...attributsChampQte(l.piece?.fraction && !l.kit)} value={edition.qte} onChange={(e) => setEdition({ ...edition, qte: e.target.value })} /></label>
                  <label>Prix ($/unité)<input className="champ" type="number" min={0} step="0.01" value={edition.prix} onChange={(e) => setEdition({ ...edition, prix: e.target.value })} /></label>
                  <button type="submit" className="bon-bouton plein" disabled={enCours}>Enregistrer</button>
                  <button type="button" className="bon-bouton danger" disabled={enCours} onClick={() => agir(l.id, "DELETE")}><Icone nom="poubelle" taille={15} />Retirer</button>
                </form>
              )}
            </div>
          );
        })}
        {!verrouille && (
          <div className="pied">
            <AjoutPiece bonId={bonId} problemeId={problemeId} taches={taches} inventaire={inventaire} fournisseurs={fournisseurs} peutCommander={peutCommander} onRafraichir={onRafraichir} />
            {retour ? <RetourPiece bonId={bonId} problemeId={problemeId} inventaire={inventaire} onFermer={() => setRetour(false)} onFait={(texte) => { setRetour(false); setConfirmation(texte); onRafraichir(); }} /> : (
              <div className="liens">
                {onRechercherPieces && <button type="button" className="bon-lien" onClick={onRechercherPieces}>Chercher chez les fournisseurs</button>}
                <button type="button" className="bon-lien" onClick={() => setRetour(true)}>Retour de pièce</button>
              </div>
            )}
          </div>
        )}
        {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
        {confirmation && <p role="status" className="bon-succes">{confirmation}</p>}
      </div>
    </section>
  );
}
