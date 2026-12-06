"use client";

import Link from "next/link";
import { Icone } from "./StyleSection";

// Liste des liens du menu, regroupés par thème — partagée par le menu de
// gauche (ordinateur) et le menu hamburger (cellulaire), pour qu'ils soient
// toujours identiques. Chaque lien porte son groupe et son icône (voir
// EnTete.js) ; un groupe sans lien permis n'apparaît pas.
export const ORDRE_GROUPES = ["Accueil", "Équipe", "Opérations", "Achats et stock", "Finances", "Configuration"];

// Couleur des tuiles d'icône de chaque groupe ; l'Accueil prend celle de la
// déclinaison (--marque, posée par EnTete.js). Un lien peut avoir la sienne
// (couleur), ex. Administrateur.
export const COULEURS_GROUPES = {
  Accueil: "var(--marque, #e07338)",
  "Équipe": "#3b82f6",
  "Opérations": "#f59e0b",
  "Achats et stock": "#10b981",
  Finances: "#8b5cf6",
  Configuration: "#64748b",
};
export const couleurLien = (l) => l?.couleur || COULEURS_GROUPES[l?.groupe || "Accueil"] || COULEURS_GROUPES.Accueil;

// Icône sur sa tuile de couleur
export function TuileMenu({ lien, taille = 26 }) {
  return (
    <span className="menu-tuile" style={{ "--tuile": couleurLien(lien), width: taille, height: taille, borderRadius: Math.round(taille / 3.1) }}>
      <Icone nom={lien.icone} taille={Math.round(taille * 0.55)} couleur="#fff" />
    </span>
  );
}

// Lien actif = le plus long préfixe correspondant (ex. /secretaire/clients
// plutôt que /secretaire quand on est sur la fiche d'un client)
// Pages hors du menu rattachées à leur section (ex. un bon : /bons/…)
const RATTACHEES = [["/bons/", "/secretaire"]];
// Pages rangées sous l'adresse d'une autre section, qui appartiennent à
// celle-ci (même accès, « Retour aux … ») : elles l'allument, avant le préfixe
// de leur adresse — les comptes à payer sont aux Fournisseurs, pas à la
// Comptabilité. Seulement si ce lien est au menu.
const APPARTIENNENT = [["/gerant/comptabilite/comptes-a-payer", "/gerant/fournisseurs"]];

export function lienActif(liens, pathname) {
  const section = APPARTIENNENT.find(([prefixe]) => pathname === prefixe || pathname.startsWith(`${prefixe}/`))?.[1];
  if (section && liens.some((l) => l.href === section)) return section;
  const direct = liens
    .filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  if (direct) return direct;
  const parent = RATTACHEES.find(([prefixe]) => pathname.startsWith(prefixe))?.[1];
  return liens.some((l) => l.href === parent) ? parent : undefined;
}

export default function MenuNavigation({ liens, actif, onNaviguer }) {
  const groupes = ORDRE_GROUPES
    .map((g) => ({ titre: g, liens: liens.filter((l) => (l.groupe || "Accueil") === g) }))
    .filter((g) => g.liens.length > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {groupes.map((g) => (
        <div key={g.titre} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div className="menu-groupe" style={{ "--tuile": COULEURS_GROUPES[g.titre] }}>
            {g.titre}
          </div>
          {g.liens.map((l) => {
            const estActif = l.href === actif;
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={onNaviguer}
                aria-current={estActif ? "page" : undefined}
                className={`menu-lien${estActif ? " actif" : ""}${l.accent ? " accentue" : ""}`}
              >
                <TuileMenu lien={l} />
                <span style={{ flex: 1, minWidth: 0 }}>{l.label}</span>
                {l.badge > 0 && (
                  <span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 999, background: "var(--danger)", color: "#fff", fontSize: 11.5, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box", boxShadow: estActif ? "0 0 0 2px rgba(255,255,255,0.7)" : "none" }}>
                    {l.badge > 99 ? "99+" : l.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// Carte du bas : la personne connectée et le bouton de déconnexion
// (un clic sur la personne ouvre Mon compte : clés d'accès)
export function CarteUtilisateur({ nom, role, onDeconnexion, version, onNaviguer }) {
  return (
    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 8px" }}>
        <Link href="/mon-compte" onClick={onNaviguer} title="Mon compte — clés d'accès" style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, color: "inherit", textDecoration: "none" }}>
          <span className="avatar-marque" style={{ flexShrink: 0, width: 36, height: 36, fontSize: 15 }}>
            {(nom || "?").charAt(0).toUpperCase()}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nom}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{role} · Mon compte</span>
          </span>
        </Link>
        <button
          onClick={onDeconnexion}
          aria-label="Déconnexion" title="Déconnexion"
          style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--danger)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
        >
          <Icone nom="sortie" taille={18} />
        </button>
      </div>
      {version && <div style={{ fontSize: 10.5, color: "var(--text-muted)", padding: "8px 12px 0", fontFamily: "monospace" }}>{version}</div>}
    </div>
  );
}
