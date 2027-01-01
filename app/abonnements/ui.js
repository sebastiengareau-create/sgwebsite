"use client";

// Les pièces des écrans des abonnements : celles de toute l'appli
// (components/PiecesPage.js), l'éditeur des lignes d'un forfait et les
// coordonnées d'un client. L'en-tête et le menu : PageAbo.js. Styles : .abo-*,
// globals.css.

import { useState } from "react";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { arrondi, argent, lireMontant, montantLigne } from "@/lib/abonnementsCalculs";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../components/ChampsAdresse";
import ChampArgent from "../components/ChampArgent";
import { envoyer } from "../components/PanneauApercu";
import { Champ, Icone } from "../components/PiecesPage";
import SelectProvince from "../components/SelectProvince";

export * from "../components/PiecesPage";

// ---------- Les lignes d'un forfait ou d'une facture ----------

export const LIGNE_VIDE = { description: "", quantite: "1", prixUnitaire: "" };
const quantiteDe = (l) => (l.quantite === "" ? 1 : lireMontant(l.quantite) || 0);
// Lignes de l'éditeur → nombres, pour un aperçu
export const lireLignes = (lignes) => lignes.map((l) => ({ description: l.description, quantite: quantiteDe(l), prixUnitaire: lireMontant(l.prixUnitaire) || 0 }));
export const totalLignes = (lignes) => arrondi(lireLignes(lignes).reduce((s, l) => s + montantLigne(l), 0));
// Lignes enregistrées → lignes de l'éditeur
export const lignesEditeur = (lignes) => (lignes?.length ? lignes.map((l) => ({ description: l.description, quantite: String(l.quantite).replace(".", ","), prixUnitaire: Number(l.prixUnitaire).toFixed(2) })) : [LIGNE_VIDE]);

// lignes : [{ description, quantite, prixUnitaire }], textes tels que saisis
export function EditeurLignes({ lignes, onChange, suffixe = "" }) {
  const maj = (i, champ, v) => onChange(lignes.map((l, j) => (j === i ? { ...l, [champ]: v } : l)));
  return (
    <div className="abo-lignes">
      {lignes.map((l, i) => (
        <div key={i}>
          <input className="champ" value={l.description} onChange={(e) => maj(i, "description", e.target.value)} placeholder={i === 0 ? "Forfait de base" : "Option, utilisateur supplémentaire…"} aria-label={`Ligne ${i + 1} : description`} />
          <input className="champ qte" value={l.quantite} onChange={(e) => maj(i, "quantite", e.target.value)} inputMode="decimal" aria-label={`Ligne ${i + 1} : quantité`} title="Quantité" />
          <ChampArgent className="champ" value={l.prixUnitaire} onChange={(e) => maj(i, "prixUnitaire", e.target.value)} placeholder="0,00 $" aria-label={`Ligne ${i + 1} : prix`} />
          <button type="button" onClick={() => onChange(lignes.filter((_, j) => j !== i))} disabled={lignes.length === 1} aria-label={`Retirer la ligne ${i + 1}`} title="Retirer la ligne"><Icone nom="poubelle" taille={16} /></button>
        </div>
      ))}
      <footer><button type="button" className="bon-bouton" onClick={() => onChange([...lignes, LIGNE_VIDE])}><Icone nom="plus" taille={15} />Une autre ligne</button><span>Total <b>{argent(totalLignes(lignes))}</b>{suffixe && ` ${suffixe}`}</span></footer>
    </div>
  );
}

// ---------- Les coordonnées d'un client ----------

const CHAMPS_CLIENT = ["nom", "telephone", "courriel", "adresse", "ville", "province", "codePostal"];
export const clientVide = (c = {}) => ({ ...Object.fromEntries(CHAMPS_CLIENT.map((k) => [k, c[k] || ""])), province: c.province || PROVINCE_DEFAUT });

// Pour ModifierCoordonnees : { valeurs, changer, envoyer, erreur, enCours }
export function useCoordonnees(adresse, methode, client, onFait) {
  const [valeurs, setValeurs] = useState(() => clientVide(client));
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  async function envoyerFiche(e) {
    e?.preventDefault();
    setErreur("");
    setEnCours(true);
    try {
      onFait(await envoyer(adresse, methode, valeurs));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }
  return { valeurs, changer: (v) => setValeurs((avant) => ({ ...avant, ...v })), envoyer: envoyerFiche, erreur, enCours };
}

// Les mêmes champs dans un plus grand formulaire (nouvel abonnement)
export function ChampsClient({ v, changer }) {
  const mettre = (cle) => (valeur) => changer({ [cle]: valeur }), champ = (cle) => ({ className: "champ", value: v[cle], onChange: (e) => changer({ [cle]: e.target.value }) });
  const remplir = remplisseurAdresse({ ville: v.ville, setAdresse: mettre("adresse"), setVille: mettre("ville"), setProvince: mettre("province"), setCodePostal: mettre("codePostal") });
  return (
    <div className="abo-champs">
      <Champ label="Nom de l'entreprise ou du client *" large><input autoComplete="off" {...champ("nom")} /></Champ>
      <Champ label="Courriel"><input type="email" {...champ("courriel")} /></Champ>
      <Champ label="Téléphone"><input type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} /></Champ>
      <Champ label="Adresse" groupe large><ChampAdresse className="champ" valeur={v.adresse} onChange={mettre("adresse")} onChoisir={remplir.onChoisir} /></Champ>
      <Champ label="Ville" groupe><ChampVille className="champ" valeur={v.ville} onChange={mettre("ville")} codePostal={v.codePostal} /></Champ>
      <Champ label="Province" groupe><SelectProvince className="champ" valeur={v.province} onChange={mettre("province")} /></Champ>
      <Champ label="Code postal" groupe><ChampCodePostal className="champ" valeur={v.codePostal} onChange={mettre("codePostal")} onSecteur={remplir.onSecteur} /></Champ>
    </div>
  );
}
