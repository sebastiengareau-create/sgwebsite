"use client";

// Pièce rapportée par le client (lib/retours.js) : échange ou garantie. Les
// pièces vendues sur ses factures, encore retournables ; la reprise va sur le
// bon (problemeId : la tâche qui la reçoit), au prix payé. Pièce hors
// inventaire : elle entre à l'inventaire, sur une fiche nouvelle ou existante.

import { useEffect, useState } from "react";
import { argent } from "@/lib/format";
import { jourBon } from "@/lib/bonsVisuel";
import { attributsChampQte, formaterQte, qteOuMinimum } from "@/lib/quantites";
import { appeler } from "./outilsBon";

export default function RetourPiece({ bonId, problemeId, inventaire, onFait, onFermer }) {
  const [pieces, setPieces] = useState(null);
  const [choix, setChoix] = useState({}); // id de la ligne vendue → { qte, defectueuse, pieceId, numero, nom }
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    let annule = false;
    appeler(`/api/bons/${bonId}/retours`, "GET").then(({ ok, data, erreur: refus }) => {
      if (annule) return;
      if (ok) setPieces(data.pieces); else setErreur(refus);
    });
    return () => { annule = true; };
  }, [bonId]);

  async function retourner(r) {
    const c = choix[r.id] || {};
    const qte = Math.min(r.qteRetournable, qteOuMinimum(c.qte, !!r.fraction));
    const horsInventaire = r.type === "HORS_INVENTAIRE";
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bonId}/retours`, "POST", {
      ligneOrigineId: r.id, qte, defectueuse: !!c.defectueuse,
      ...(horsInventaire ? { type: "HORS_INVENTAIRE", fiche: c.pieceId ? { pieceId: c.pieceId } : { nouvelle: { nom: c.nom ?? r.nom, numero: c.numero || "" } } } : { problemeId }),
    });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    onFait(c.defectueuse ? "Retour ajouté : pièce défectueuse, pas remise en stock." : horsInventaire ? "Retour ajouté : pièce mise en inventaire." : "Retour ajouté : pièce remise en stock.");
  }

  return (
    <div className="bon-retour">
      <div className="titre"><b>Pièce rapportée par le client</b><button type="button" className="bon-lien" onClick={onFermer}>Fermer</button></div>
      <small>Reprise au prix payé sur sa facture. Pour un échange, ajoute ensuite la pièce de remplacement.</small>
      {!pieces && !erreur && <p role="status">Recherche des pièces déjà vendues…</p>}
      {pieces?.length === 0 && <p>Aucune pièce vendue à ce client sur une facture (hors kits et B/O).</p>}
      {pieces?.length > 0 && (
        <div className="liste">
          {pieces.map((r) => {
            const c = choix[r.id] || { qte: "1", defectueuse: false };
            const changer = (champs) => setChoix((tous) => ({ ...tous, [r.id]: { ...c, ...champs } }));
            return (
              <div key={`${r.type}-${r.id}`}>
                <div className="titre"><span><b>{r.nom}</b>{r.numero && ` · ${r.numero}`}{r.type === "HORS_INVENTAIRE" && " · hors inventaire"}</span><b>{argent(r.prix)}</b></div>
                <small>Facture {r.factureNumero} du {jourBon(r.dateFacture)} {new Date(r.dateFacture).getFullYear()} · {formaterQte(r.qteRetournable)} retournable{r.qteRetournable >= 2 ? "s" : ""}{r.qteRetournable < r.qteVendue ? ` sur ${formaterQte(r.qteVendue)}` : ""}</small>
                <div className="rangee">
                  <input className="champ qte" type="number" {...attributsChampQte(r.fraction)} max={r.qteRetournable} value={c.qte} onChange={(e) => changer({ qte: e.target.value })} aria-label="Quantité rapportée" />
                  <label className="coche"><input type="checkbox" checked={c.defectueuse} onChange={(e) => changer({ defectueuse: e.target.checked })} />Défectueuse, pas remise en stock</label>
                  <button type="button" className="bon-bouton" onClick={() => retourner(r)} disabled={enCours}>Retourner</button>
                </div>
                {r.type === "HORS_INVENTAIRE" && !c.defectueuse && (
                  <div className="fiche">
                    <small>Pièce gardée : elle va en inventaire au coûtant de {argent(r.coutant || 0)}.</small>
                    <select className="champ" value={c.pieceId || ""} onChange={(e) => changer({ pieceId: e.target.value })} aria-label="Fiche d'inventaire">
                      <option value="">Nouvelle fiche d&apos;inventaire</option>
                      {inventaire.filter((p) => !p.estKit).map((p) => <option key={p.id} value={p.id}>{p.numero} — {p.nom}</option>)}
                    </select>
                    {!c.pieceId && (
                      <div className="rangee">
                        <input className="champ" placeholder="Numéro (requis)" value={c.numero || ""} onChange={(e) => changer({ numero: e.target.value })} aria-label="Numéro de la nouvelle fiche" />
                        <input className="champ" placeholder="Nom" value={c.nom ?? r.nom} onChange={(e) => changer({ nom: e.target.value })} aria-label="Nom de la nouvelle fiche" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
    </div>
  );
}
