"use client";

// Inventaire, sur le modèle des Bons de commande : en tête, les tablettes et
// l'étiquette des pièces les plus pressées (BandeauPhoto.js), puis les quatre
// chiffres (ChiffresInventaire.js), le tableau — à commander, en commande,
// reçues, dorment —, la liste de toutes les pièces ou les kits
// (ListePieces.js) et, à côté, l'aperçu de la pièce choisie (ApercuPiece.js),
// d'où elle se commande. La plupart des pièces ne sont dans aucune colonne :
// une recherche passe toujours par la liste. Styles : .inv-*, .jauge et
// .piece-apercu, globals.css ; règles et textes : lib/inventaireVisuel.js.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { argent, nombre } from "@/lib/format";
import { pieceCorrespond, preparerRecherchePieces, trouverPieceParScan } from "@/lib/codesBarres";
import { ETATS_PIECE, MAX_COLONNE, ORDRE_ETATS, basCarte, couleurCategorie, nbPieces, phraseInventaire, piecesEtat, premierePiece, texteReste, totalEtat } from "@/lib/inventaireVisuel";
import { comparateurPieces, TRIS_PIECES as TRIS } from "@/lib/rapportInventaire";
import { normaliserRecherche } from "@/lib/recherche";
import BandeauPhoto from "../../components/BandeauPhoto";
import { ChampRecherche } from "../../components/BarreListe";
import BoutonImporterFichier from "../../components/BoutonImporterFichier";
import ImpressionEtiquettes from "../../components/ImpressionEtiquettes";
import { useOrdreFiches } from "../../components/NavigationFiches";
import RecherchePieces from "../../components/RecherchePieces";
import ScannerCodeBarres from "../../components/ScannerCodeBarres";
import { BoutonPlein, Icone } from "../../components/StyleSection";
import AlignementInventaire, { estAligne } from "./AlignementInventaire";
import ApercuPiece, { avisComptable } from "./ApercuPiece";
import ChiffresInventaire from "./ChiffresInventaire";
import CodeInconnu from "./CodeInconnu";
import FormulaireKit from "./FormulaireKit";
import { FormulaireCreation } from "./FormulairePiece";
import GestionCategories from "./GestionCategories";
import { RangeesKits, RangeesPieces } from "./ListePieces";
import { ImagePiece, JaugeStock } from "./VisuelPiece";

const PAGE = "/secretaire/inventaire";
const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"], ["KITS", "outils", "Kits"]];
const CLE_TRI = "inventaire_tri";
// Choix « Pièces désactivées » du tri : seulement celles-là, par numéro (pas
// retenu sur l'appareil, ce n'est pas un tri)
const DESACTIVEES = "desactivees";
// Pièces affichées d'un coup, puis par tranche avec « Afficher plus » : des
// milliers de rangées ralentissent la page, surtout sur cellulaire. La
// recherche, le tri et les étiquettes portent toujours sur toutes les pièces.
const TRANCHE = 100;
const MAX_CATEGORIES = 6; // en pastilles ; les autres sur demande

// pieces, mois : chargerInventaire ; apercuInitial : aperçu de la pièce
// demandée (demandee, ?voir=) ou de la première, chargé avec la page ; heure :
// celle du serveur
export default function InventaireClient({
  pieces, kits, mois, categories, comptesRevenu, fournisseurs, alignement, apercuInitial, demandee = false, lienFournisseurs = false, coutHoraireDefaut,
  peutGererCategories, peutImporter, scannerInitial, nouvelleInitiale, sitesPieces = null, heure,
}) {
  const router = useRouter();
  const [vue, setVue] = useState("LISTE");
  const [filtre, setFiltre] = useState(""); // liste : une colonne du tableau, « VENDUES », ou tout
  const [categorie, setCategorie] = useState(null);
  const [toutesCategories, setToutesCategories] = useState(false);
  const [colonne, setColonne] = useState(apercuInitial?.etat || "COMMANDER"); // téléphone : une colonne à la fois
  const [recherche, setRecherche] = useState("");
  // Le filtrage suit la frappe sans la bloquer : le champ se met à jour tout
  // de suite, la liste juste après
  const q = useDeferredValue(recherche).trim();
  const [nombreAffiches, setNombreAffiches] = useState(TRANCHE);
  const [tri, setTri] = useState("numero");
  const [voirDesactivees, setVoirDesactivees] = useState(false);
  const [etiquettes, setEtiquettes] = useState(null); // pièces à étiqueter (Set d'ids), ou null
  const [choix, setChoix] = useState(null); // pièce choisie ; sinon celle de l'aperçu chargé avec la page
  const [ouvert, setOuvert] = useState(demandee); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte, lien }
  const [version, setVersion] = useState(0); // augmente après une action : recharge l'aperçu
  const [formulaire, setFormulaire] = useState(null); // { genre: "piece" ou "kit", cle, codeBarre }
  const [panneau, setPanneau] = useState(null); // "categories" ou "alignement"
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false); // chez les fournisseurs
  const [codeInconnu, setCodeInconnu] = useState(null);
  const [avisScan, setAvisScan] = useState("");
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  useEffect(() => setMaintenant(new Date()), [pieces]);
  const haut = useRef(null), liste = useRef(null);

  const actives = useMemo(() => pieces.filter((p) => p.actif), [pieces]);
  const nomCategorie = (code) => categories.find((c) => c.code === code)?.nom || code;
  const emplacement = normaliserRecherche(q);
  const correspond = (p) => (!categorie || p.categorie === categorie) && (!q || pieceCorrespond(p, q) || (emplacement.length > 1 && normaliserRecherche(p.emplacement || "").includes(emplacement)));
  const vueMontree = etiquettes || (q && vue === "TABLEAU") ? "LISTE" : vue;
  const colonnes = useMemo(() => Object.fromEntries(ORDRE_ETATS.map((e) => [e, piecesEtat(actives, e)])), [actives]);
  const de = (e) => (categorie ? colonnes[e].filter((p) => p.categorie === categorie) : colonnes[e]);

  // Liste : dans l'ordre de sa colonne ou des ventes quand elle est filtrée,
  // sinon dans le tri choisi
  const filtree = vue === "LISTE" && !etiquettes ? filtre : "";
  const seulementDesactivees = tri === DESACTIVEES && !filtree;
  const trouvees = useMemo(() => {
    if (filtree === "VENDUES") return actives.filter((p) => p.vendues && correspond(p)).sort((a, b) => b.vendues - a.vendues);
    if (filtree) return colonnes[filtree].filter(correspond);
    return pieces.filter((p) => (seulementDesactivees ? !p.actif : p.actif || voirDesactivees) && correspond(p)).sort(comparateurPieces(seulementDesactivees ? "numero" : tri));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pieces, q, tri, voirDesactivees, categorie, filtree]);
  const kitsTrouves = kits.filter((k) => (k.actif || voirDesactivees) && correspond(k));
  const nbDesactivees = pieces.length - actives.length;
  useOrdreFiches("pieces", vueMontree === "TABLEAU" ? ORDRE_ETATS.flatMap((e) => de(e).map((p) => p.id)) : trouvees.map((p) => p.id));
  useEffect(() => preparerRecherchePieces(pieces), [pieces]);

  const affiche = (choix && (pieces.find((p) => p.id === choix.id) || choix)) || pieces.find((p) => p.id === apercuInitial?.id) || premierePiece(pieces);

  // Le tri choisi est retenu sur cet appareil
  useEffect(() => {
    try {
      const memorise = localStorage.getItem(CLE_TRI);
      if (Object.hasOwn(TRIS, memorise ?? "")) setTri(memorise);
    } catch {}
  }, []);
  function choisirTri(valeur) {
    setTri(valeur);
    setNombreAffiches(TRANCHE);
    if (valeur === DESACTIVEES) return;
    try { localStorage.setItem(CLE_TRI, valeur); } catch {}
  }

  function ouvrir(p) {
    setChoix(p);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`piece-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
    setNombreAffiches(TRANCHE);
    if (v === "TABLEAU") setRecherche("");
    if (v !== "LISTE") setEtiquettes(null);
  }
  // Cartes du haut : la même une deuxième fois ramène à la liste complète
  const choixCarte = vueMontree !== "LISTE" || q || etiquettes ? null : filtre || null;
  const choisirCarte = (c) => { setEtiquettes(null); setRecherche(""); voir("LISTE", c === "TOUT" || choixCarte === c ? "" : c); };
  const montrer = (ref) => requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  function ouvrirFormulaire(genre, codeBarre = "") {
    setCodeInconnu(null);
    setFormulaire({ genre, codeBarre, cle: Date.now() });
    montrer(haut);
  }
  function commencerEtiquettes() {
    setEtiquettes(new Set());
    setVue("LISTE");
    setFiltre("");
    montrer(liste);
  }
  const cocher = (p) => setEtiquettes((s) => { const copie = new Set(s); if (!copie.delete(p.id)) copie.add(p.id); return copie; });

  // Commandée, ajustée, photographiée… : la page et l'aperçu se relisent
  function change(avis) {
    setChoix(affiche);
    setMessage(avis && { id: affiche.id, ...avis });
    setVersion((v) => v + 1);
    router.refresh();
  }
  function creee(piece) {
    setFormulaire(null);
    ouvrir(piece);
    setMessage({ id: piece.id, ...avisComptable(piece, "Pièce ajoutée.") });
    router.refresh();
  }

  function scanner() {
    setCodeInconnu(null);
    setAvisScan("");
    setScannerOuvert(true);
  }
  // Un scan ouvre l'aperçu de la pièce ; un code inconnu (boîte d'un fabricant
  // jamais scannée) propose de l'associer à une pièce
  function scanDetecte(texte) {
    setScannerOuvert(false);
    const { piece, code, parEtiquette } = trouverPieceParScan([...pieces, ...kits], texte);
    if (piece) return piece.composantsKit ? router.push(`${PAGE}/${piece.id}`) : ouvrir(piece);
    if (parEtiquette) setAvisScan("Cette étiquette correspond à une pièce qui n'existe plus dans l'inventaire.");
    else setCodeInconnu(code);
    montrer(haut);
  }
  // « Scanner une pièce » et « Nouvelle pièce » de la recherche rapide : le
  // paramètre est ensuite retiré de l'adresse
  useEffect(() => {
    if (!scannerInitial && !nouvelleInitiale) return;
    router.replace(PAGE);
    if (scannerInitial) scanner();
    else ouvrirFormulaire("piece");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannerInitial, nouvelleInitiale]);

  // Bandeau : l'étiquette des pièces les plus pressées, puis de celles en route
  const papiers = [...colonnes.COMMANDER, ...colonnes.ROUTE].slice(0, 3).map((p) => ({
    id: p.id, href: `${PAGE}?voir=${p.id}`, genre: "etiquette", entete: p.numero, numero: p.emplacement, nom: p.nom,
    pied: [texteReste(p), p.etat === "ROUTE" ? "en commande" : p.qteMin > 0 ? `min. ${p.qteMin}` : ""], texte: `${p.nom} · ${p.numero} · ${texteReste(p)}${p.qteMin > 0 ? `, minimum ${p.qteMin}` : ""}`,
    onClick: (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ouvrir(p); },
  }));

  // Pastilles : les catégories les plus garnies, et toujours celle choisie
  const parCategorie = useMemo(() => {
    const comptes = new Map();
    for (const p of actives) comptes.set(p.categorie, (comptes.get(p.categorie) || 0) + 1);
    return [...comptes].sort((a, b) => b[1] - a[1]);
  }, [actives]);
  const rayons = parCategorie.filter(([code], i) => toutesCategories || i < MAX_CATEGORIES || code === categorie);

  const choisies = !!(q || categorie);
  // Au téléphone, une catégorie montre la colonne où il y a quelque chose
  const colonneVue = (!de(colonne).length && ORDRE_ETATS.find((e) => de(e).length)) || colonne;
  const valeurStock = alignement ? alignement.valeurStock : actives.reduce((s, p) => s + p.qte * (p.coutant || 0), 0);
  const tableauVide = ORDRE_ETATS.every((e) => !colonnes[e].length);
  const aEtiqueter = etiquettes ? pieces.filter((p) => etiquettes.has(p.id)) : [];

  // Profils rechercheFournisseursInventaire et vehiculesAVendre : ces accès sont
  // au-dessus des pièces, pas au bout de la liste
  const enHaut = !!sitesPieces || CLIENT.vehiculesAVendre;
  const commandes = <Link href={`${PAGE}/commandes`}><Icone nom="panier" taille={16} />Commandes de pièces</Link>;
  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="inventaire" titre="Inventaire" phrase={phraseInventaire(actives)} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={() => ouvrirFormulaire("piece")}><Icone nom="plus" taille={17} />Nouvelle pièce</button>
            <button type="button" className="bouton-bandeau second" onClick={scanner} title="Scanne le code-barres d'une boîte ou l'étiquette d'une tablette"><Icone nom="camera" taille={16} />Scanner</button>
          </div>
        </BandeauPhoto>
      </div>
      {rechercheOuverte && <RecherchePieces sites={sitesPieces} onFermer={() => setRechercheOuverte(false)} />}
      {scannerOuvert && <ScannerCodeBarres titre="Scanner une pièce" onDetecte={scanDetecte} onFermer={() => setScannerOuvert(false)} />}
      <div ref={haut} className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box", scrollMarginTop: 64 }}>
        {avisScan && <p className="avis-scan" role="alert">{avisScan} <button type="button" onClick={() => setAvisScan("")} aria-label="Fermer l'avis">✕</button></p>}
        {codeInconnu && (
          <div className="nouvelle-depense">
            <CodeInconnu code={codeInconnu} pieces={actives} onAssociee={(id) => { setCodeInconnu(null); ouvrir(pieces.find((p) => p.id === id)); setMessage({ id, texte: "Code associé : le prochain scan ouvrira cette pièce." }); router.refresh(); }} onNouvelle={() => ouvrirFormulaire("piece", codeInconnu)} onFermer={() => setCodeInconnu(null)} />
          </div>
        )}
        {formulaire && (
          <div className="nouvelle-depense">
            {formulaire.genre === "piece" ? (
              <FormulaireCreation key={formulaire.cle} codeBarreInitial={formulaire.codeBarre} categories={categories.filter((c) => c.actif)} fournisseurs={fournisseurs} onCree={creee} onAnnuler={() => setFormulaire(null)} />
            ) : (
              <FormulaireKit key={formulaire.cle} pieces={actives} categories={categories.filter((c) => c.actif)} coutHoraireDefaut={coutHoraireDefaut} onEnregistre={(kit) => router.push(`${PAGE}/${kit.id}`)} onAnnuler={() => setFormulaire(null)} />
            )}
          </div>
        )}
        <ChiffresInventaire pieces={actives} valeur={valeurStock} mois={mois} categories={categories} choix={choixCarte} onChoix={choisirCarte} />
        {enHaut && (
          <nav className="gestion haut" aria-label="Fournisseurs, véhicules à vendre et commandes">
            {sitesPieces && <button type="button" onClick={() => setRechercheOuverte(true)}><Icone nom="loupe" taille={16} />Rechercher chez nos fournisseurs</button>}
            {CLIENT.vehiculesAVendre && <Link href={`${PAGE}/vehicules`}><Icone nom="vehicule" taille={16} />Véhicules à vendre</Link>}
            {commandes}
          </nav>
        )}
        {alignement && !estAligne(alignement) && panneau !== "alignement" && (
          <p className="avis-scan"><Icone nom="balance" taille={16} /><span>Le stock et le grand livre ont {argent(Math.abs(alignement.ecart))} d&apos;écart. <button type="button" onClick={() => setPanneau("alignement")}>Voir et aligner</button></span></p>
        )}
        {alignement && !estAligne(alignement) && panneau === "alignement" && <AlignementInventaire alignement={alignement} />}

        <div ref={liste} className={`factures-grille bons-grille${affiche && vueMontree !== "KITS" ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label="Pièces de l'inventaire">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => (
                  <button key={cle} type="button" aria-pressed={vueMontree === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "LISTE" && <span>{nombre(actives.length, 0)}</span>}{cle === "KITS" && <span>{kits.filter((k) => k.actif).length}</span>}</button>
                ))}
              </div>
              <ChampRecherche valeur={recherche} onChange={(v) => { setRecherche(v); setNombreAffiches(TRANCHE); }} placeholder="Description, numéro, emplacement…" label="Chercher une pièce" />
            </div>
            {parCategorie.length > 1 && vueMontree !== "KITS" && (
              <div className="puces dus categories" role="group" aria-label="Catégorie">
                {rayons.map(([code, n]) => (
                  <button key={code} type="button" aria-pressed={categorie === code} onClick={() => { setCategorie(categorie === code ? null : code); setNombreAffiches(TRANCHE); }}>
                    <i style={{ background: couleurCategorie(code, categories) }} /><span>{nomCategorie(code)}</span><b>{nombre(n, 0)}</b>{categorie === code && <em aria-hidden="true">✕</em>}
                  </button>
                ))}
                {parCategorie.length > MAX_CATEGORIES && <button type="button" onClick={() => setToutesCategories((v) => !v)} aria-expanded={toutesCategories}>{toutesCategories ? "Voir moins" : `+ ${parCategorie.length - rayons.length} autre${parCategorie.length - rayons.length > 1 ? "s" : ""}`}</button>}
              </div>
            )}

            {vueMontree === "TABLEAU" && !tableauVide && (
              <>
                <div className="etats-bons" role="group" aria-label="Pièces à afficher">
                  {ORDRE_ETATS.map((e) => <button key={e} type="button" aria-pressed={colonneVue === e} onClick={() => setColonne(e)} style={{ "--c": ETATS_PIECE[e].couleur }}>{ETATS_PIECE[e].bref || ETATS_PIECE[e].nom}<b>{nombre(de(e).length, 0)}</b></button>)}
                </div>
                <div className="tableau-bons">
                  {ORDRE_ETATS.map((e) => {
                    const { nom, icone, couleur, aide, somme, vide } = ETATS_PIECE[e];
                    const siennes = de(e);
                    return (
                      <section key={e} className={`colonne${colonneVue === e ? " montre" : ""}`} style={{ "--c": couleur }} aria-label={nom}>
                        <h2 title={aide}><Icone nom={icone} taille={17} couleur={couleur} />{nom}<b>{nombre(siennes.length, 0)}</b></h2>
                        <div className="somme">{argent(totalEtat(siennes, e), 0)} {somme}</div>
                        {siennes.slice(0, MAX_COLONNE).map((p) => <CartePiece key={p.id} p={p} nomCategorie={nomCategorie(p.categorie)} choisie={p.id === affiche?.id} onClick={() => ouvrir(p)} />)}
                        {siennes.length === 0 && <p>{categorie ? "Rien dans cette catégorie" : vide}</p>}
                        {siennes.length > MAX_COLONNE && <button type="button" className="suite" onClick={() => voir("LISTE", e)}>Voir les {nombre(siennes.length, 0)}</button>}
                      </section>
                    );
                  })}
                </div>
              </>
            )}

            {vueMontree === "LISTE" && (
              <>
                {etiquettes ? (
                  <div className="inv-tri">
                    <b>Touche les pièces à étiqueter{etiquettes.size > 0 && ` : ${nombre(etiquettes.size, 0)} choisie${etiquettes.size > 1 ? "s" : ""}`}</b>
                    <span>
                      <button type="button" onClick={() => setEtiquettes(new Set(trouvees.map((p) => p.id)))}>Toutes ({nombre(trouvees.length, 0)})</button>
                      <button type="button" onClick={() => setEtiquettes(new Set())}>Aucune</button>
                      <button type="button" onClick={() => setEtiquettes(null)}>Terminer</button>
                    </span>
                  </div>
                ) : filtree ? (
                  <p className="note">{filtree === "VENDUES" ? "Pièces vendues ce mois-ci, les plus vendues d'abord" : `Seulement : ${ETATS_PIECE[filtree].nom.toLowerCase()}`} ({nombre(trouvees.length, 0)}) — <button type="button" onClick={() => voir("LISTE")}>voir toutes les pièces</button></p>
                ) : (
                  <div className="inv-tri">
                    <b>{nbPieces(trouvees.length)}</b>
                    <span>
                      {nbDesactivees > 0 && !seulementDesactivees && <label><input type="checkbox" checked={voirDesactivees} onChange={(e) => { setVoirDesactivees(e.target.checked); setNombreAffiches(TRANCHE); }} />Voir aussi {nbDesactivees === 1 ? "la pièce désactivée" : `les ${nbDesactivees} désactivées`}</label>}
                      <label>Trier par
                        <select value={tri} onChange={(e) => choisirTri(e.target.value)}>
                          {Object.entries(TRIS).map(([cle, t]) => <option key={cle} value={cle}>{t.libelle}</option>)}
                          <option value={DESACTIVEES}>Pièces désactivées ({nbDesactivees})</option>
                        </select>
                      </label>
                    </span>
                  </div>
                )}
                {aEtiqueter.length > 0 && <div style={{ padding: "0 14px" }}><ImpressionEtiquettes pieces={aEtiqueter.map((p) => ({ id: p.id, qte: p.qte }))} /></div>}
                {trouvees.length > 0 && <RangeesPieces pieces={trouvees.slice(0, nombreAffiches)} categories={categories} nomCategorie={nomCategorie} choisie={affiche?.id} etiquettes={etiquettes} vendues={filtree === "VENDUES"} onOuvrir={etiquettes ? cocher : ouvrir} />}
                {trouvees.length > nombreAffiches && <button type="button" className="inv-plus" onClick={() => setNombreAffiches((n) => n + TRANCHE)}>Afficher plus ({nbPieces(trouvees.length - nombreAffiches)})</button>}
              </>
            )}
            {vueMontree === "KITS" && kitsTrouves.length > 0 && <RangeesKits kits={kitsTrouves} nomCategorie={nomCategorie} />}

            {(vueMontree === "TABLEAU" ? tableauVide : vueMontree === "LISTE" ? !trouvees.length : !kitsTrouves.length) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={!pieces.length ? "boite" : vueMontree === "KITS" ? "outils" : q ? "loupe" : "crochet"} taille={26} couleur="var(--success)" /></span>
                <p>
                  {q ? `Aucun${vueMontree === "KITS" ? " kit" : "e pièce"} ne correspond à « ${recherche.trim()} »${categorie ? ` dans ${nomCategorie(categorie)}` : ""}.`
                    : vueMontree === "KITS" ? "Aucun kit encore : un kit regroupe des pièces et de la main-d'œuvre à un seul prix, par exemple un changement d'huile."
                    : !pieces.length ? "Aucune pièce encore : ajoute la première, ou scanne une boîte."
                    : vueMontree === "TABLEAU" ? "Rien à commander, rien en route : tout le stock est dans la liste."
                    : choisies || filtree ? "Aucune pièce pour ce choix." : "Aucune pièce désactivée."}
                </p>
                {!q && (vueMontree === "KITS" ? <div style={{ marginTop: 14 }}><BoutonPlein icone="plus" onClick={() => ouvrirFormulaire("kit")}>Nouveau kit</BoutonPlein></div>
                  : !pieces.length && <div style={{ marginTop: 14 }}><BoutonPlein icone="plus" onClick={() => ouvrirFormulaire("piece")}>Nouvelle pièce</BoutonPlein></div>)}
              </div>
            )}
          </section>
          {affiche && vueMontree !== "KITS" && (
            <ApercuPiece
              piece={affiche} aCommander={colonnes.COMMANDER} initial={apercuInitial} ouvert={ouvert} version={version} maintenant={maintenant} categories={categories} fournisseurs={fournisseurs}
              lienFournisseurs={lienFournisseurs} message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
            />
          )}
        </div>
        <nav className="gestion" aria-label="Commandes, étiquettes et rapports">
          {!enHaut && commandes}
          <button type="button" onClick={commencerEtiquettes}><Icone nom="etiquette" taille={16} />Imprimer des étiquettes</button>
          <button type="button" onClick={() => ouvrirFormulaire("kit")}><Icone nom="outils" taille={16} />Nouveau kit</button>
          <Link href={`/gerant/comptabilite/rapports/inventaire?tri=${tri === DESACTIVEES ? "numero" : tri}`} target="_blank"><Icone nom="imprimante" taille={16} />Rapport d&apos;inventaire</Link>
          <Link href="/gerant/comptabilite/rapports/inventaire-fournisseurs" target="_blank"><Icone nom="immeuble" taille={16} />Inventaire par fournisseur</Link>
          {peutGererCategories && <button type="button" aria-expanded={panneau === "categories"} onClick={() => setPanneau(panneau === "categories" ? null : "categories")}><Icone nom="reglages" taille={16} />Catégories</button>}
          {alignement && estAligne(alignement) && <button type="button" aria-expanded={panneau === "alignement"} onClick={() => setPanneau(panneau === "alignement" ? null : "alignement")}><Icone nom="balance" taille={16} />Stock et grand livre</button>}
        </nav>
        {peutImporter && <div style={{ marginTop: 12 }}><BoutonImporterFichier apiUrl="/api/inventaire/importer" libelle="depuis Excel" libellePluriel="pièce" /></div>}
        {panneau === "categories" && <div style={{ maxWidth: 640, marginTop: 12 }}><GestionCategories categories={categories} comptesRevenu={comptesRevenu} onModifie={() => router.refresh()} /></div>}
        {alignement && estAligne(alignement) && panneau === "alignement" && <div style={{ maxWidth: 640, marginTop: 12 }}><AlignementInventaire alignement={alignement} /></div>}
      </div>
    </>
  );
}

// Une carte du tableau : l'image, la description, la jauge du stock et ce que
// sa colonne dit d'elle
function CartePiece({ p, nomCategorie, choisie, onClick }) {
  const bas = basCarte(p, argent);
  return (
    <button type="button" id={`piece-${p.id}`} className="carte-atelier carte-piece" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo"><ImagePiece piece={p} nomCategorie={nomCategorie} /></span>
      <span className="qui"><b>{p.nom}</b><span className="ref">{p.numero}</span></span>
      {p.etat !== "DORT" && <JaugeStock piece={p} />}
      <span className="bas"><small className={bas.ton}>{bas.gauche}</small><b className={bas.alerte ? "alerte" : undefined}>{bas.droite}</b></span>
    </button>
  );
}
