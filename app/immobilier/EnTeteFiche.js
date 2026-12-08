"use client";

// En-tête illustré des fiches de l'Immobilier (logement, bail, locataire) :
// la façade de l'immeuble sous le ciel du moment, une fenêtre par logement de
// la couleur de son état, celle de la fiche marquée d'un 📍 ; titre, phrase,
// puces et boutons d'action. Données : facadeImmeubles (lib/immobilierFacade.js).

import Link from "next/link";
import HeroRue from "../components/HeroRue";
import { infosLogements } from "./CartesImmeubles";
import { argent } from "@/lib/immobilierCalculs";
import { lienTexto } from "@/lib/textos";

// facade : { visuel, immeubles, comptes } ; vous : logements à marquer d'un 📍
export default function EnTeteFiche({ facade, vous = [], badge, titre, phrase, puces = [], actions = [] }) {
  const infos = infosLogements(facade.immeubles, facade.comptes);
  for (const id of vous) if (infos[id]) infos[id] = { ...infos[id], vous: true };
  return (
    <div style={{ margin: "10px 0 14px" }}>
      <HeroRue
        visuel={facade.visuel} badge={badge} titre={titre} phrase={phrase} puces={puces}
        immeubles={facade.immeubles} infos={infos} hrefDe={(i) => `/immobilier/immeubles/${i.id}`}
      >
        {actions.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            {actions.filter(Boolean).map((a, i) => <BoutonHero key={a.label} {...a} principal={a.principal ?? i === 0} />)}
          </div>
        )}
      </HeroRue>
    </div>
  );
}

const styleBouton = { display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, border: "none", fontSize: 13, fontWeight: 800, cursor: "pointer", textDecoration: "none", fontFamily: "inherit", textShadow: "none", boxShadow: "0 2px 8px rgba(10,5,30,0.18)" };

// { label, href | onClick, principal (blanc plein), alerte (texte rouge),
// externe, nouvelOnglet }
function BoutonHero({ label, href, onClick, principal, alerte, externe, nouvelOnglet }) {
  const style = principal
    ? { ...styleBouton, background: "#fff", color: alerte ? "#b3261e" : "var(--immo-fort)" }
    : { ...styleBouton, background: "rgba(255,255,255,0.16)", color: "#fff", border: "1px solid rgba(255,255,255,0.35)" };
  if (onClick) return <button type="button" onClick={onClick} style={style}>{label}</button>;
  if (nouvelOnglet) return <a href={href} target="_blank" rel="noopener noreferrer" style={style}>{label}</a>;
  if (externe) return <a href={href} style={style}>{label}</a>;
  return <Link href={href} style={style}>{label}</Link>;
}

// État du compte d'un bail en une phrase : en retard, à recevoir, crédit, à jour
export function phraseCompte(compte) {
  const solde = compte?.solde ?? 0;
  if ((compte?.enRetard || 0) > 0.005) return `${argent(compte.enRetard)} en retard depuis ${compte.joursRetard} jour${compte.joursRetard > 1 ? "s" : ""}${solde - compte.enRetard > 0.005 ? ` (solde ${argent(solde)})` : ""}`;
  if (solde > 0.005) return `${argent(solde)} à recevoir, pas encore échu`;
  if (solde < -0.005) return `crédit de ${argent(-solde)} au compte`;
  return "compte à jour";
}

// Boutons Appeler, Texto, Écrire vers des personnes (le premier numéro et
// tous les courriels)
export function actionsContact(personnes = []) {
  const tel = personnes.find((p) => p.telephone)?.telephone;
  const courriels = personnes.map((p) => p.courriel).filter(Boolean);
  return [
    tel && { label: "📞 Appeler", href: `tel:${tel.replace(/[^\d+]/g, "")}`, externe: true },
    tel && lienTexto(tel, "") && { label: "💬 Texto", href: lienTexto(tel, ""), externe: true },
    courriels.length > 0 && { label: "✉️ Écrire", href: `mailto:${courriels.join(",")}`, externe: true },
  ].filter(Boolean);
}
