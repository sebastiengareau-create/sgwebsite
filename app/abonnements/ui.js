"use client";

// Éléments communs aux écrans des abonnements. Les briques génériques
// (champs, formulaires, listes, appel à l'API) sont celles de la copropriété
// et de l'élevage ; le bandeau est celui des sections communes, aux couleurs
// de l'installation.

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Pastille } from "../components/StyleSection";
import {
  Formulaire, ChampsFormulaire, BoutonTexte, BoutonSupprimer, Vide, Recherche, CarteListe, Retour, valeursDe, champStyle, labelStyle,
  boutonPrincipal, grille2, Champ, Erreur, useApi, Onglets, Statistique, aujourdhui, champsAdresse, TitreGroupe,
} from "../copropriete/ui";
import ChampArgent from "../components/ChampArgent";
import { CLIENT } from "@/lib/client";
import { SURVEILLANCES } from "@/lib/parcCalculs";
import { ETATS_FACTURE, STATUTS_ABONNEMENT, trouver, etatFacture, montantLigne, arrondi, argent, lireMontant, noteFacturation } from "@/lib/abonnementsCalculs";

export {
  Formulaire, ChampsFormulaire, BoutonTexte, BoutonSupprimer, Vide, Recherche, CarteListe, Retour, valeursDe, champStyle, labelStyle,
  boutonPrincipal, grille2, Champ, Erreur, useApi, Onglets, Statistique, aujourdhui, champsAdresse, TitreGroupe,
};

export const lien = { color: "var(--accent)", fontWeight: 700 };
export const bouton = { padding: "9px 14px", borderRadius: 11, fontSize: 13.5, fontWeight: 700, cursor: "pointer" };
export const boutonContour = { ...bouton, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 };

// Note de facturation d'un abonnement (automatique ou manuelle, prochaine
// facture, avance d'un nouveau contrat) : sur sa carte et sa fiche
export function NoteFacturation({ abonnement, auto, aujourdhui, style }) {
  const n = noteFacturation(abonnement, auto, aujourdhui);
  if (!n) return null;
  return <span style={{ flexBasis: "100%", fontSize: 12, fontWeight: 700, color: n.couleur, ...style }}>{n.icone} {n.texte}</span>;
}

// Menu du module : une rangée qui défile au doigt sur un téléphone
export function NavAbo({ actif }) {
  const nav = useRef(null);
  useEffect(() => {
    const el = nav.current?.querySelector("[aria-current=page]");
    if (el && nav.current.scrollWidth > nav.current.clientWidth) nav.current.scrollLeft = el.offsetLeft - (nav.current.clientWidth - el.offsetWidth) / 2;
  }, [actif]);
  const liens = [
    { href: "/abonnements", label: "📊 Tableau de bord" },
    { href: "/abonnements/clients", label: "👥 Clients" },
    // Parc des installations : installation kontrolshop seulement
    CLIENT.parcInstallations && { href: "/abonnements/parc", label: "🛰️ Parc" },
    { href: "/abonnements/factures", label: "🧾 Factures" },
    { href: "/abonnements/documents", label: "📁 Documents" },
    { href: "/abonnements/depenses", label: "💸 Dépenses" },
    { href: "/abonnements/rentabilite", label: "📈 Rentabilité" },
    { href: "/abonnements/reglages", label: "⚙️ Réglages" },
    { href: "/abonnements/comptabilite", label: "📚 Comptabilité" },
  ].filter(Boolean);
  return (
    <nav ref={nav} className="nav-section" aria-label="Abonnements">
      {liens.map((l) => {
        const estActif = l.href === actif;
        return (
          <Link
            key={l.href} href={l.href} aria-current={estActif ? "page" : undefined}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
              fontSize: 13.5, fontWeight: 700, padding: "10px 12px", borderRadius: 10, textDecoration: "none",
              background: estActif ? "var(--fond-marque)" : "transparent", color: estActif ? "#fff" : "var(--text-muted)",
            }}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Section({ titre, children, droite, id, sousTitre }) {
  return (
    <div className="carte" id={id} style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <div>
          <h2 style={{ fontSize: 16, margin: 0 }}>{titre}</h2>
          {sousTitre && <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>{sousTitre}</div>}
        </div>
        {droite}
      </div>
      {children}
    </div>
  );
}

export function PastilleListe({ liste, code }) {
  const x = trouver(liste, code);
  if (!x) return null;
  return <Pastille couleur={x.couleur} fond={`${x.couleur}22`}>{x.label}</Pastille>;
}

export const PastilleEtat = ({ facture }) => <PastilleListe liste={ETATS_FACTURE} code={etatFacture(facture)} />;
export const PastilleStatut = ({ statut }) => <PastilleListe liste={STATUTS_ABONNEMENT} code={statut} />;
export const couleurEtat = (facture) => trouver(ETATS_FACTURE, etatFacture(facture))?.couleur || "var(--border)";

// « 2026-12-01 » (ou date) → « 1er déc. 2026 »
export function dateCourte(d) {
  if (!d) return "";
  const t = String(d).slice(0, 10);
  const [a, m, j] = t.split("-").map(Number);
  const mois = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."];
  return `${j === 1 ? "1er" : j} ${mois[m - 1]} ${a}`;
}

// Éditeur des lignes d'un forfait ou d'une facture :
// lignes [{ description, quantite, prixUnitaire }] (textes tels que saisis)
export function EditeurLignes({ lignes, onChange, suffixe = "", facteurTotal = 1 }) {
  const maj = (i, champ, v) => onChange(lignes.map((l, j) => (j === i ? { ...l, [champ]: v } : l)));
  const retirer = (i) => onChange(lignes.filter((_, j) => j !== i));
  const ajouter = () => onChange([...lignes, { description: "", quantite: "1", prixUnitaire: "" }]);
  const total = arrondi(lignes.reduce((s, l) => s + (Number.isNaN(montantDe(l)) ? 0 : montantDe(l)), 0) * facteurTotal);
  return (
    <div>
      <div style={{ display: "grid", gap: 8 }}>
        {lignes.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 64px 110px 28px", gap: 6, alignItems: "center" }}>
            <input value={l.description} onChange={(e) => maj(i, "description", e.target.value)} placeholder={i === 0 ? "Forfait de base" : "Option, utilisateur supplémentaire…"} style={{ ...champStyle, marginBottom: 0 }} aria-label="Description" />
            <input value={l.quantite} onChange={(e) => maj(i, "quantite", e.target.value)} inputMode="decimal" style={{ ...champStyle, marginBottom: 0, textAlign: "right" }} aria-label="Quantité" title="Quantité" />
            <ChampArgent value={l.prixUnitaire} onChange={(e) => maj(i, "prixUnitaire", e.target.value)} placeholder="0,00 $" style={{ ...champStyle, marginBottom: 0 }} aria-label="Prix" />
            <button type="button" onClick={() => retirer(i)} disabled={lignes.length === 1} title="Retirer la ligne" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", fontSize: 16, opacity: lignes.length === 1 ? 0.3 : 1 }}>✕</button>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 8, flexWrap: "wrap" }}>
        <BoutonTexte onClick={ajouter}>+ Ajouter une ligne</BoutonTexte>
        <div style={{ fontSize: 14 }}>Total : <strong style={{ fontVariantNumeric: "tabular-nums" }}>{argent(total)}</strong>{suffixe && <span style={{ color: "var(--text-muted)" }}> {suffixe}</span>}</div>
      </div>
    </div>
  );
}

function montantDe(l) {
  const q = l.quantite === "" ? 1 : lireMontant(l.quantite);
  const p = lireMontant(l.prixUnitaire);
  return montantLigne({ quantite: q, prixUnitaire: p });
}

// Lignes de l'éditeur → nombres, pour un aperçu
export const lireLignes = (lignes) => lignes.map((l) => ({ description: l.description, quantite: l.quantite === "" ? 1 : lireMontant(l.quantite) || 0, prixUnitaire: lireMontant(l.prixUnitaire) || 0 }));

// Lignes enregistrées → lignes de l'éditeur
export const lignesEditeur = (lignes) => (lignes?.length ? lignes.map((l) => ({ description: l.description, quantite: String(l.quantite).replace(".", ","), prixUnitaire: Number(l.prixUnitaire).toFixed(2) })) : [{ description: "", quantite: "1", prixUnitaire: "" }]);

// Message de succès discret
export function Succes({ texte }) {
  return texte ? <p style={{ color: "var(--success)", fontSize: 13, fontWeight: 700, margin: "0 0 8px" }}>{texte}</p> : null;
}

// Petit tableau de chiffres [libellé, valeur]
export function Details({ paires }) {
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {paires.filter(([, v]) => v != null && v !== "" && v !== false).map(([l, v]) => (
        <div key={l} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}>
          <span style={{ color: "var(--text-muted)" }}>{l}</span>
          <span style={{ fontWeight: 700, textAlign: "right" }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

// Coordonnées d'un client (fiche Client commune à l'appli)
export const CHAMPS_CLIENT = [
  { nom: "nom", label: "Nom de l'entreprise ou du client", pleineLargeur: true },
  { nom: "courriel", label: "Courriel", typeHtml: "email" },
  { nom: "telephone", label: "Téléphone", typeHtml: "tel" },
  ...champsAdresse(),
];

// Où roule l'installation du client (fiche du client)
export const CHAMPS_INSTALLATION = [
  { nom: "projetRailway", label: "Projet Railway", placeholder: "Nom du projet, ou son lien https://railway.com/project/…", pleineLargeur: true },
  { nom: "adresseRailway", label: "Adresse Railway", placeholder: "https://….up.railway.app", pleineLargeur: true },
  { nom: "adresseRailway2", label: "Adresse Railway 2", placeholder: "https://….up.railway.app", pleineLargeur: true },
  { nom: "logiciel", label: "Logiciel", placeholder: "ex. kontrolshop Immobilier — service Railway", pleineLargeur: true },
  { nom: "baseDonnees", label: "Base de données", placeholder: "ex. Postgres — nom de la base (sans mot de passe)", pleineLargeur: true },
];

// Avec le parc des installations : la branche Git que son projet Railway
// déploie et la fréquence de vérification de son appli
export const CHAMPS_SUIVI = [
  { nom: "branche", label: "Branche Git", placeholder: "client/vr-premium — vide : celle que son appli dit rouler" },
  { nom: "surveillance", label: "Vérifier son appli", type: "choix", options: SURVEILLANCES },
];

export { Link };
