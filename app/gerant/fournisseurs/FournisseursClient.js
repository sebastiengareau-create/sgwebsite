"use client";

// Fournisseurs, sur le modèle de l'Inventaire et des Comptes à payer : en tête,
// les camions des livraisons attendues (BandeauPhoto.js), puis les quatre
// chiffres (ChiffresFournisseurs.js), le tableau de ce qu'il y a à faire — à
// commander, en route, à payer, à jour ; le même fournisseur peut être dans
// plusieurs colonnes —, la liste de tous (VisuelFournisseur.js) et, à côté,
// l'aperçu de celui choisi (ApercuFournisseur.js), d'où tout se fait. Sans
// l'Inventaire, il reste les factures. Styles : .fourn-*, globals.css ; règles
// et textes : lib/fournisseurVisuel.js.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";
import {
  ETATS_FOURNISSEUR as ETATS, MAX_A_JOUR, MAX_COLONNE, etatsDe, facturesEchues, fournisseursEtat, genresFournisseurs, livraisons, nbPieces, ordreEtats, phraseFournisseurs, piecesCommande, porteCamion, premierFournisseur,
  premiersFournisseurs, totalFactures, valeurEtat,
} from "@/lib/fournisseurVisuel";
import { correspondRecherche } from "@/lib/recherche";
import { cleJourQuebec } from "@/lib/regroupementDates";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import BoutonImporterFichier from "../../components/BoutonImporterFichier";
import { useOrdreFiches } from "../../components/NavigationFiches";
import RecherchePieces from "../../components/RecherchePieces";
import { BoutonPlein, Icone } from "../../components/StyleSection";
import ApercuFournisseur from "./ApercuFournisseur";
import ChiffresFournisseurs from "./ChiffresFournisseurs";
import { FormulaireCreation } from "./FormulaireFournisseur";
import { CarteFournisseur, RangeesFournisseurs } from "./VisuelFournisseur";

const PAGE = "/gerant/fournisseurs";
const COMMANDES = "/secretaire/inventaire/commandes";
const COMPTES = "/gerant/comptabilite/comptes-a-payer";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"]];
const MAX_GENRES = 6; // en pastilles ; les autres sur demande

// Ce qui se cherche : ses coordonnées, les pièces à commander, commandées ou en
// route, ses commandes et ses factures à payer
const motsFournisseur = (f, genre) => [
  f.nom, f.numero, f.telephone, f.courriel, f.adresse, f.ville, f.province, f.codePostal, genre, ...f.commander.flatMap((l) => [l.nom, l.numero]), ...f.brouillons.flatMap((b) => [b.numero, ...b.pieces]),
  ...f.route.flatMap((c) => [c.numero, ...c.lignes.flatMap((l) => [l.nom, l.numero])]), ...f.payer.flatMap((d) => [d.description, d.montant.toFixed(2)]),
];

// fournisseurs, mois, sansFournisseur : chargerFournisseurs ; stock : avec
// l'Inventaire ; demande : celui à montrer (?voir=) ; heure : celle du serveur
export default function FournisseursClient({ fournisseurs, mois, sansFournisseur, stock, demande = null, comptesTresorerie, sitesPieces = null, peutImporter, heure }) {
  const router = useRouter();
  const ordre = ordreEtats(stock);
  const [vue, setVue] = useState("LISTE");
  const [filtre, setFiltre] = useState(""); // liste : une colonne du tableau, « INACTIFS », « DUS » (sans l'Inventaire : en retard ou non), ou tous
  const [genre, setGenre] = useState(null);
  const [tousGenres, setTousGenres] = useState(false);
  const [recherche, setRecherche] = useState("");
  const q = useDeferredValue(recherche).trim();
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [fournisseurs]);
  const [choix, setChoix] = useState(demande ? { id: demande, etat: null } : null); // { id, etat } ; sinon le plus pressant
  const [ouvert, setOuvert] = useState(fournisseurs.some((f) => f.id === demande)); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte, lien }
  const [formulaire, setFormulaire] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false); // chez les fournisseurs
  const haut = useRef(null), grille = useRef(null);

  const actifs = useMemo(() => fournisseurs.filter((f) => f.actif), [fournisseurs]);
  const genres = useMemo(() => genresFournisseurs(actifs), [actifs]);
  const parGenre = useMemo(() => new Map(genresFournisseurs(fournisseurs).map((g) => [g.cle, genres.find((x) => x.cle === g.cle) || g])), [fournisseurs, genres]);
  const colonnes = useMemo(() => Object.fromEntries(ordre.map((e) => [e, fournisseursEtat(fournisseurs, e, stock, maintenant)])), [fournisseurs, stock, maintenant]); // eslint-disable-line react-hooks/exhaustive-deps
  const de = (e) => (genre ? colonnes[e].filter((f) => f.genre === genre) : colonnes[e]);
  const achats = useMemo(() => fournisseurs.reduce((s, f) => s + f.annee, 0), [fournisseurs]);
  const inactifs = fournisseurs.length - actifs.length;

  // Celui de l'aperçu, et ce qu'on y montre : ce qui a été choisi, tant qu'il
  // reste quelque chose à y faire
  const premier = useMemo(() => premierFournisseur(fournisseurs, stock, maintenant), [fournisseurs, stock, maintenant]);
  const affiche = (choix && fournisseurs.find((f) => f.id === choix.id)) || premier?.fournisseur;
  const siens = affiche ? etatsDe(affiche, stock, maintenant) : [];
  const voulu = affiche?.id === choix?.id ? choix?.etat : premier?.etat;
  const etat = siens.includes(voulu) ? voulu : siens[0] || "JOUR";
  const [colonne, setColonne] = useState(etat); // téléphone : une colonne à la fois

  // Une recherche passe par la liste, désactivés compris
  const vueMontree = q ? "LISTE" : vue;
  const filtree = q ? "" : filtre;
  const liste = useMemo(() => {
    const gros = (a, b) => b.annee - a.annee || new Date(b.dernier || 0) - new Date(a.dernier || 0) || a.nom.localeCompare(b.nom, "fr", { numeric: true });
    const base = q ? fournisseurs.filter((f) => correspondRecherche(q, ...motsFournisseur(f, parGenre.get(f.genre)?.nom))).sort((a, b) => b.actif - a.actif || gros(a, b))
      : filtree === "INACTIFS" ? fournisseurs.filter((f) => !f.actif).sort(gros) : filtree === "DUS" ? [...colonnes.RETARD, ...colonnes.PAYER] : filtree ? colonnes[filtree] : [...actifs].sort(gros);
    return genre ? base.filter((f) => f.genre === genre) : base;
  }, [fournisseurs, actifs, parGenre, colonnes, q, filtree, genre]);
  useOrdreFiches("fournisseurs", vueMontree === "LISTE" ? liste.map((f) => f.id) : [...new Set(ordre.flatMap((e) => de(e).map((f) => f.id)))]);

  function ouvrir(f, e = null) {
    setChoix({ id: f.id, etat: e || etatsDe(f, stock, maintenant)[0] || "JOUR" });
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    (document.getElementById(`fournisseur-${affiche?.id}-${etat}`) || document.getElementById(`fournisseur-${affiche?.id}`))?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
    if (v === "TABLEAU") setRecherche("");
  }
  // Cartes du haut : la même une deuxième fois ramène à la liste complète
  const choixCarte = vueMontree !== "LISTE" || q ? null : filtre || null;
  const choisirCarte = (c) => { setRecherche(""); voir("LISTE", c === "TOUT" || choixCarte === c ? "" : c); };
  const montrer = (ref) => requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function nouveau() {
    setFormulaire(true);
    montrer(haut);
  }

  // Commandé, payé, corrigé… : la page se relit
  function change(avis) {
    setChoix({ id: affiche.id, etat });
    setMessage(avis && { id: affiche.id, ...avis });
    router.refresh();
  }
  function cree(f) {
    setFormulaire(false);
    setChoix({ id: f.id, etat: null });
    setMessage({ id: f.id, texte: "Fournisseur ajouté." });
    setOuvert(true);
    router.refresh();
  }

  // Bandeau : les livraisons, la plus en retard d'abord ; sans l'Inventaire,
  // ses principaux fournisseurs. Un clic ouvre l'aperçu.
  const papier = (f, e, contenu) => ({ href: `${PAGE}?voir=${f.id}`, nom: f.nom, onClick: (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ouvrir(f, e); }, ...contenu });
  const jour = cleJourQuebec(maintenant);
  const papiers = stock
    ? livraisons(fournisseurs).slice(0, 3).map((c) => {
      const { pied, tard } = porteCamion(c, jour);
      const pieces = nbPieces(piecesCommande(c));
      return papier(c.fournisseur, "ROUTE", { id: c.id, genre: `camion${tard ? " tard" : ""}`, entete: c.numero, numero: pieces, pied, texte: `${c.fournisseur.nom} · ${c.numero} · ${pieces} · ${tard ? pied.join(", ") : [...pied].reverse().join(" ")}` });
    })
    : premiersFournisseurs(fournisseurs, maintenant).slice(0, 3).map(({ fournisseur: f, etat: e }) => {
      const du = e !== "JOUR", tard = e === "RETARD";
      const factures = tard ? facturesEchues(f, maintenant) : f.payer;
      const pied = [argent(du ? totalFactures(factures) : f.annee, 0), tard ? "en retard" : du ? "à payer" : `achetés en ${jour.slice(0, 4)}`];
      return papier(f, e, { id: f.id, genre: `camion${tard ? " tard" : ""}`, entete: f.numero, numero: du ? pluriel(factures.length, "facture") : "", pied, texte: `${f.nom} · ${pied.join(" ")}` });
    });

  const pastilles = genres.filter((g, i) => tousGenres || i < MAX_GENRES || g.cle === genre);
  // Au téléphone, un genre montre la colonne où il y a quelque chose
  const colonneVue = (!de(colonne)?.length && ordre.find((e) => de(e).length)) || colonne;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor={stock ? "fournisseurs" : "fournisseurs-boites"} titre="Fournisseurs" phrase={phraseFournisseurs(fournisseurs, stock, maintenant)} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={nouveau} title="Nouveau fournisseur"><Icone nom="plus" taille={17} />Nouveau</button>
            {stock
              ? <Link className="bouton-bandeau second" href={COMMANDES} title="Toutes les commandes de pièces"><Icone nom="panier" taille={16} />Commander</Link>
              : <Link className="bouton-bandeau second" href={`${COMPTES}?nouvelle=1`} title="Entrer la facture d'un fournisseur"><Icone nom="document" taille={16} />Facture</Link>}
            <Link className="bouton-bandeau second" href={COMPTES} title="Les factures des fournisseurs à payer"><Icone nom="banque" taille={16} />Comptes à payer</Link>
          </div>
        </BandeauPhoto>
      </div>
      {rechercheOuverte && <RecherchePieces sites={sitesPieces} onFermer={() => setRechercheOuverte(false)} />}
      <div ref={haut} className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {formulaire && <div className="nouvelle-depense"><FormulaireCreation onCree={cree} onAnnuler={() => setFormulaire(false)} /></div>}
        <ChiffresFournisseurs fournisseurs={fournisseurs} mois={mois} stock={stock} maintenant={maintenant} choix={choixCarte} onChoix={choisirCarte} />

        <div ref={grille} className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label="Fournisseurs">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vueMontree === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "LISTE" && <span>{actifs.length}</span>}</button>)}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder={stock ? "Nom, téléphone, ville, pièce…" : "Nom, téléphone, ville, facture…"} label="Chercher un fournisseur" />
            </div>
            {genres.length > 1 && (
              <div className="puces dus categories" role="group" aria-label={stock ? "Ce qu'il vend" : "Poste de dépense"}>
                {pastilles.map((g) => (
                  <button key={g.cle} type="button" aria-pressed={genre === g.cle} onClick={() => setGenre(genre === g.cle ? null : g.cle)}>
                    <i style={{ background: g.couleur }} /><span>{g.nom}</span><b>{g.n}</b>{genre === g.cle && <em aria-hidden="true">✕</em>}
                  </button>
                ))}
                {genres.length > MAX_GENRES && <button type="button" onClick={() => setTousGenres((v) => !v)} aria-expanded={tousGenres}>{tousGenres ? "Voir moins" : `+ ${pluriel(genres.length - pastilles.length, "autre")}`}</button>}
              </div>
            )}

            {vueMontree === "TABLEAU" && fournisseurs.length > 0 && (
              <>
                <div className={`etats-bons${stock ? "" : " trois"}`} role="group" aria-label="Fournisseurs à afficher">
                  {ordre.map((e) => <button key={e} type="button" aria-pressed={colonneVue === e} onClick={() => setColonne(e)} style={{ "--c": ETATS[e].couleur }}>{ETATS[e].bref || ETATS[e].nom}<b>{de(e).length}</b></button>)}
                </div>
                <div className={`tableau-bons${stock ? "" : " trois"}`}>
                  {ordre.map((e) => {
                    const { nom, icone, couleur, aide, somme, vide } = ETATS[e];
                    const siens = de(e), max = e === "JOUR" ? MAX_A_JOUR : MAX_COLONNE, reste = siens.length - max;
                    return (
                      <section key={e} className={`colonne${colonneVue === e ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={nom}>
                        <h2 title={aide}><Icone nom={icone} taille={17} couleur={couleur} />{nom}<b>{siens.length}</b></h2>
                        <div className="somme">{argent(siens.reduce((s, f) => s + valeurEtat(f, e), 0), 0)} {somme}{e === "JOUR" && ` en ${jour.slice(0, 4)}`}</div>
                        {siens.slice(0, max).map((f) => <CarteFournisseur key={f.id} f={f} etat={e} maintenant={maintenant} choisie={f.id === affiche?.id && e === etat} pareil={f.id === affiche?.id && e !== etat} onClick={() => ouvrir(f, e)} />)}
                        {siens.length === 0 && <p>{genre ? "Personne pour ce choix" : vide}</p>}
                        {reste > 0 && <button type="button" className="suite" onClick={() => voir("LISTE", e)}>{pluriel(reste, "autre")} dans la liste</button>}
                        {e === "COMMANDER" && sansFournisseur > 0 && !genre && <Link className="suite" href="/secretaire/inventaire" title="Leur fiche ne dit pas chez qui les commander">{nbPieces(sansFournisseur)} sans fournisseur</Link>}
                      </section>
                    );
                  })}
                </div>
              </>
            )}

            {vueMontree === "LISTE" && (
              <>
                {filtree ? (
                  <p className="note">Seulement : {filtree === "INACTIFS" ? "désactivés" : ETATS[filtree === "DUS" ? "PAYER" : filtree].nom.toLowerCase()} ({liste.length}) — <button type="button" onClick={() => voir("LISTE")}>voir tous les fournisseurs</button></p>
                ) : liste.length > 0 && <div className="inv-tri"><b>{pluriel(liste.length, "fournisseur")}</b><span>Achats depuis le 1er janvier</span></div>}
                {liste.length > 0 && <RangeesFournisseurs fournisseurs={liste} genres={parGenre} stock={stock} maintenant={maintenant} choisi={affiche?.id} onOuvrir={(f) => ouvrir(f, filtree !== "INACTIFS" ? filtree : null)} />}
              </>
            )}

            {(vueMontree === "TABLEAU" ? !fournisseurs.length : !liste.length) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={!fournisseurs.length ? "immeuble" : q ? "loupe" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>{q ? `Aucun fournisseur ne correspond à « ${recherche.trim()} »${genre ? ` dans ${parGenre.get(genre)?.nom}` : ""}.` : !fournisseurs.length ? "Aucun fournisseur encore : ajoute le premier." : "Aucun fournisseur pour ce choix."}</p>
                {!fournisseurs.length && !formulaire && <div style={{ marginTop: 14 }}><BoutonPlein icone="plus" onClick={nouveau}>Nouveau fournisseur</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuFournisseur
              f={affiche} etat={etat} onEtat={(e) => { setMessage(null); setChoix({ id: affiche.id, etat: e }); }} genre={parGenre.get(affiche.genre)} stock={stock} mois={mois} achats={achats} comptesTresorerie={comptesTresorerie}
              ouvert={ouvert} maintenant={maintenant} message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
            />
          )}
        </div>
        <nav className="gestion" aria-label="Commandes, recherche et rapports">
          {stock && <Link href={COMMANDES}><Icone nom="panier" taille={16} />Commandes de pièces</Link>}
          {sitesPieces && <button type="button" onClick={() => setRechercheOuverte(true)}><Icone nom="loupe" taille={16} />Chercher une pièce chez tous</button>}
          <Link href="/gerant/comptabilite/rapports/fournisseurs" target="_blank"><Icone nom="imprimante" taille={16} />Liste des fournisseurs</Link>
          {inactifs > 0 && <button type="button" onClick={() => { setRecherche(""); setGenre(null); voir("LISTE", "INACTIFS"); montrer(grille); }}><Icone nom="bloque" taille={16} />{pluriel(inactifs, "désactivé")}</button>}
        </nav>
        {peutImporter && <div style={{ marginTop: 12 }}><BoutonImporterFichier apiUrl="/api/fournisseurs/importer" libelle="depuis Excel" libellePluriel="fournisseur" /></div>}
      </div>
    </>
  );
}
