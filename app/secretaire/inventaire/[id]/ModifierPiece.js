"use client";

// Modifier la fiche d'une pièce : un seul panneau, trois colonnes
// (.emp-nouveau, globals.css). Seul ce qui a changé est envoyé : une vente
// faite entretemps ne se fait pas écraser par l'ancien stock. Fermé sans
// enregistrer, rien ne reste.

import { useEffect, useRef, useState } from "react";
import { extraireIdEtiquette } from "@/lib/codesBarres";
import { argent } from "@/lib/format";
import { margePiece } from "@/lib/inventaireVisuel";
import ScannerCodeBarres from "../../../components/ScannerCodeBarres";
import { Icone } from "../../../components/StyleSection";
import { envoyer } from "../ApercuPiece";

const Champ = ({ id, nom, large, children }) => <div className={large ? "large" : undefined}><label className="etiquette" htmlFor={`pce-${id}`}>{nom}</label>{children}</div>;
const Colonne = ({ icone, titre, cle, children }) => <fieldset data-partie={cle}><legend><Icone nom={icone} taille={16} />{titre}</legend><div>{children}</div></fieldset>;

// partie : la colonne à montrer d'abord (description, stock, prix) ; enCours,
// setEnCours : le bouton du bandeau enregistre aussi
export default function ModifierPiece({ id, piece: p, partie, categories, fournisseurs, enCours, setEnCours, onAnnuler, onEnregistre }) {
  const [depart] = useState(() => ({
    nom: p.nom, numero: p.numero, autresNumeros: p.autresNumeros.join(", "), codeBarre: p.codeBarre || "", categorie: p.categorie, qte: String(p.qte), qteMin: String(p.qteMin), qteMax: String(p.qteMax ?? ""),
    emplacement: p.emplacement || "", fraction: !!p.fraction, coutant: String(p.coutant || 0), prix: String(p.prix), fournisseurId: p.fournisseurId || "",
  }));
  const [f, setF] = useState(depart);
  const [scanner, setScanner] = useState(false);
  const [erreur, setErreur] = useState("");
  const cadre = useRef(null);
  const mettre = (cle, valeur) => setF((x) => ({ ...x, [cle]: valeur }));
  const champ = (cle) => ({ id: `pce-${cle}`, className: "champ", value: f[cle], onChange: (e) => mettre(cle, e.target.value) });
  useEffect(() => { cadre.current.querySelector(`[data-partie="${partie}"] .champ`)?.focus({ preventScroll: window.innerWidth >= 1100 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    const change = Object.fromEntries(Object.entries(f).map(([cle, v]) => [cle, typeof v === "string" ? v.trim() : v]).filter(([cle, v]) => v !== depart[cle]));
    if (!Object.keys(change).length) return onAnnuler();
    for (const cle of ["qte", "qteMin", "coutant", "prix"]) if (change[cle] === "") return setErreur("Il manque une quantité ou un prix (inscris 0 au besoin).");
    setEnCours(true);
    try {
      onEnregistre(await envoyer(`/api/inventaire/${p.id}`, "PATCH", change));
    } catch (err) {
      setErreur(err.message);
    }
    setEnCours(false);
  }
  function scanne(texte) {
    setScanner(false);
    if (extraireIdEtiquette(texte)) return setErreur("C'est une étiquette de l'appli : scanne plutôt le code-barres imprimé sur la boîte.");
    setErreur("");
    mettre("codeBarre", texte.trim());
  }
  const marge = margePiece(Number(f.prix), Number(f.coutant));
  // Une catégorie ou un fournisseur désactivé depuis reste au choix
  const rayons = categories.filter((c) => c.actif || c.code === p.categorie);
  const chez = p.fournisseur && !fournisseurs.some((x) => x.id === p.fournisseurId) ? [p.fournisseur, ...fournisseurs] : fournisseurs;
  return (
    <form id={id} ref={cadre} onSubmit={enregistrer} className="bon-carte emp-nouveau">
      <header className="bon-tete"><i><Icone nom="crayon" taille={17} /></i><h2>Modifier la fiche</h2><span>* obligatoire</span></header>
      <div className="colonnes trois">
        <Colonne icone="etiquette" titre="Description" cle="description">
          <Champ id="nom" nom="Description *" large><input required {...champ("nom")} /></Champ>
          <Champ id="numero" nom="Numéro *"><input required {...champ("numero")} /></Champ>
          <Champ id="categorie" nom="Catégorie"><select {...champ("categorie")}>{rayons.map((c) => <option key={c.code} value={c.code}>{c.nom}</option>)}</select></Champ>
          <Champ id="autresNumeros" nom="Autres numéros" large><input {...champ("autresNumeros")} placeholder="Séparés par des virgules" /></Champ>
          <Champ id="codeBarre" nom="Code-barres du fabricant" large>
            <div className="scanner"><input {...champ("codeBarre")} placeholder="Celui de la boîte" /><button type="button" className="bon-bouton" onClick={() => setScanner(true)} aria-label="Scanner le code de la boîte" title="Scanner le code de la boîte"><Icone nom="camera" taille={17} /></button></div>
          </Champ>
        </Colonne>
        <Colonne icone="boite" titre="Stock" cle="stock">
          <Champ id="qte" nom="En stock"><input type="number" min={0} step={f.fraction ? 0.1 : 1} inputMode={f.fraction ? "decimal" : "numeric"} {...champ("qte")} /></Champ>
          <Champ id="emplacement" nom="Emplacement"><input {...champ("emplacement")} placeholder="ex. A-03-02" /></Champ>
          <Champ id="qteMin" nom="Minimum"><input type="number" min={0} step={1} {...champ("qteMin")} /></Champ>
          <Champ id="qteMax" nom="Maximum"><input type="number" min={0} step={1} {...champ("qteMax")} placeholder="Aucun" /></Champ>
          <label className="large case"><input type="checkbox" checked={f.fraction} onChange={(e) => mettre("fraction", e.target.checked)} /><span>Se vend en fraction<small>Au dixième : ½ tube de graisse, 4,5 L d&apos;huile. Les commandes restent en unités entières.</small></span></label>
        </Colonne>
        <Colonne icone="banque" titre="Prix et fournisseur" cle="prix">
          <Champ id="coutant" nom="Coûtant moyen ($)"><input type="number" min={0} step="any" {...champ("coutant")} /></Champ>
          <Champ id="prix" nom="Prix de vente ($) *"><input required type="number" min={0} step="any" {...champ("prix")} /></Champ>
          <p className={`large${marge !== null && marge < 0 ? " perte" : ""}`}>{marge === null ? "Le coûtant suit chaque réception." : marge < 0 ? `Vendue sous son coûtant de ${argent(Number(f.coutant))}.` : `${argent(Number(f.prix) - Number(f.coutant))} de profit par pièce, ${marge} % du prix de vente.`}</p>
          <Champ id="fournisseurId" nom="Fournisseur habituel" large><select {...champ("fournisseurId")}><option value="">Aucun</option>{chez.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></Champ>
        </Colonne>
      </div>
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={17} />{erreur}</p>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button>
      </footer>
      {scanner && <ScannerCodeBarres titre="Code-barres de la boîte" onFermer={() => setScanner(false)} onDetecte={scanne} />}
    </form>
  );
}
