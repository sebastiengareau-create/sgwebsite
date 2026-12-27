"use client";

import { useState } from "react";
import { COMPTE_MAIN_OEUVRE_FIXE, estLigneMainOeuvreFixe, montantLigneFixe, coutLigneMainOeuvre } from "@/lib/piecesSoumission";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { Icone } from "../components/StyleSection";
import { appeler, nombreSaisi } from "./outilsBon";

// Carte « Services et main-d'œuvre » d'une facture comptoir
// (lib/comptoir.js) : lignes à prix fixe — description, poste, quantité ×
// prix unitaire. Main-d'œuvre (compte 4000) : heures × taux horaire, le taux
// du bon proposé ; autres postes du plan comptable (remorquage, alignement,
// autres revenus…) : quantité × prix. Avant la facture, une ligne se modifie
// ou se retire, et « + Service ou main-d'œuvre » en ajoute une.
// coutHoraire (gérants seulement) : coûtant horaire des Paramètres — la
// main-d'œuvre montre son coût et sa marge (coutMainOeuvreFixe de la ligne,
// figé à la saisie par l'API). Styles : .bon-pieces, globals.css.
export default function LignesService({ bonId, lignes, postesRevenu, tauxHoraire, coutHoraire = null, modifiable, peutRetirer = true, onRafraichir }) {
  const [formulaire, setFormulaire] = useState(null); // null | { id?: ligne modifiée, ...champs }
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  if (lignes.length === 0 && !modifiable) return null;

  const postes = [
    { numero: COMPTE_MAIN_OEUVRE_FIXE, nom: "Main-d'œuvre", actif: true },
    ...postesRevenu,
  ];
  const nomPoste = (pr) => pr.factureDescription || postes.find((p) => p.numero === pr.categorieRevenu)?.nom || pr.categorieRevenu;
  const tauxDefaut = String(Math.round((tauxHoraire || 0) * 100) / 100);

  function ouvrir(pr) {
    setErreur("");
    setFormulaire(pr
      ? { id: pr.id, description: pr.description, poste: pr.categorieRevenu, qte: String(pr.factureQte ?? 1), prix: String(pr.facturePrixUnitaire ?? "") }
      : { description: "", poste: COMPTE_MAIN_OEUVRE_FIXE, qte: "1", prix: tauxDefaut });
  }

  // Passer à la main-d'œuvre propose le taux horaire du bon ; la quitter
  // efface ce taux s'il n'a pas été changé
  function changerPoste(poste) {
    setFormulaire((f) => {
      const versMainOeuvre = poste === COMPTE_MAIN_OEUVRE_FIXE;
      const depuisMainOeuvre = f.poste === COMPTE_MAIN_OEUVRE_FIXE;
      let prix = f.prix;
      if (versMainOeuvre && !depuisMainOeuvre && prix.trim() === "") prix = tauxDefaut;
      if (!versMainOeuvre && depuisMainOeuvre && prix === tauxDefaut) prix = "";
      return { ...f, poste, prix };
    });
  }

  async function agir(url, methode, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(url, methode, corps);
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    setFormulaire(null);
    onRafraichir();
  }
  function enregistrer(e) {
    e.preventDefault();
    const { id, description, poste, qte, prix } = formulaire;
    agir(`/api/bons/${bonId}/lignes-service${id ? `/${id}` : ""}`, id ? "PATCH" : "POST", { description, poste, qte, prix });
  }
  function retirer(pr) {
    const avecPieces = (pr.pieces || []).length > 0;
    if (confirm(`Retirer « ${pr.description} » de la facture ?${avecPieces ? " Les pièces qui y sont rattachées retourneront en stock." : ""}`)) agir(`/api/bons/${bonId}/problemes/${pr.id}`, "DELETE");
  }

  const apercu = formulaire ? nombreSaisi(formulaire.qte) * nombreSaisi(formulaire.prix) : NaN;
  const mainOeuvre = formulaire?.poste === COMPTE_MAIN_OEUVRE_FIXE;
  const total = lignes.reduce((s, pr) => s + montantLigneFixe(pr), 0);
  // Main-d'œuvre : ce qu'elle coûte et ce qu'elle laisse, pour un gérant
  function marge(pr) {
    if (coutHoraire == null || !estLigneMainOeuvreFixe(pr)) return null;
    const cout = pr.coutMainOeuvreFixe ?? coutLigneMainOeuvre(pr, coutHoraire);
    return `coûtant ${argent(cout)}, marge ${argent(montantLigneFixe(pr) - cout)}`;
  }

  return (
    <section className="bon-carte" aria-label="Services et main-d'œuvre">
      <div className="bon-tete"><h2>Services et main-d&apos;œuvre<small>{lignes.length}</small></h2>{total > 0.005 && <b>{argent(total)}</b>}</div>
      <div className="bon-pieces">
        {lignes.length > 0 && <div className="entete"><span>Description</span><span>Qté</span><span>Montant</span><span /></div>}
        {lignes.map((pr) => {
          const qte = pr.factureQte ?? 1;
          const ouverte = formulaire?.id === pr.id;
          return (
            <div key={pr.id} className="ligne">
              <span>{pr.description}<small>{[nomPoste(pr), qte !== 1 && `à ${argent(pr.facturePrixUnitaire || 0)}`, marge(pr)].filter(Boolean).join(" · ")}</small></span>
              <span>{formaterQte(qte, { decimalesMax: 2 })}{estLigneMainOeuvreFixe(pr) && " h"}</span>
              <span>{argent(montantLigneFixe(pr))}</span>
              {modifiable ? <button type="button" className="bon-outil" onClick={() => (ouverte ? setFormulaire(null) : ouvrir(pr))} disabled={enCours} aria-expanded={ouverte} aria-label={`Modifier ${pr.description}`} title="Modifier ou retirer"><Icone nom="crayon" taille={15} /></button> : <span />}
            </div>
          );
        })}

        {modifiable && (
          <div className="pied">
            {!formulaire ? <button type="button" className="bon-plus" onClick={() => ouvrir(null)}>+ Service ou main-d&apos;œuvre</button> : (
              <form onSubmit={enregistrer} className="bon-formulaire">
                <label>Description<input className="champ" value={formulaire.description} onChange={(e) => setFormulaire({ ...formulaire, description: e.target.value })} placeholder={mainOeuvre ? "Ex. Installation d'une attache-remorque" : "Ex. Remorquage aller-retour"} autoFocus required /></label>
                <label>Poste<select className="champ" value={formulaire.poste} onChange={(e) => changerPoste(e.target.value)}>
                  {postes.map((p) => <option key={p.numero} value={p.numero} disabled={!p.actif && p.numero !== formulaire.poste}>{p.numero} — {p.nom}{!p.actif ? " (désactivé)" : ""}</option>)}
                </select></label>
                <div className="deux">
                  <label>{mainOeuvre ? "Heures" : "Quantité"}<input className="champ" inputMode="decimal" value={formulaire.qte} onChange={(e) => setFormulaire({ ...formulaire, qte: e.target.value })} required /></label>
                  <label>{mainOeuvre ? "Taux horaire ($/h)" : "Prix unitaire ($)"}<input className="champ" inputMode="decimal" value={formulaire.prix} onChange={(e) => setFormulaire({ ...formulaire, prix: e.target.value })} required placeholder="0,00" /></label>
                </div>
                {Number.isFinite(apercu) && (
                  <small>
                    Total facturé : <b>{argent(apercu)}</b>, avant taxes
                    {mainOeuvre && coutHoraire != null && <> · coûtant {argent(nombreSaisi(formulaire.qte) * coutHoraire)} ({argent(coutHoraire)}/h, Paramètres), marge {argent(apercu - nombreSaisi(formulaire.qte) * coutHoraire)}</>}
                  </small>
                )}
                <div className="bon-boutons">
                  <button type="submit" className="bon-bouton plein" disabled={enCours}>{formulaire.id ? "Enregistrer" : "Ajouter à la facture"}</button>
                  {formulaire.id && peutRetirer && <button type="button" className="bon-bouton danger" disabled={enCours} onClick={() => retirer(lignes.find((pr) => pr.id === formulaire.id))}><Icone nom="poubelle" taille={15} />Retirer</button>}
                  <button type="button" className="bon-bouton" disabled={enCours} onClick={() => { setFormulaire(null); setErreur(""); }}>Annuler</button>
                </div>
              </form>
            )}
          </div>
        )}
        {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
      </div>
    </section>
  );
}
