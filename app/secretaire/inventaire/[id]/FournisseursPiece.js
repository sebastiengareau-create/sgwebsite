"use client";

// Ses numéros et ses prix chez chaque fournisseur, le moins cher d'abord :
// commander, corriger, retirer ou en ajouter un. La recherche et le scan
// trouvent la pièce par n'importe lequel de ces numéros ; le prix suit chaque
// réception.

import { useState } from "react";
import Link from "next/link";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { texteCommandee } from "@/lib/inventaireVisuel";
import { Icone } from "../../../components/StyleSection";
import { envoyer } from "../ApercuPiece";
import { Tete } from "../../../components/CarteDossier";

export default function FournisseursPiece({ piece, fournisseurs, lienFournisseurs, maintenant, onChange }) {
  const [ouvert, setOuvert] = useState(null); // { id, quoi : « commander » ou « corriger » } ou { quoi : « ajouter » }
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const recues = {};
  for (const l of piece.lignesDepense) recues[l.depense.fournisseur.id] = (recues[l.depense.fournisseur.id] || 0) + l.qteRecue;
  const liens = [...piece.fournisseurs].sort((a, b) => (a.coutant ?? Infinity) - (b.coutant ?? Infinity));
  const moinsCher = liens.length > 1 && liens[0].coutant != null ? liens[0].id : null;
  const libres = fournisseurs.filter((f) => !liens.some((l) => l.fournisseurId === f.id));
  const ouvrir = (x) => { setErreur(""); setOuvert(x); };

  async function agir(geste, texte) {
    setErreur("");
    setEnCours(true);
    try {
      const data = await geste();
      setOuvert(null);
      onChange(typeof texte === "function" ? texte(data) : { texte });
    } catch (e) {
      setErreur(e.message);
    }
    setEnCours(false);
  }
  const lire = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)); };
  const commander = (l) => (e) => {
    const qte = Math.max(1, parseInt(lire(e).qte, 10) || 1);
    agir(() => envoyer("/api/commandes-fournisseurs", "POST", { fournisseurId: l.fournisseurId, lignes: [{ pieceId: piece.id, qte }], ajouterAuBrouillon: true }),
      (c) => ({ texte: texteCommandee(1, c), lien: { href: `/secretaire/inventaire/commandes/${c.id}`, texte: "La vérifier et l'envoyer" } }));
  };
  const corriger = (l) => (e) => { const v = lire(e); agir(() => envoyer(`/api/pieces-fournisseurs/${l.id}`, "PATCH", v), "Fournisseur corrigé."); };
  const ajouter = (e) => { const v = lire(e); agir(() => envoyer("/api/pieces-fournisseurs", "POST", { pieceId: piece.id, ...v }), "Fournisseur ajouté."); };
  const retirer = (l) => window.confirm(`Retirer ${l.fournisseur.nom} des fournisseurs de cette pièce ?`) && agir(() => envoyer(`/api/pieces-fournisseurs/${l.id}`, "DELETE"), "Fournisseur retiré.");
  const champs = (l) => (
    <>
      <input name="numeroFournisseur" defaultValue={l?.numeroFournisseur || ""} placeholder="Son numéro" aria-label="Son numéro chez ce fournisseur" className="champ" />
      <input name="coutant" type="number" min={0} step="0.01" defaultValue={l?.coutant ?? ""} placeholder="Prix ($)" aria-label="Son prix chez ce fournisseur" className="champ" />
    </>
  );
  const boutons = (texte) => <div className="bon-boutons"><button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : texte}</button><button type="button" className="bon-bouton" onClick={() => ouvrir(null)}>Annuler</button></div>;

  return (
    <section className="bon-carte">
      <Tete icone="immeuble" titre="Fournisseurs">
        {libres.length > 0 && ouvert?.quoi !== "ajouter" && <button type="button" className="bon-bouton" onClick={() => ouvrir({ quoi: "ajouter" })}><Icone nom="plus" taille={15} />Ajouter</button>}
      </Tete>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      {ouvert?.quoi === "ajouter" && (
        <form className="retenue" onSubmit={ajouter}>
          <select name="fournisseurId" required className="champ" aria-label="Fournisseur" defaultValue=""><option value="">Choisir le fournisseur…</option>{libres.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}</select>
          {champs()}
          {boutons("Ajouter")}
        </form>
      )}
      {liens.length > 0 ? (
        <ul className="chez">
          {liens.map((l) => (
            <li key={l.id}>
              <span>
                {lienFournisseurs ? <Link href={`/gerant/fournisseurs/${l.fournisseurId}`}>{l.fournisseur.nom}</Link> : l.fournisseur.nom}
                {piece.fournisseurId === l.fournisseurId && <em>Habituel</em>}{moinsCher === l.id && <em className="vert">Le moins cher</em>}
                <small>{l.numeroFournisseur ? `Numéro ${l.numeroFournisseur}` : "Numéro à inscrire"}, {l.dernierAchat ? `acheté le ${dateFacture(l.dernierAchat, maintenant)}` : "jamais acheté ici"}{recues[l.fournisseurId] ? ` (${formaterQte(recues[l.fournisseurId])} en tout)` : ""}</small>
              </span>
              <b>{l.coutant != null ? argent(l.coutant) : "—"}</b>
              {ouvert?.id === l.id ? (
                ouvert.quoi === "commander" ? (
                  <form className="retenue combien" onSubmit={commander(l)}><label htmlFor="qte-chez">Combien ?</label><input id="qte-chez" name="qte" type="number" min={1} step={1} defaultValue={1} className="champ" autoFocus />{boutons("Ajouter à la commande")}</form>
                ) : <form className="retenue" onSubmit={corriger(l)}>{champs(l)}{boutons("Enregistrer")}</form>
              ) : (
                <div className="bon-boutons">
                  {piece.actif && <button type="button" className="bon-bouton" onClick={() => ouvrir({ id: l.id, quoi: "commander" })}><Icone nom="panier" taille={15} />Commander</button>}
                  <button type="button" className="bon-bouton" onClick={() => ouvrir({ id: l.id, quoi: "corriger" })} aria-label={`Corriger ${l.fournisseur.nom}`} title="Corriger son numéro et son prix"><Icone nom="crayon" taille={15} /></button>
                  <button type="button" className="bon-bouton danger" onClick={() => retirer(l)} disabled={enCours} aria-label={`Retirer ${l.fournisseur.nom}`} title="Retirer ce fournisseur"><Icone nom="poubelle" taille={15} /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : ouvert?.quoi !== "ajouter" && <p className="rien">Aucun fournisseur encore. Ajoute son numéro et son prix chez chacun : tu verras le moins cher.</p>}
    </section>
  );
}
