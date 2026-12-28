"use client";

// Réception d'une commande : à gauche, ce qui est arrivé et les prix facturés ;
// à droite, la facture du fournisseur. Recevoir met à jour le stock et le coût
// moyen, sort les pièces attendues par des bons, et crée la dépense à payer.
// Styles : .cmd-lignes et .cmd-facture, globals.css.

import { useState } from "react";
import { argent } from "@/lib/format";
import { resteARecevoir } from "@/lib/commandesFournisseurs";
import { appeler } from "../../../../bons/outilsBon";
import { Tete } from "../../../../components/CarteDossier";
import { Icone } from "../../../../components/StyleSection";
import { ImagePiece } from "../../VisuelPiece";
import { enPrix } from "./LignesCommande";

const aujourdhui = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
const arrondi = (n) => Math.round(n * 100) / 100;

// onRecue({ montant, depenseId }) ; onAnnuler
export default function ReceptionCommande({ commande, tpsTaux, tvqTaux, onRecue, onAnnuler }) {
  const attendues = commande.lignes.filter((l) => resteARecevoir(l) > 0);
  const lignes = attendues.length ? attendues : commande.lignes;
  const [saisie, setSaisie] = useState(() => Object.fromEntries(lignes.map((l) => [l.id, { qte: String(resteARecevoir(l)), cout: enPrix(l.coutUnitaire) }])));
  const [numeroFacture, setNumeroFacture] = useState("");
  const [dateFacture, setDateFacture] = useState(aujourdhui);
  const [dateEcheance, setDateEcheance] = useState("");
  const [taxesMain, setTaxesMain] = useState(null); // { tps, tvq }, une fois corrigées à la main
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  const qte = (l) => parseInt(saisie[l.id].qte) || 0;
  const montant = (l) => arrondi(qte(l) * (Number(saisie[l.id].cout) || 0));
  const sousTotal = lignes.reduce((s, l) => s + montant(l), 0);
  const tps = taxesMain ? Number(taxesMain.tps) || 0 : arrondi(sousTotal * tpsTaux / 100);
  const tvq = taxesMain ? Number(taxesMain.tvq) || 0 : arrondi(sousTotal * tvqTaux / 100);
  const maj = (id, champ, valeur) => setSaisie((s) => ({ ...s, [id]: { ...s[id], [champ]: valeur } }));
  const incomplete = lignes.some((l) => qte(l) < resteARecevoir(l));

  async function recevoir() {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/commandes-fournisseurs/${commande.id}/reception`, "POST", {
      lignes: lignes.map((l) => ({ ligneId: l.id, qte: saisie[l.id].qte, coutUnitaire: saisie[l.id].cout })), numeroFacture, dateFacture, dateEcheance, tpsPayee: tps, tvqPayee: tvq,
    });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    onRecue(res.data);
  }

  return (
    <div className="nbon-grille">
      <div>
        <section className="bon-carte cmd-lignes">
          <Tete icone="boite" titre="Ce qui est arrivé"><button type="button" className="bon-bouton" onClick={() => setSaisie(Object.fromEntries(lignes.map((l) => [l.id, { ...saisie[l.id], qte: "0" }])))}>Tout à zéro</button></Tete>
          <p className="aide">Corrige les quantités et les prix d&apos;après la facture, avant taxes. Le reste demeure en commande.</p>
          {lignes.map((l) => (
            <div key={l.id} className="ligne reception">
              <span className="im"><ImagePiece piece={l.piece} nomCategorie={l.piece.nomCategorie} taille={42} /></span>
              <span className="quoi"><b>{l.piece.nom}</b><small>{[l.numeroFournisseur || l.piece.numero, `${l.qteCommandee} commandée${l.qteCommandee > 1 ? "s" : ""}`, l.qteRecue > 0 && `déjà ${l.qteRecue} reçue${l.qteRecue > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}</small></span>
              <label className="qte"><span>Reçues</span><input className="champ" type="number" min={0} value={saisie[l.id].qte} onChange={(e) => maj(l.id, "qte", e.target.value)} aria-label={`Quantité reçue de ${l.piece.nom}`} /></label>
              <label className="prix"><span>Prix</span><input className="champ" type="number" min={0} step="0.01" value={saisie[l.id].cout} onChange={(e) => maj(l.id, "cout", e.target.value)} aria-label={`Prix facturé de ${l.piece.nom}`} /></label>
              <b className="total">{argent(montant(l))}</b>
            </div>
          ))}
        </section>
      </div>
      <aside className="facture-apercu bon-apercu nbon-apercu cmd-facture" aria-label="Sa facture">
        <header><div><h2>Sa facture</h2><span>{commande.fournisseur.nom}</span></div></header>
        <div className="corps">
          <div className="saisie">
            <label>Numéro de la facture<input className="champ" value={numeroFacture} onChange={(e) => setNumeroFacture(e.target.value)} placeholder="facultatif" /></label>
            <label>Date<input className="champ" type="date" max="9999-12-31" value={dateFacture} onChange={(e) => setDateFacture(e.target.value)} /></label>
            <label>À payer avant<input className="champ" type="date" max="9999-12-31" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)} /></label>
          </div>
          <div className="totaux">
            <div><span>Sous-total</span><b>{argent(sousTotal)}</b></div>
            {[["tps", `TPS (${String(tpsTaux).replace(".", ",")} %)`, tps], ["tvq", `TVQ (${String(tvqTaux).replace(".", ",")} %)`, tvq]].map(([cle, nom, valeur]) => (
              <div key={cle}><label htmlFor={`rec-${cle}`}>{nom}</label><input id={`rec-${cle}`} className="champ" type="number" min={0} step="0.01" value={taxesMain ? taxesMain[cle] : valeur.toFixed(2)} onChange={(e) => setTaxesMain({ tps: taxesMain?.tps ?? tps.toFixed(2), tvq: taxesMain?.tvq ?? tvq.toFixed(2), [cle]: e.target.value })} /></div>
            ))}
            {taxesMain && <button type="button" className="bon-lien" onClick={() => setTaxesMain(null)}>Recalculer les taxes</button>}
            <div className="solde"><span>À payer</span><b>{argent(sousTotal + tps + tvq)}</b></div>
          </div>
        </div>
        <div className="pied">
          {erreur && <p className="refus" role="alert">{erreur}</p>}
          <button type="button" className="principal" onClick={recevoir} disabled={enCours || !lignes.some((l) => qte(l) > 0)}><Icone nom="crochet" taille={18} />{enCours ? "Un instant…" : "Recevoir et créer la dépense"}</button>
          <p className="aide">{incomplete ? "Une partie seulement : le reste demeure en commande." : "Tout est là : la commande sera reçue au complet."}</p>
          <button type="button" className="revenir" onClick={onAnnuler} disabled={enCours}>Revenir à la commande</button>
        </div>
      </aside>
    </div>
  );
}
