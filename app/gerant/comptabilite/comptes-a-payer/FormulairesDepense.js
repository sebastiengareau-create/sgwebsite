"use client";

// Formulaires d'une dépense : nouvelle (ComptesAPayerClient.js) et correction
// (ApercuDepense.js et la fiche). Un poste et un montant par ligne ; une ligne
// peut recevoir une pièce dans l'inventaire.

import { useEffect, useRef, useState } from "react";
import { MAX_FICHIERS } from "@/lib/comptesAPayerVisuel";
import { CONDITIONS_PAIEMENT, ajouterJours } from "@/lib/echeance";
import { argent } from "@/lib/format";
import { allegerPhoto } from "@/lib/images";
import { formaterQte } from "@/lib/quantites";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { useChoixPhoto } from "../../../components/ChoixPhoto";
import { BoutonPlein, Icone, TitrePanneau, stylePanneau } from "../../../components/StyleSection";
import { Vignette, joindreFichiers } from "./FichiersDepense";

export function FormulaireEditionDepense({ depense, fournisseurs, categories, tpsTaux, tvqTaux, onTermine, onAnnuler }) {
  const [fournisseurId, setFournisseurId] = useState(depense.fournisseurId);
  const [description, setDescription] = useState(depense.description);
  const [lignes, setLignes] = useState(
    depense.lignes.map((l) => ({
      categorieDepenseId: l.categorieDepenseId, montant: String(l.montant), description: l.description || "",
      pieceId: l.pieceId || null, qteRecue: l.qteRecue || "",
    }))
  );
  const [tpsPayee, setTpsPayee] = useState(String(depense.tpsPayee || 0));
  const [tvqPayee, setTvqPayee] = useState(String(depense.tvqPayee || 0));
  const [dateFacture, setDateFacture] = useState(new Date(depense.dateFacture).toISOString().slice(0, 10));
  const [dateEcheance, setDateEcheance] = useState(depense.dateEcheance ? new Date(depense.dateEcheance).toISOString().slice(0, 10) : "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const sousTotal = lignes.reduce((s, l) => s + (Number(l.montant) || 0), 0);
  const grandTotal = sousTotal + (Number(tpsPayee) || 0) + (Number(tvqPayee) || 0);

  function modifierLigne(index, champ, valeur) {
    setLignes((prev) => prev.map((l, i) => (i === index ? { ...l, [champ]: valeur } : l)));
  }
  function ajouterLigne() {
    setLignes((prev) => [...prev, { categorieDepenseId: categories[0]?.id || "", montant: "", description: "" }]);
  }
  function retirerLigne(index) {
    setLignes((prev) => prev.filter((_, i) => i !== index));
  }

  async function sauvegarder() {
    setErreur("");
    const manquants = [];
    if (!description.trim()) manquants.push("Description");
    if (lignes.length === 0 || lignes.some((l) => !l.categorieDepenseId || !l.montant || Number(l.montant) <= 0)) {
      manquants.push("Poste et montant de chaque ligne");
    }
    if (manquants.length > 0) {
      setErreur(`Champ(s) manquant(s) : ${manquants.join(", ")}.`);
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/depenses/${depense.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fournisseurId, description, lignes, tpsPayee, tvqPayee, dateFacture, dateEcheance }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    onTermine();
  }

  return (
    <div className="correction-depense" style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} aria-label="Fournisseur" style={{ ...champStyle, marginBottom: 0 }}>
        {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
      </select>
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" aria-label="Description" style={{ ...champStyle, marginBottom: 0 }} />

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {lignes.map((l, i) => (
          <LigneDepenseInput
            key={i} ligne={l} index={i} categories={categories}
            onChange={modifierLigne} onRetirer={retirerLigne} peutRetirer={lignes.length > 1}
          />
        ))}
        <button type="button" onClick={ajouterLigne} style={boutonPointille}>
          + Ajouter une ligne (autre poste)
        </button>
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Date de la facture</label>
          <input type="date" max="9999-12-31" value={dateFacture} onChange={(e) => setDateFacture(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Échéance (optionnel)</label>
          <input type="date" max="9999-12-31" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={() => { setTpsPayee((sousTotal * (tpsTaux / 100)).toFixed(2)); setTvqPayee((sousTotal * (tvqTaux / 100)).toFixed(2)); }}
          style={{ fontSize: 12, color: "var(--marque, var(--accent))", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
        >
          Calculer les taxes à partir des lignes
        </button>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <label style={{ ...labelStyle, flex: 1 }}>TPS payée<input type="number" min={0} step="0.01" value={tpsPayee} onChange={(e) => setTpsPayee(e.target.value)} style={{ ...champStyle, margin: "3px 0 0" }} /></label>
        <label style={{ ...labelStyle, flex: 1 }}>TVQ payée<input type="number" min={0} step="0.01" value={tvqPayee} onChange={(e) => setTvqPayee(e.target.value)} style={{ ...champStyle, margin: "3px 0 0" }} /></label>
      </div>
      <Total montant={grandTotal} />
      {depense.statut === "PAYEE" && (
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
          Déjà payée — l'écriture de paiement sera ajustée automatiquement si le montant change.
        </p>
      )}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12.5, margin: 0 }}>{erreur}</p>}
      <div className="valider-depense">
        <button type="button" onClick={sauvegarder} disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer la correction"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </div>
  );
}

function LigneDepenseInput({ ligne, index, categories, onChange, onRetirer, peutRetirer, pieces, categorieInventaireId, onNouvellePiece }) {
  const pieceLiee = !!ligne.pieceId;
  const [creationPieceEnCours, setCreationPieceEnCours] = useState(false);
  const [nouvelleNom, setNouvelleNom] = useState("");
  const [nouveauNumero, setNouveauNumero] = useState("");
  const [nouveauPrix, setNouveauPrix] = useState("");
  const [erreurNouvellePiece, setErreurNouvellePiece] = useState("");
  const [creationEnCours, setCreationEnCours] = useState(false);

  // Une ligne liée à une pièce débite toujours l'actif Inventaire (1200), peu
  // importe le poste de dépense normalement choisi — ce n'est pas une charge
  // tant que la pièce n'est pas vendue (voir lib/comptabilite.js).
  function choisirPiece(valeur) {
    if (valeur === "__nouvelle__") {
      setCreationPieceEnCours(true);
      return;
    }
    onChange(index, "pieceId", valeur || null);
    onChange(index, "categorieDepenseId", valeur ? categorieInventaireId : (categories[0]?.id || ""));
  }

  async function creerNouvellePiece() {
    setErreurNouvellePiece("");
    if (!nouvelleNom.trim() || !nouveauNumero.trim() || !nouveauPrix) {
      setErreurNouvellePiece("Nom, numéro et prix de vente sont requis.");
      return;
    }
    setCreationEnCours(true);
    const res = await fetch("/api/inventaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nouvelleNom, numero: nouveauNumero, prix: nouveauPrix, qte: 0 }),
    });
    setCreationEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurNouvellePiece(data.erreur || "Erreur lors de la création.");
      return;
    }
    const piece = await res.json();
    onNouvellePiece(piece);
    choisirPiece(piece.id);
    setCreationPieceEnCours(false);
    setNouvelleNom(""); setNouveauNumero(""); setNouveauPrix("");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div className="ligne-poste">
        {pieceLiee ? (
          <div style={{ ...champStyle, marginBottom: 0, display: "flex", alignItems: "center", color: "var(--text-muted)", fontSize: 12 }}>
            📦 Inventaire de pièces (actif)
          </div>
        ) : (
          <select value={ligne.categorieDepenseId} onChange={(e) => onChange(index, "categorieDepenseId", e.target.value)} aria-label="Poste de dépense" style={{ ...champStyle, marginBottom: 0 }}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.compteDepenseNumero} — {c.nom}</option>)}
          </select>
        )}
        <input
          placeholder="Note (optionnel)" value={ligne.description}
          onChange={(e) => onChange(index, "description", e.target.value)}
          style={{ ...champStyle, marginBottom: 0 }}
        />
        <input
          type="number" min={0} step="0.01" placeholder="Montant"
          value={ligne.montant} onChange={(e) => onChange(index, "montant", e.target.value)}
          style={{ ...champStyle, marginBottom: 0 }}
        />
        {peutRetirer && (
          <button type="button" onClick={() => onRetirer(index)} aria-label="Retirer cette ligne">✕</button>
        )}
      </div>
      {pieces && !creationPieceEnCours && (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select
            value={ligne.pieceId || ""}
            onChange={(e) => choisirPiece(e.target.value)}
            style={{ ...champStyle, marginBottom: 0, flex: 1.2, fontSize: 12.5, color: "var(--text-muted)" }}
          >
            <option value="">— pas de réception d'inventaire —</option>
            {pieces.map((p) => <option key={p.id} value={p.id}>{p.nom} ({p.numero}) — {formaterQte(p.qte)} en stock</option>)}
            <option value="__nouvelle__">+ Créer une nouvelle pièce…</option>
          </select>
          {ligne.pieceId && (
            <input
              type="number" min={1} step="1" placeholder="Qté reçue"
              value={ligne.qteRecue || ""} onChange={(e) => onChange(index, "qteRecue", e.target.value)}
              style={{ ...champStyle, marginBottom: 0, width: 90, fontSize: 12.5 }}
            />
          )}
        </div>
      )}
      {creationPieceEnCours && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "var(--bg)", borderRadius: 6, padding: 8 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            📦 Nouvel article — ajouté au stock à 0, puis reçu avec la quantité ci-dessous une fois créé.
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input placeholder="Nom de la pièce" value={nouvelleNom} onChange={(e) => setNouvelleNom(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1.4, fontSize: 12.5 }} />
            <input placeholder="Numéro" value={nouveauNumero} onChange={(e) => setNouveauNumero(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1, fontSize: 12.5 }} />
            <input type="number" min={0} step="0.01" placeholder="Prix de vente" value={nouveauPrix} onChange={(e) => setNouveauPrix(e.target.value)} style={{ ...champStyle, marginBottom: 0, width: 90, fontSize: 12.5 }} />
          </div>
          {erreurNouvellePiece && <p style={{ color: "var(--danger)", fontSize: 12, margin: 0 }}>{erreurNouvellePiece}</p>}
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" onClick={creerNouvellePiece} disabled={creationEnCours} style={{ fontSize: 12, fontWeight: 700, color: "var(--marque, var(--accent))", background: "none", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
              {creationEnCours ? "…" : "✓ Créer et lier"}
            </button>
            <button type="button" onClick={() => setCreationPieceEnCours(false)} style={{ fontSize: 12, color: "var(--text-muted)", background: "none", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {!pieces && pieceLiee && (
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
          📦 Réception déjà appliquée à l'inventaire ({ligne.qteRecue} unité{ligne.qteRecue > 1 ? "s" : ""}) — non modifiable ici.
        </div>
      )}
    </div>
  );
}

// Nouvelle dépense. fichiersInitiaux : la photo ou le PDF choisi dans le
// bandeau (« Photo d'une facture »), lu tout de suite si la lecture automatique
// est configurée ; les fichiers sont gardés avec la dépense une fois
// enregistrée. onCree(depense, avis) : avis s'ils n'ont pas pu l'être
export function FormulaireDepense({ fournisseurs, categoriesInitiales, pieces, categorieInventaireId, tpsTaux, tvqTaux, fournisseurInitial, lectureFacture, fichiersInitiaux = [], onCree, onAnnuler, onCategorieCreee }) {
  const [categories, setCategories] = useState(categoriesInitiales);
  const [piecesDisponibles, setPiecesDisponibles] = useState(pieces);
  const [fournisseurId, setFournisseurId] = useState(fournisseurs.some((f) => f.id === fournisseurInitial) ? fournisseurInitial : fournisseurs.length === 1 ? fournisseurs[0].id : "");
  const [description, setDescription] = useState("");
  const [lignes, setLignes] = useState([{ categorieDepenseId: categoriesInitiales[0]?.id || "", montant: "", description: "", pieceId: null, qteRecue: "" }]);
  const [tpsPayee, setTpsPayee] = useState("");
  const [tvqPayee, setTvqPayee] = useState("");
  const [dateFacture, setDateFacture] = useState(dateAujourdhuiQuebec());
  // Échéance : Net 30 par défaut (le plus courant) — alimente les alertes
  // « en retard » / « à payer cette semaine » du tableau de bord.
  const [condition, setCondition] = useState("30");
  const [dateEcheancePrecise, setDateEcheancePrecise] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  // Photo ou PDF de la facture : gardé avec la dépense
  const [fichiers, setFichiers] = useState([]);
  const choix = useChoixPhoto(recevoirFichiers, { multiple: true, pdf: true });
  async function recevoirFichiers(recus) {
    const legers = await Promise.all(recus.map(allegerPhoto));
    const premiere = fichiers.length === 0;
    setFichiers((prev) => [...prev, ...legers].slice(0, MAX_FICHIERS));
    if (premiere && lectureFacture) lireFichierFacture(legers[0]);
  }
  const initiauxRecus = useRef(false);
  useEffect(() => {
    if (initiauxRecus.current || !fichiersInitiaux.length) return;
    initiauxRecus.current = true;
    recevoirFichiers(fichiersInitiaux);
  }); // une seule fois : ceux du bandeau

  // Lecture automatique de la première page — lib/lectureFacture.js : remplit
  // le formulaire, à vérifier avant d'enregistrer
  const [lecture, setLecture] = useState(null); // null | { enCours } | { erreur } | { avertissements }
  async function lireFichierFacture(fichier) {
    setErreur("");
    setLecture({ enCours: true });
    const envoi = new FormData();
    envoi.append("fichier", fichier);
    if (categories[0]?.id) envoi.append("categorieDefautId", lignes[0]?.categorieDepenseId || categories[0].id);
    const res = await fetch("/api/depenses/lire-facture", { method: "POST", body: envoi }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data) return setLecture({ erreur: data?.erreur || "La lecture a échoué. Réessaie, ou entre la facture à la main." });
    if (data.fournisseurId) setFournisseurId(data.fournisseurId);
    if (data.description) setDescription(data.description);
    if (data.lignes.length > 0) setLignes(data.lignes.map((l) => ({ ...l, pieceId: null, qteRecue: "" })));
    setTpsPayee(data.tpsPayee);
    setTvqPayee(data.tvqPayee);
    if (data.dateFacture) setDateFacture(data.dateFacture);
    if (data.dateEcheance) {
      setCondition("DATE");
      setDateEcheancePrecise(data.dateEcheance);
    }
    setLecture({ avertissements: data.avertissements });
  }

  const joursCondition = CONDITIONS_PAIEMENT.find((c) => c.valeur === condition)?.jours;
  const dateEcheance = condition === "DATE" ? dateEcheancePrecise : joursCondition != null && dateFacture ? ajouterJours(dateFacture, joursCondition) : "";

  const sousTotal = lignes.reduce((s, l) => s + (Number(l.montant) || 0), 0);
  const grandTotal = sousTotal + (Number(tpsPayee) || 0) + (Number(tvqPayee) || 0);

  function modifierLigne(index, champ, valeur) {
    setLignes((prev) => prev.map((l, i) => (i === index ? { ...l, [champ]: valeur } : l)));
  }
  function ajouterLigne() {
    setLignes((prev) => [...prev, { categorieDepenseId: categories[0]?.id || "", montant: "", description: "", pieceId: null, qteRecue: "" }]);
  }
  function retirerLigne(index) {
    setLignes((prev) => prev.filter((_, i) => i !== index));
  }
  function ajouterNouvellePiece(piece) {
    setPiecesDisponibles((prev) => [...prev, piece].sort((a, b) => a.nom.localeCompare(b.nom)));
  }
  function calculerTaxesAutomatiquement() {
    if (!sousTotal) return;
    setTpsPayee((sousTotal * (tpsTaux / 100)).toFixed(2));
    setTvqPayee((sousTotal * (tvqTaux / 100)).toFixed(2));
  }

  const [afficherNouveauPoste, setAfficherNouveauPoste] = useState(false);
  const [nomNouveauPoste, setNomNouveauPoste] = useState("");
  const [creationPosteEnCours, setCreationPosteEnCours] = useState(false);

  async function creerPoste() {
    if (!nomNouveauPoste.trim()) return;
    setCreationPosteEnCours(true);
    setErreur("");
    const res = await fetch("/api/comptabilite/categories-depense", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nomNouveauPoste, nomNouveauCompte: nomNouveauPoste }),
    });
    setCreationPosteEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la création du poste.");
      return;
    }
    const nouveauPoste = await res.json();
    setCategories((prev) => [...prev, nouveauPoste]);
    setNomNouveauPoste("");
    setAfficherNouveauPoste(false);
    onCategorieCreee(); // rafraîchit la vraie liste côté serveur, pour que ça reste après réouverture
  }

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    const manquants = [];
    if (!fournisseurId) manquants.push("Fournisseur");
    if (!description.trim()) manquants.push("Description");
    if (lignes.length === 0 || lignes.some((l) => !l.categorieDepenseId || !l.montant || Number(l.montant) <= 0)) {
      manquants.push("Poste et montant de chaque ligne");
    }
    if (lignes.some((l) => l.pieceId && !(Number(l.qteRecue) > 0))) {
      manquants.push("Quantité reçue pour chaque ligne liée à une pièce");
    }
    if (manquants.length > 0) {
      setErreur(`Champ(s) manquant(s) : ${manquants.join(", ")}.`);
      return;
    }
    setEnCours(true);
    const res = await fetch("/api/depenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fournisseurId, description, lignes, tpsPayee, tvqPayee, dateFacture, dateEcheance }),
    }).catch(() => null);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) || {};
      setEnCours(false);
      setErreur(data.erreur || "Erreur.");
      return;
    }
    const depense = await res.json();
    const refus = fichiers.length ? await joindreFichiers(depense.id, fichiers) : null;
    onCree({ ...depense, fournisseur: { nom: fournisseurs.find((f) => f.id === fournisseurId)?.nom || "" } }, refus && `La photo n'a pas été gardée. ${refus}`);
  }

  if (fournisseurs.length === 0) {
    return (
      <div style={stylePanneau}>
        <TitrePanneau icone="presse" titre="Nouvelle dépense" sousTitre="Ajoute d'abord le fournisseur qui t'envoie la facture." />
        <BoutonPlein href="/gerant/fournisseurs" icone="plus">Ajouter un fournisseur</BoutonPlein>
      </div>
    );
  }

  return (
    <form onSubmit={creer} style={stylePanneau}>
      <TitrePanneau icone="presse" titre="Nouvelle dépense" sousTitre="Facture d'un fournisseur, répartie sur un ou plusieurs postes." />
      <div className="jointes" style={{ margin: "0 0 12px" }}>
        {fichiers.map((f, i) => <PageChoisie key={`${f.name}-${f.lastModified}-${i}`} fichier={f} onRetirer={() => { setFichiers((prev) => prev.filter((x) => x !== f)); if (fichiers.length === 1) setLecture(null); }} />)}
        {fichiers.length < MAX_FICHIERS && (
          <button type="button" className={`ajouter${fichiers.length ? "" : " seul"}`} onClick={choix.ouvrir}>
            <Icone nom={fichiers.length ? "plus" : "camera"} taille={18} />
            {fichiers.length ? "Autre page" : lectureFacture ? "Remplir avec la photo ou le PDF de la facture" : "Joindre la photo ou le PDF de la facture"}
          </button>
        )}
        {choix.element}
      </div>
      {lecture?.enCours && <p role="status" style={{ fontSize: 13, margin: "-4px 0 12px" }}>Lecture de la facture…</p>}
      {lecture?.erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, margin: "-4px 0 12px" }}>{lecture.erreur} La photo sera gardée quand même.</p>}
      {lecture?.avertissements && (
        <div role="status" style={{ margin: "-2px 0 12px", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--accent)", background: "rgba(232,163,61,0.12)", fontSize: 12.5 }}>
          <strong>Facture lue — vérifie chaque champ avant d&apos;enregistrer.</strong>
          {lecture.avertissements.map((a) => <div key={a} style={{ marginTop: 4 }}>⚠️ {a}</div>)}
        </div>
      )}
      <label style={labelStyle}>Fournisseur</label>
      <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} style={champStyle}>
        <option value="" disabled>Choisis le fournisseur…</option>
        {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
      </select>

      <label style={labelStyle}>Description de la facture</label>
      <input placeholder="Ex : Facture #1234" value={description} onChange={(e) => setDescription(e.target.value)} style={champStyle} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Postes de dépenses — un même fournisseur peut être fractionné sur plusieurs postes</label>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 6 }}>
        {lignes.map((l, i) => (
          <LigneDepenseInput
            key={i} ligne={l} index={i} categories={categories} pieces={piecesDisponibles} categorieInventaireId={categorieInventaireId}
            onChange={modifierLigne} onRetirer={retirerLigne} peutRetirer={lignes.length > 1} onNouvellePiece={ajouterNouvellePiece}
          />
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
        <button type="button" onClick={ajouterLigne} style={boutonPointille}>
          + Ajouter une ligne
        </button>
        <button type="button" onClick={() => setAfficherNouveauPoste((v) => !v)} style={boutonPointille}>
          {afficherNouveauPoste ? "Annuler le poste" : "+ Nouveau poste"}
        </button>
      </div>
      {afficherNouveauPoste && (
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <input placeholder="Nom du nouveau poste" value={nomNouveauPoste} onChange={(e) => setNomNouveauPoste(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1 }} />
            <button type="button" onClick={creerPoste} disabled={creationPosteEnCours} style={{ fontSize: 12, fontWeight: 700, color: "var(--marque, var(--accent))", background: "none", border: "1px solid var(--border)", padding: "0 10px", borderRadius: 6, cursor: "pointer" }}>
              {creationPosteEnCours ? "…" : "✓ Créer"}
            </button>
          </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Date de la facture</label>
          <input type="date" max="9999-12-31" value={dateFacture} onChange={(e) => setDateFacture(e.target.value)} style={champStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Conditions de paiement</label>
          <select value={condition} onChange={(e) => setCondition(e.target.value)} style={champStyle}>
            {CONDITIONS_PAIEMENT.map((c) => <option key={c.valeur} value={c.valeur}>{c.label}</option>)}
          </select>
        </div>
      </div>
      {condition === "DATE" ? (
        <>
          <label style={labelStyle}>Date d'échéance</label>
          <input type="date" max="9999-12-31" value={dateEcheancePrecise} onChange={(e) => setDateEcheancePrecise(e.target.value)} style={champStyle} />
        </>
      ) : dateEcheance && (
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "-4px 0 8px" }}>Échéance : {dateEcheance}</p>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Taxes payées (optionnel — récupérables)</label>
        <button type="button" onClick={calculerTaxesAutomatiquement} style={{ fontSize: 12, color: "var(--marque, var(--accent))", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
          Calculer à partir des lignes
        </button>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <input type="number" min={0} step="0.01" placeholder={`TPS (${tpsTaux}%)`} value={tpsPayee} onChange={(e) => setTpsPayee(e.target.value)} style={champStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <input type="number" min={0} step="0.01" placeholder={`TVQ (${tvqTaux}%)`} value={tvqPayee} onChange={(e) => setTvqPayee(e.target.value)} style={champStyle} />
        </div>
      </div>
      <Total montant={grandTotal} />
      {erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, fontWeight: 600 }}>{erreur}</p>}
      <div className="valider-depense">
        <button type="submit" disabled={enCours || !!lecture?.enCours}>{enCours ? "Enregistrement…" : "Enregistrer la dépense"}</button>
        <button type="button" onClick={onAnnuler}>Annuler</button>
      </div>
    </form>
  );
}

const Total = ({ montant }) => <div className="total-depense"><span>Total dû au fournisseur</span><b>{argent(montant)}</b></div>;

// Une page choisie, pas encore enregistrée
function PageChoisie({ fichier, onRetirer }) {
  const [lien, setLien] = useState(null);
  useEffect(() => {
    if (!fichier.type.startsWith("image/")) return;
    const adresse = URL.createObjectURL(fichier);
    setLien(adresse);
    return () => URL.revokeObjectURL(adresse);
  }, [fichier]);
  return (
    <span className="page">
      <Vignette src={lien} nom={fichier.name} />
      <button type="button" onClick={onRetirer} aria-label={`Retirer ${fichier.name}`}>✕</button>
    </span>
  );
}

export const champStyle = {
  width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, marginBottom: 8, boxSizing: "border-box",
};
const boutonPointille = {
  padding: "9px 8px", borderRadius: 10, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
  color: "var(--text-muted)", background: "none", border: "1.5px dashed color-mix(in srgb, var(--marque, var(--accent)) 55%, var(--border))",
};
const labelStyle = { fontSize: 12, color: "var(--text-muted)", display: "block", marginBottom: 3 };
