"use client";

import { useEffect, useState } from "react";
import { CLIENT } from "@/lib/client";
import { ligneDePieceSoumission } from "@/lib/piecesSoumission";
import { argent } from "@/lib/format";
import { formaterQte } from "@/lib/quantites";
import { Icone } from "../components/StyleSection";
import { appeler, nombreSaisi } from "./outilsBon";

// Carte « Hors inventaire » du bon, à côté de ses pièces : lignes de pièces à
// ligne fixe (compte 4010, lib/piecesSoumission.js) — pièces d'une soumission
// facturée, et pièces hors inventaire achetées pour ce bon seulement
// (description, quantité, coûtant, vendant ; ni fiche ni mouvement de stock).
// Avant la facture, une pièce hors inventaire se modifie ou se retire, et
// « + Pièce hors inventaire » en ajoute une. Le coûtant (figé sur la ligne) va
// au coût des pièces vendues à la facture. Styles : .bon-pieces, globals.css.
export default function PiecesHorsInventaire({ bonId, lignes, modifiable, onRafraichir }) {
  const [formulaire, setFormulaire] = useState(null); // null | { id?: ligne modifiée, ...champs }
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  if (lignes.length === 0 && !modifiable) return null;

  function ouvrir(pr) {
    setErreur("");
    setFormulaire(pr
      ? { id: pr.id, description: pr.description, qte: String(pr.factureQte ?? 1), coutant: pr.factureCoutant != null ? String(pr.factureCoutant) : "", prix: String(pr.facturePrixUnitaire ?? ""), prixManuel: true }
      : { description: "", qte: "1", coutant: "", prix: "", prixManuel: false });
  }

  // Profil margePrixVente : le vendant est proposé à partir du coûtant, comme
  // à la création d'une pièce d'inventaire, tant qu'il n'est pas saisi à la main
  function changerCoutant(valeur) {
    setFormulaire((f) => {
      const suivant = { ...f, coutant: valeur };
      const marge = CLIENT.margePrixVente;
      if (marge != null && !f.prixManuel) {
        const c = parseFloat(valeur.replace(",", "."));
        suivant.prix = Number.isFinite(c) && c >= 0 ? (c / (1 - marge / 100)).toFixed(2) : "";
      }
      return suivant;
    });
  }

  async function agir(ligneId, methode, corps) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bonId}/pieces-hors-inventaire${ligneId ? `/${ligneId}` : ""}`, methode, corps);
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    setFormulaire(null);
    onRafraichir();
  }
  function enregistrer(e) {
    e.preventDefault();
    const { id, description, qte, coutant, prix } = formulaire;
    agir(id, id ? "PATCH" : "POST", { description, qte, coutant, prix });
  }
  function retirer(pr) {
    if (confirm(`Retirer « ${pr.description} » du bon ?`)) agir(pr.id, "DELETE");
  }

  const montant = formulaire ? nombreSaisi(formulaire.qte) * nombreSaisi(formulaire.prix) : NaN;
  const total = lignes.reduce((s, pr) => s + ligneDePieceSoumission(pr).total, 0);
  // Une ligne qui porte une pièce d'inventaire vient d'une soumission : elle ne
  // se modifie pas ici
  const deSoumission = (pr) => (pr.pieces || []).length > 0;
  const titre = lignes.some(deSoumission) ? "Pièces de la soumission" : "Hors inventaire";

  return (
    <section className="bon-carte" aria-label={titre}>
      <div className="bon-tete"><h2>{titre}<small>{lignes.length}</small></h2>{Math.abs(total) > 0.005 && <b>{argent(total)}</b>}</div>
      <div className="bon-pieces">
        {lignes.length > 0 && <div className="entete"><span>Description</span><span>Qté</span><span>Montant</span><span /></div>}
        {lignes.map((pr) => {
          const l = ligneDePieceSoumission(pr);
          const retour = !!pr.retourDeProblemeId;
          const details = [!retour && l.numero, l.qte !== 1 && `à ${argent(l.prix)}`, modifiable && !deSoumission(pr) && !retour && l.coutant != null && `coûtant ${argent(l.coutant)}`].filter(Boolean);
          const ouverte = formulaire?.id === pr.id;
          return (
            <div key={pr.id} className="ligne">
              <span>
                {retour && <em className="retour" title="Pièce rapportée par le client">Retour</em>}{retour ? pr.description : l.nom}
                {details.length > 0 && <small>{details.join(" · ")}</small>}
                {retour && <small>Facture {pr.retourFacture} · {pr.defectueuse ? "défectueuse, pas mise en inventaire" : `mise en inventaire${pr.retourPiece ? ` : ${pr.retourPiece.numero} — ${pr.retourPiece.nom}` : ""}`}</small>}
              </span>
              <span>{formaterQte(l.qte)}</span>
              <span>{argent(l.total)}</span>
              {!modifiable || deSoumission(pr) ? <span /> : retour
                ? <button type="button" className="bon-outil" onClick={() => retirer(pr)} disabled={enCours} aria-label={`Retirer le retour de ${pr.description}`} title="Retirer"><Icone nom="poubelle" taille={15} /></button>
                : <button type="button" className="bon-outil" onClick={() => (ouverte ? setFormulaire(null) : ouvrir(pr))} disabled={enCours} aria-expanded={ouverte} aria-label={`Modifier ${pr.description}`} title="Modifier ou retirer"><Icone nom="crayon" taille={15} /></button>}
            </div>
          );
        })}

        {modifiable && (
          <div className="pied">
            {!formulaire ? <button type="button" className="bon-plus" onClick={() => ouvrir(null)}>+ Pièce hors inventaire</button> : (
              <form onSubmit={enregistrer} className="bon-formulaire">
                <small>Pièce achetée pour ce bon seulement : facturée sans fiche d&apos;inventaire ni mouvement de stock.</small>
                {!formulaire.id && (
                  <ChercherListesPrix onChoisir={(a) => setFormulaire((f) => ({
                    ...f,
                    description: `${a.description} (${a.numero})`.slice(0, 150),
                    coutant: a.coutant != null ? String(a.coutant) : f.coutant,
                    prix: a.prixVente != null ? Number(a.prixVente).toFixed(2) : f.prix,
                    prixManuel: a.prixVente != null || f.prixManuel,
                  }))} />
                )}
                <label>Description<input className="champ" value={formulaire.description} onChange={(e) => setFormulaire({ ...formulaire, description: e.target.value })} autoFocus required /></label>
                <div className="trois">
                  <label>Quantité<input className="champ" inputMode="decimal" value={formulaire.qte} onChange={(e) => setFormulaire({ ...formulaire, qte: e.target.value })} required /></label>
                  <label>Coûtant ($)<input className="champ" inputMode="decimal" value={formulaire.coutant} onChange={(e) => changerCoutant(e.target.value)} placeholder="0,00" /></label>
                  <label>Vendant ($)<input className="champ" inputMode="decimal" value={formulaire.prix} onChange={(e) => setFormulaire({ ...formulaire, prix: e.target.value, prixManuel: e.target.value !== "" })} required placeholder="0,00" /></label>
                </div>
                {Number.isFinite(montant) && <small>Total facturé : <b>{argent(montant)}</b>, avant taxes</small>}
                <div className="bon-boutons">
                  <button type="submit" className="bon-bouton plein" disabled={enCours}>{formulaire.id ? "Enregistrer" : "Ajouter au bon"}</button>
                  {formulaire.id && <button type="button" className="bon-bouton danger" disabled={enCours} onClick={() => retirer(lignes.find((pr) => pr.id === formulaire.id))}><Icone nom="poubelle" taille={15} />Retirer</button>}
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

// Recherche dans les listes de prix de tous les fournisseurs
// (lib/catalogueFournisseur.js, GET /api/catalogue) : un article choisi
// remplit la description, le coûtant et le prix de vente proposé (PDSF de la
// liste, sinon marge du profil)
function ChercherListesPrix({ onChoisir }) {
  const [q, setQ] = useState("");
  const [articles, setArticles] = useState(null);
  const texte = q.trim();

  useEffect(() => {
    if (texte.length < 2) { setArticles(null); return; }
    let annule = false;
    const minuterie = setTimeout(async () => {
      const res = await fetch(`/api/catalogue?q=${encodeURIComponent(texte)}`).catch(() => null);
      const data = await res?.json().catch(() => ({}));
      if (!annule) setArticles(res?.ok ? data.articles || [] : []);
    }, 400);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [texte]);

  return (
    <div className="bon-listes-prix">
      <input type="search" className="champ" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher dans les listes de prix des fournisseurs…" aria-label="Chercher dans les listes de prix des fournisseurs, par numéro ou description" />
      {articles && articles.length === 0 && <small>Rien dans les listes de prix : remplis la pièce à la main.</small>}
      {articles && articles.length > 0 && (
        <div>
          {articles.map((a) => (
            <button key={a.id} type="button" onClick={() => { onChoisir(a); setQ(""); setArticles(null); }}>
              <span>{a.description}<small>{a.numero} · {a.fournisseur.nom}</small></span>
              <span>{a.coutant != null && <b>coûtant {argent(a.coutant)}</b>}{a.prixVente != null && <small>vente {argent(a.prixVente)}</small>}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
