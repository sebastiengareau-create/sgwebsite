"use client";

// Ajouter une pièce de l'inventaire à un bon : la choisir par son nom, son
// numéro ou son code-barres, avec sa quantité. Pas assez en stock : la
// commander et la mettre en B/O (CommandeBo). Sur la carte « Pièces » du bon
// (PiecesBon.js) et dans chaque tâche (TacheBon.js).

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { pieceCorrespond, trouverPieceParScan } from "@/lib/codesBarres";
import { STATUTS_COMMANDE } from "@/lib/commandesFournisseurs";
import { arrondirQte, attributsChampQte, formaterQte, qteOuMinimum } from "@/lib/quantites";
import ScannerCodeBarres from "../components/ScannerCodeBarres";
import { Icone } from "../components/StyleSection";
import { appeler } from "./outilsBon";

// Pièces listées d'un coup : l'inventaire peut en compter des milliers, et la
// recherche trouve les autres
const MAX_SUGGESTIONS = 50;

// « 3 en stock », ou pour un kit (lib/kits.js) : combien le stock permet d'en faire
function libelleStock(p) {
  if (p.qte <= 0 && !CLIENT.stockNegatifBons) return "0 en stock · à commander";
  if (p.qte <= 0) return `${p.estKit ? "kit · " : ""}${formaterQte(p.qte)} en stock`;
  if (!p.estKit) return `${formaterQte(p.qte)} en stock${p.fraction ? " · au dixième" : ""}`;
  return p.qte >= 999 ? "kit" : `kit · ${p.qte} possible${p.qte > 1 ? "s" : ""}`;
}

// problemeId : la tâche qui reçoit la pièce ; taches ([{ id, nom }]) : on peut
// en choisir une autre ; libelle : celui du champ
export default function AjoutPiece({ bonId, problemeId, taches = [], inventaire, fournisseurs, peutCommander, libelle = "Ajouter : nom ou numéro…", onRafraichir }) {
  const [tacheChoisie, setTacheChoisie] = useState(null);
  const cible = taches.some((t) => t.id === tacheChoisie) ? tacheChoisie : problemeId;
  const [pieceId, setPieceId] = useState("");
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const boite = useRef(null);
  // Sur cellulaire, le choix de pièce s'ouvre en plein écran, calé sur la
  // partie de l'écran que le clavier laisse visible (zoneVisible)
  const panneau = useRef(null);
  const [pleinEcran, setPleinEcran] = useState(false);
  const [zoneVisible, setZoneVisible] = useState(null);
  const [qte, setQte] = useState("1");
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [scanner, setScanner] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [commander, setCommander] = useState(false); // confirmation de commande en B/O ouverte

  // Qui peut commander voit aussi les pièces sans stock : elles s'ajoutent en
  // B/O avec une commande au fournisseur (pas un kit : ce sont ses pièces qui
  // se commandent). Profil stockNegatifBons : toutes les pièces, même sans
  // stock (le stock tombe en négatif)
  const disponibles = inventaire.filter((p) => p.qte > 0 || CLIENT.stockNegatifBons || (peutCommander && !p.estKit));
  const cherche = recherche.trim().toLowerCase();
  const suggestions = cherche ? disponibles.filter((p) => pieceCorrespond(p, cherche)) : disponibles;
  const piece = disponibles.find((p) => p.id === pieceId);
  // Pièce vendue en fraction (lib/quantites.js) : quantité au dixième (0,5 tube)
  const enFraction = !!piece?.fraction && !piece?.estKit;
  const qteSaisie = qteOuMinimum(qte, enFraction);

  useEffect(() => {
    if (!confirmation) return;
    const minuterie = setTimeout(() => setConfirmation(""), 4000);
    return () => clearTimeout(minuterie);
  }, [confirmation]);

  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => { if (!panneau.current?.contains(e.target) && !boite.current?.contains(e.target)) setOuvert(false); };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [ouvert]);

  // Choix en plein écran : la page derrière ne défile plus, et le panneau suit
  // la zone visible — le clavier du téléphone ne cache ni le champ ni la liste
  const surTout = ouvert && pleinEcran;
  useEffect(() => {
    if (!surTout) return;
    const vv = window.visualViewport;
    function mesurer() {
      // « Texte plus gros » (zoom du body, globals.css) grossit aussi le panneau
      const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1;
      setZoneVisible({ haut: (vv?.offsetTop || 0) / zoom, hauteur: (vv?.height || window.innerHeight) / zoom });
    }
    mesurer();
    vv?.addEventListener("resize", mesurer);
    vv?.addEventListener("scroll", mesurer);
    const defilement = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      vv?.removeEventListener("resize", mesurer);
      vv?.removeEventListener("scroll", mesurer);
      document.body.style.overflow = defilement;
    };
  }, [surTout]);

  function ouvrir() {
    setPleinEcran(window.matchMedia("(max-width: 699px)").matches);
    setOuvert(true);
    setRecherche("");
    setErreur("");
  }
  function choisir(p) {
    setPieceId(p.id);
    // Une pièce à l'unité n'accepte pas 0,5 : on revient à un nombre entier
    if (!p.fraction || p.estKit) setQte((q) => String(qteOuMinimum(q, false)));
    setCommander(false);
    setRecherche("");
    setOuvert(false);
  }
  function vider() {
    setPieceId("");
    setQte("1");
    setCommander(false);
  }
  function ajoutee(texte) {
    vider();
    setErreur("");
    setConfirmation(texte);
    onRafraichir();
  }

  // Un scan choisit la pièce ; la quantité reste à confirmer
  function scanDetecte(texte) {
    setScanner(false);
    setErreur("");
    setConfirmation("");
    const { piece: trouvee, code, parEtiquette } = trouverPieceParScan(inventaire, texte);
    if (!trouvee) {
      return setErreur(parEtiquette
        ? "Cette pièce est désactivée ou n'existe plus dans l'inventaire."
        : `Code « ${code} » inconnu : associe-le à une pièce dans Inventaire, avec « Scanner une pièce ».`);
    }
    if (trouvee.qte <= 0 && !CLIENT.stockNegatifBons && (!peutCommander || trouvee.estKit)) {
      return setErreur(trouvee.estKit ? `${trouvee.nom} : pas assez de pièces en stock pour faire ce kit.` : `${trouvee.nom} : rupture de stock (0 en stock).`);
    }
    choisir(trouvee);
  }

  async function ajouter() {
    if (!piece) return;
    setErreur("");
    setConfirmation("");
    // Pas assez en stock : proposer de commander le reste et le mettre en B/O
    if (!CLIENT.stockNegatifBons && peutCommander && !piece.estKit && qteSaisie > arrondirQte(piece.qte)) return setCommander(true);
    setEnCours(true);
    const res = await appeler(`/api/bons/${bonId}/pieces`, "POST", { problemeId: cible, pieceId: piece.id, qte: qteSaisie });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    ajoutee(piece.estKit ? "Kit ajouté, ses pièces sont sorties de l'inventaire." : "Pièce ajoutée et sortie de l'inventaire.");
  }

  const champ = (
    <input
      className="champ" autoFocus value={recherche} onChange={(e) => setRecherche(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOuvert(false);
        if (e.key === "Enter" && suggestions.length > 0) { e.preventDefault(); choisir(suggestions[0]); }
      }}
      placeholder="Nom ou numéro de la pièce…" aria-label="Chercher une pièce" enterKeyHint="search" autoComplete="off" autoCorrect="off"
    />
  );
  const liste = (
    <div className="liste">
      {suggestions.length === 0 && <p>{peutCommander || CLIENT.stockNegatifBons ? "Aucune pièce trouvée" : "Aucune pièce en stock trouvée"}</p>}
      {suggestions.slice(0, MAX_SUGGESTIONS).map((p) => (
        <button key={p.id} type="button" onClick={() => choisir(p)} aria-current={p.id === pieceId || undefined}>
          <b>{p.nom}</b><small>{p.numero && `${p.numero} · `}<span className={p.qte <= 0 ? "manque" : undefined}>{libelleStock(p)}</span></small>
        </button>
      ))}
      {suggestions.length > MAX_SUGGESTIONS && <p>… et {suggestions.length - MAX_SUGGESTIONS} autres : tape un nom ou un numéro pour préciser.</p>}
    </div>
  );

  return (
    <div className="bon-ajout">
      <div className="rangee">
        <div ref={boite} className="choix">
          <button type="button" className={`bon-champ${piece ? " choisie" : ""}`} onClick={ouvrir} aria-expanded={ouvert}>
            <Icone nom="loupe" taille={16} /><span>{piece ? `${piece.nom} — ${libelleStock(piece)}` : libelle}</span>
          </button>
          {ouvert && !pleinEcran && <div className="bon-choix-piece">{champ}{liste}</div>}
          {surTout && createPortal(
            <div ref={panneau} role="dialog" aria-modal="true" aria-label="Choisir une pièce" className="bon-choix-piece plein" style={{ top: zoneVisible?.haut ?? 0, height: zoneVisible ? zoneVisible.hauteur : "100dvh" }}>
              <header><b>Choisir une pièce</b><button type="button" className="bon-lien" onClick={() => setOuvert(false)}>Fermer</button>{champ}</header>
              {liste}
            </div>,
            document.body
          )}
        </div>
        {piece ? <button type="button" className="bon-carre" onClick={vider} title="Choisir une autre pièce" aria-label="Retirer ce choix">✕</button>
          : <button type="button" className="bon-carre" onClick={() => setScanner(true)} title="Scanner une pièce" aria-label="Scanner une pièce"><Icone nom="camera" taille={17} /></button>}
        {scanner && <ScannerCodeBarres titre="Scanner une pièce pour ce bon" onDetecte={scanDetecte} onFermer={() => setScanner(false)} />}
      </div>
      {piece && (
        <div className="rangee suite">
          <label className="qte">Qté<input
            className="champ" type="number" {...attributsChampQte(enFraction)} value={qte}
            onChange={(e) => { setQte(e.target.value); setCommander(false); }} onBlur={() => setQte(String(qteSaisie))}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } }}
            aria-label={enFraction ? "Quantité (au dixième, ex. 0,5)" : "Quantité"} title={enFraction ? "Se vend en fraction : 0,5 pour la moitié" : undefined}
          /></label>
          {taches.length > 1 && (
            <label className="tache">Pour la tâche<select className="champ" value={cible} onChange={(e) => setTacheChoisie(e.target.value)}>
              {taches.map((t, i) => <option key={t.id} value={t.id}>{i + 1}. {t.nom}</option>)}
            </select></label>
          )}
          <button type="button" className="bon-bouton plein" onClick={ajouter} disabled={enCours}>{enCours ? "Un instant…" : "Ajouter"}</button>
        </div>
      )}
      {piece && commander && (
        <CommandeBo key={`${piece.id}-${qteSaisie}`} bonId={bonId} problemeId={cible} piece={piece} qte={qteSaisie} fournisseurs={fournisseurs} onAjoutee={ajoutee} onFermer={() => setCommander(false)} />
      )}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
      {confirmation && <p role="status" className="bon-succes">{confirmation}</p>}
    </div>
  );
}

// Pas assez en stock : commander ce qui manque chez un fournisseur, ou
// l'attendre d'une commande déjà en route, et le mettre au bon en B/O
function CommandeBo({ bonId, problemeId, piece, qte, fournisseurs, onAjoutee, onFermer }) {
  const enStock = arrondirQte(Math.max(0, Math.min(piece.qte, qte)));
  const manqueBon = arrondirQte(qte - enStock); // au dixième pour une pièce vendue en fraction
  const manque = Math.ceil(manqueBon - 1e-9); // unités entières chez le fournisseur : 0,3 qui manque → 1
  const [fournisseurId, setFournisseurId] = useState(() => [piece.fournisseurId, ...(piece.fournisseurs || []).map((f) => f.fournisseurId)]
    .find((id) => id && fournisseurs.some((f) => f.id === id)) || "");
  const [aCommander, setACommander] = useState(String(manque));
  const [enCommande, setEnCommande] = useState(null); // commandes ouvertes qui l'attendent déjà ; null : pas encore lues
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const qteCommande = parseInt(aCommander) || 0;
  const tropPeu = qteCommande < manque;
  const suffisante = enCommande?.some((c) => c.libre >= manqueBon);

  // Déjà en commande ailleurs ? La B/O peut attendre cette commande-là plutôt
  // que d'en commander une de plus
  useEffect(() => {
    let annule = false;
    appeler(`/api/bons/${bonId}/pieces/commander?pieceId=${encodeURIComponent(piece.id)}`, "GET").then(({ ok, data }) => { if (!annule) setEnCommande(ok ? data.commandes || [] : []); });
    return () => { annule = true; };
  }, [bonId, piece.id]);

  async function envoyer(choix, dire) {
    setErreur("");
    setEnCours(true);
    const res = await appeler(`/api/bons/${bonId}/pieces/commander`, "POST", { problemeId, pieceId: piece.id, qte, ...choix });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    onAjoutee(`${res.data.enStock > 0 ? `${formaterQte(res.data.enStock)} sortie(s) du stock, ` : ""}${formaterQte(res.data.aCommander)} en B/O : ${dire(res.data)}.`);
  }

  return (
    <div className="bon-bo">
      <p>
        <b>{piece.nom}</b> : {piece.qte <= 0 ? "aucune en stock" : `seulement ${formaterQte(piece.qte)} en stock`}. Il en manque <b>{formaterQte(manqueBon)}</b> : passer une commande et l&apos;ajouter au bon en <b>B/O</b> jusqu&apos;à réception ?
        {enStock > 0 && <> {enStock === 1 ? "Celle en stock sort" : `${enStock < 1 ? "Le" : "Les"} ${formaterQte(enStock)} en stock ${enStock < 1 ? "sort" : "sortent"}`} tout de suite.</>}
        <small>Elle compte dans le total du bon ; le bon se facture une fois la commande reçue.</small>
      </p>
      {enCommande === null && <small>Vérification des commandes en cours…</small>}
      {enCommande?.length > 0 && (
        <div className="deja">
          <p><b>Déjà en commande</b>{suffisante ? ", inutile d'en commander d'autres :" : ", mais pas assez de libres pour ce bon :"}</p>
          {enCommande.map((c) => (
            <div key={c.id}>
              <span>
                <Link href={`/secretaire/inventaire/commandes/${c.id}`}>{c.numero}</Link> · {c.fournisseur} · {STATUTS_COMMANDE[c.statut]?.label || c.statut}
                <small>{c.reste} à recevoir{c.reserve > 0 ? `, ${formaterQte(c.reserve)} déjà pour d'autres bons` : ""} : <b>{formaterQte(c.libre)}</b> libre{c.libre >= 2 ? "s" : ""}</small>
              </span>
              {c.libre >= manqueBon && <button type="button" className="bon-bouton" disabled={enCours} onClick={() => envoyer({ commandeId: c.id }, (d) => `la commande ${d.numero} est attendue, rien de plus commandé`)}>B/O sur {c.numero}</button>}
            </div>
          ))}
          {suffisante && <small>La pièce sort du stock à la réception de cette commande. Sinon, commande-en quand même ci-dessous.</small>}
        </div>
      )}
      {fournisseurs.length === 0 ? (
        <p>Aucun fournisseur au dossier : ajoute-le d&apos;abord dans <Link href="/gerant/fournisseurs">Fournisseurs</Link>.</p>
      ) : (
        <>
          <div className="rangee">
            <label>Quantité à commander<input className="champ" type="number" min={manque} max={999} value={aCommander} onChange={(e) => setACommander(e.target.value)} /></label>
            <label>Fournisseur<select className="champ" value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)}>
              <option value="">Choisir…</option>
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select></label>
          </div>
          <small className={tropPeu ? "bon-erreur" : undefined}>
            {tropPeu ? `Au moins ${manque} : c'est ce qui manque pour ce bon${manque !== manqueBon ? ` (${formaterQte(manqueBon)}, en unités entières)` : ""}.`
              : qteCommande > manqueBon ? `${formaterQte(manqueBon)} pour ce bon (B/O), ${formaterQte(qteCommande - manqueBon)} de plus entre(nt) en stock à la réception.`
              : "Tout pour ce bon (B/O)."}
          </small>
          <div className="bon-boutons">
            <button type="button" className="bon-bouton plein" disabled={enCours || !fournisseurId || tropPeu || qteCommande > 999} onClick={() => envoyer({ qteCommande: qteCommande || undefined, fournisseurId }, (d) => `${d.qteCommande} ajoutée(s) à la commande ${d.numero}`)}>
              <Icone nom="panier" taille={16} />Commander en B/O
            </button>
            <button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button>
          </div>
        </>
      )}
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
    </div>
  );
}
