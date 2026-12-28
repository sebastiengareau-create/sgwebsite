"use client";

// Commandes de pièces, sur le modèle des Fournisseurs et de l'Inventaire : en
// tête, les camions des livraisons attendues (BandeauPhoto.js), puis les quatre
// chiffres (ChiffresCommandes.js), le tableau — à commander, à envoyer, en
// route, reçues —, la liste de toutes les commandes et, à côté, l'aperçu de ce
// qui est choisi (ApercuCommande.js), d'où tout se fait. Styles : .cmd-*,
// globals.css ; règles et textes : lib/commandesVisuel.js.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import {
  CHOIX_LISTE, COLONNES_COMMANDES as COLONNES, MAX_COLONNE, MAX_RECUES, ORDRE_COLONNES as ORDRE, colonneCommande, filtrerCommandes, groupesACommander, motsCommande, nombreChoix, phraseCommandes, resumeCommandes, totalCommande,
} from "@/lib/commandesVisuel";
import { argent } from "@/lib/format";
import { camionLivraison, nbPieces, trierLivraisons } from "@/lib/fournisseurVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { appeler } from "../../../bons/outilsBon";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { ChampRecherche } from "../../../components/BarreListe";
import { useOrdreFiches } from "../../../components/NavigationFiches";
import RecherchePieces from "../../../components/RecherchePieces";
import { BoutonPlein, Icone } from "../../../components/StyleSection";
import ApercuCommande from "./ApercuCommande";
import ChiffresCommandes from "./ChiffresCommandes";
import NouvelleCommande from "./NouvelleCommande";
import { CarteCommande, CarteGroupe, RangeesCommandes } from "./VisuelCommande";

const PAGE = "/secretaire/inventaire/commandes";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"]];
const EN_COURS = CHOIX_LISTE[0], TOUTES = CHOIX_LISTE[CHOIX_LISTE.length - 1];
const trouverChoix = (vue, etat = "") => CHOIX_LISTE.find((x) => x.vue === vue && x.etat === etat) || CHOIX_LISTE.find((x) => x.vue === vue) || EN_COURS;
const choixDe = { BROUILLON: trouverChoix("encours", "BROUILLON"), ROUTE: trouverChoix("encours", "ROUTE"), RECUE: trouverChoix("recues") };

// commandes, fournisseurs, suggestions, receptions : chargerCommandes ;
// choixInitial : { vue, etat } de l'adresse ; fournisseurInitial : une nouvelle
// commande chez lui ; voirFournisseurs, voirBons : accès à ces pages ; heure :
// celle du serveur
export default function CommandesClient({ commandes, fournisseurs, suggestions, receptions, choixInitial = null, fournisseurInitial = "", sitesPieces = null, voirFournisseurs, voirBons, heure }) {
  const router = useRouter();
  const [vue, setVue] = useState(choixInitial ? "LISTE" : "TABLEAU");
  const [choixListe, setChoixListe] = useState(choixInitial ? trouverChoix(choixInitial.vue, choixInitial.etat) : EN_COURS);
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche).trim();
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [commandes]);
  const [chez, setChez] = useState({}); // pièces à commander chez un autre : { pieceId: fournisseurId }
  const [choix, setChoix] = useState(null); // une commande ou un groupe ; sinon le plus pressant
  const [ouvert, setOuvert] = useState(false); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte, lien }
  const [formulaire, setFormulaire] = useState(!!fournisseurInitial);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [rechercheOuverte, setRechercheOuverte] = useState(false); // chez les fournisseurs
  const haut = useRef(null), grille = useRef(null);

  const parId = useMemo(() => new Map(fournisseurs.map((f) => [f.id, f])), [fournisseurs]);
  const noms = useMemo(() => Object.fromEntries(fournisseurs.map((f) => [f.id, f.nom])), [fournisseurs]);
  const actifs = useMemo(() => fournisseurs.filter((f) => f.actif), [fournisseurs]);
  const groupes = useMemo(() => groupesACommander(suggestions, chez, noms), [suggestions, chez, noms]);
  const resume = useMemo(() => resumeCommandes(commandes, { aCommander: suggestions.length, maintenant }), [commandes, suggestions, maintenant]);
  const colonnes = useMemo(() => {
    const de = (cle) => commandes.filter((c) => colonneCommande(c) === cle);
    const recents = (a, b) => new Date(b.recueLe || b.le) - new Date(a.recueLe || a.le);
    return { COMMANDER: groupes, BROUILLON: de("BROUILLON").sort(recents), ROUTE: trierLivraisons(de("ROUTE")), RECUE: de("RECUE").sort(recents) };
  }, [commandes, groupes]);

  // À montrer : le choix, sinon le plus pressant — en retard, à commander, à
  // envoyer, en route
  const enTeteRoute = colonnes.ROUTE[0], enRetard = enTeteRoute && (enTeteRoute.retard > 0 || enTeteRoute.relance);
  const premier = (enRetard && enTeteRoute) || groupes.find((g) => g.fournisseurId) || groupes[0] || colonnes.BROUILLON[0] || enTeteRoute || colonnes.RECUE[0] || commandes[0];
  const id = choix || premier?.id;
  const groupe = groupes.find((g) => g.id === id), commande = !groupe && commandes.find((c) => c.id === id);
  const affiche = groupe || commande || premier;
  const montreGroupe = !!affiche?.pieces;
  const colonneChoisie = affiche ? (montreGroupe ? "COMMANDER" : colonneCommande(affiche)) : null;
  const [colonne, setColonne] = useState(colonneChoisie || "COMMANDER"); // téléphone : une colonne à la fois
  const colonneVue = colonnes[colonne].length ? colonne : ORDRE.find((e) => colonnes[e].length) || colonne;

  // Une recherche passe par toutes les commandes
  const vueMontree = q ? "LISTE" : vue, montre = q ? TOUTES : choixListe;
  const liste = useMemo(() => {
    const base = filtrerCommandes(commandes, { vue: montre.vue, etat: montre.etat }, maintenant);
    return q ? base.filter((c) => correspondRecherche(q, ...motsCommande(c))) : base;
  }, [commandes, montre, q, maintenant]);
  useOrdreFiches("commandes", (vueMontree === "LISTE" ? liste : [...colonnes.BROUILLON, ...colonnes.ROUTE, ...colonnes.RECUE]).map((c) => c.id));

  function ouvrir(x) {
    setChoix(x.id);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`commande-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  const montrer = (ref) => requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  // La vue et le choix restent dans l'adresse
  function voir(v, x = choixListe) {
    setVue(v);
    setChoixListe(x);
    setRecherche("");
    const adresse = new URL(window.location.href);
    for (const cle of ["vue", "etat", "fournisseur"]) adresse.searchParams.delete(cle);
    if (v === "LISTE") { adresse.searchParams.set("vue", x.vue); if (x.etat) adresse.searchParams.set("etat", x.etat); }
    window.history.replaceState(null, "", adresse);
  }
  // Cartes du haut : la même une deuxième fois ramène à toutes celles en cours
  const choixCarte = vueMontree !== "LISTE" || q ? null : Object.keys(choixDe).find((e) => choixDe[e] === choixListe) || null;
  function choisirCarte(e) {
    if (e !== "COMMANDER") return voir("LISTE", choixCarte === e ? EN_COURS : choixDe[e]);
    voir("TABLEAU");
    setColonne("COMMANDER");
    if (groupes.length) { setChoix(groupes[0].id); setMessage(null); }
    montrer(grille);
  }

  function change(avis) {
    setChoix(affiche.id);
    setMessage({ id: affiche.id, ...avis });
    router.refresh();
  }
  // Une pièce passe chez un autre fournisseur : on reste où on est, tant qu'il
  // y reste quelque chose
  function deplacer(piece, fournisseurId) {
    const reste = affiche.pieces.length > 1 ? affiche.id : `chez-${fournisseurId}`;
    setChez({ ...chez, [piece.id]: fournisseurId });
    setChoix(reste);
    setMessage({ id: reste, texte: `${piece.nom} : à commander chez ${noms[fournisseurId]}.` });
  }
  function commandee(c, n) {
    setChoix(c.id);
    setColonne("BROUILLON");
    setMessage({ id: c.id, texte: `${n > 1 ? `${n} pièces mises` : "Pièce mise"} dans ${c.numero}. À vérifier, puis à commander chez le fournisseur.` });
    router.refresh();
  }
  async function creer(fournisseurId, lignes) {
    setErreur("");
    setEnCours(true);
    const res = await appeler("/api/commandes-fournisseurs", "POST", { fournisseurId, lignes, ajouterAuBrouillon: lignes.length > 0 });
    if (!res.ok) { setEnCours(false); return setErreur(res.erreur); }
    router.push(`${PAGE}/${res.data.id}`);
  }
  function nouvelle() {
    setErreur("");
    setFormulaire(true);
    montrer(haut);
  }

  // Bandeau : les livraisons, la plus en retard d'abord
  const papiers = colonnes.ROUTE.slice(0, 3).map((c) => ({
    ...camionLivraison(c, c.fournisseur.nom, cleJourQuebec(maintenant)), href: `${PAGE}/${c.id}`,
    onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ouvrir(c); },
  }));
  const pdf = `/api/commandes-fournisseurs/pdf?${new URLSearchParams(vueMontree === "LISTE" ? { vue: montre.vue, etat: montre.etat, q } : { vue: "encours" })}`;
  const vide = !commandes.length && !groupes.length;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="fournisseurs" titre="Commandes de pièces" phrase={phraseCommandes(resume)} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={nouvelle}><Icone nom="plus" taille={17} />Nouvelle<span className="long">commande</span></button>
            <Link className="bouton-bandeau second" href="/secretaire/inventaire"><Icone nom="boite" taille={16} />Inventaire</Link>
          </div>
        </BandeauPhoto>
      </div>
      {rechercheOuverte && <RecherchePieces sites={sitesPieces} onFermer={() => setRechercheOuverte(false)} />}
      <div ref={haut} className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {formulaire && <NouvelleCommande fournisseurs={actifs} initial={fournisseurInitial} groupes={groupes} brouillons={colonnes.BROUILLON} voirFournisseurs={voirFournisseurs} enCours={enCours} erreur={erreur} onCreer={creer} onAnnuler={() => setFormulaire(false)} />}
        <ChiffresCommandes commandes={commandes} groupes={groupes} noms={noms} receptions={receptions} maintenant={maintenant} choix={choixCarte} onChoix={choisirCarte} />
        <nav className="gestion" aria-label="Liste, recherche et comptes">
          <a href={pdf} target="_blank" rel="noopener" title="Les commandes affichées"><Icone nom="imprimante" taille={16} />Imprimer la liste</a>
          {sitesPieces && <button type="button" onClick={() => setRechercheOuverte(true)}><Icone nom="loupe" taille={16} />Chercher une pièce chez tous</button>}
          {voirFournisseurs && <Link href="/gerant/fournisseurs"><Icone nom="immeuble" taille={16} />Fournisseurs</Link>}
          {voirFournisseurs && <Link href="/gerant/comptabilite/comptes-a-payer"><Icone nom="banque" taille={16} />Comptes à payer</Link>}
          {resume.etats.ANNULEE.n > 0 && <button type="button" onClick={() => { voir("LISTE", trouverChoix("annulees")); montrer(grille); }}><Icone nom="bloque" taille={16} />{pluriel(resume.etats.ANNULEE.n, "annulée")}</button>}
        </nav>

        <div ref={grille} className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label="Commandes de pièces">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vueMontree === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "LISTE" && <span>{resume.vues.encours.n}</span>}</button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Numéro, fournisseur, pièce, bon…" label="Chercher une commande" />
            </div>

            {vueMontree === "TABLEAU" && !vide && (
              <>
                <div className="etats-bons" role="group" aria-label="Colonne à afficher">
                  {ORDRE.map((e) => <button key={e} type="button" aria-pressed={colonneVue === e} onClick={() => setColonne(e)} style={{ "--c": COLONNES[e].couleur }}>{COLONNES[e].bref || COLONNES[e].nom}<b>{colonnes[e].length}</b></button>)}
                </div>
                <div className="tableau-bons">
                  {ORDRE.map((e) => {
                    const { nom, icone, couleur, aide, somme, vide: rien } = COLONNES[e];
                    const siennes = colonnes[e], max = e === "RECUE" ? MAX_RECUES : e === "COMMANDER" ? siennes.length : MAX_COLONNE, reste = siennes.length - max;
                    return (
                      <section key={e} className={`colonne${colonneVue === e ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={nom}>
                        <h2 title={aide}><Icone nom={icone} taille={17} couleur={couleur} />{nom}<b>{siennes.length}</b></h2>
                        <div className="somme">{argent(siennes.reduce((s, x) => s + (x.pieces ? x.total : totalCommande(x)), 0), 0)} {somme}</div>
                        {siennes.slice(0, max).map((x) => (e === "COMMANDER"
                          ? <CarteGroupe key={x.id} g={x} fournisseur={parId.get(x.fournisseurId)} choisie={x.id === affiche?.id} onClick={() => ouvrir(x)} />
                          : <CarteCommande key={x.id} c={x} fournisseur={parId.get(x.fournisseurId)} maintenant={maintenant} choisie={x.id === affiche?.id} onClick={() => ouvrir(x)} />))}
                        {siennes.length === 0 && <p>{rien}</p>}
                        {reste > 0 && <button type="button" className="suite" onClick={() => voir("LISTE", choixDe[e])}>{pluriel(reste, "autre")} dans la liste</button>}
                      </section>
                    );
                  })}
                </div>
              </>
            )}

            {vueMontree === "LISTE" && (
              <>
                {q ? <p className="note">{pluriel(liste.length, "commande")} parmi toutes, reçues et annulées comprises</p> : (
                  <div className="puces dus" role="group" aria-label="Commandes à afficher">
                    {CHOIX_LISTE.filter((x) => x === choixListe || x === EN_COURS || nombreChoix(resume, x) > 0).map((x) => (
                      <button key={x.vue + x.etat} type="button" aria-pressed={choixListe === x} onClick={() => voir("LISTE", x)}><i style={{ background: x.couleur }} /><span>{x.nom}</span><b>{nombreChoix(resume, x)}</b></button>
                    ))}
                  </div>
                )}
                {liste.length > 0 && <RangeesCommandes commandes={liste} fournisseurs={parId} maintenant={maintenant} choisie={affiche?.id} onOuvrir={ouvrir} />}
                {!q && choixListe === EN_COURS && suggestions.length > 0 && <p className="note"><button type="button" onClick={() => choisirCarte("COMMANDER")}>{nbPieces(suggestions.length)} à commander</button>, pas encore dans une commande</p>}
              </>
            )}

            {(vueMontree === "TABLEAU" ? vide : !liste.length) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={q ? "loupe" : vide ? "panier" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>{q ? `Aucune commande ne correspond à « ${recherche.trim()} ».` : vide ? "Aucune commande encore : prépare la première." : choixListe === EN_COURS ? "Aucune commande en cours : tout est reçu." : "Aucune commande dans cette liste."}</p>
                {vide && !formulaire && <div style={{ marginTop: 14 }}><BoutonPlein icone="plus" onClick={nouvelle}>Nouvelle commande</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuCommande
              commande={montreGroupe ? null : affiche} groupe={montreGroupe ? affiche : null} fournisseur={parId.get(affiche.fournisseurId)} fournisseurs={actifs} voirFournisseurs={voirFournisseurs} voirBons={voirBons}
              ouvert={ouvert} maintenant={maintenant} message={message?.id === affiche.id ? message : null} onChange={change} onChez={deplacer} onCommandee={commandee} onFermer={fermer}
            />
          )}
        </div>
      </div>
    </>
  );
}
