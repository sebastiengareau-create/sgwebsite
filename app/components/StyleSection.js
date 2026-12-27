// Pièces visuelles communes aux pages d'accueil de section (Comptabilité,
// Paie…) : icônes au trait, cartes de chiffres, groupes de liens colorés.
// Une seule source pour que les sections gardent le même style.
import Link from "next/link";

// Icônes au trait (style uniforme), dessinées en ligne pour éviter toute dépendance.
const ICONES = {
  echange: <><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></>,
  // Urne : bulletin coché qui entre dans la boîte (assemblées, votes)
  urne: <><path d="M8 12V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v7" /><path d="m10 8 1.5 1.5L14 7" /><rect x="3.5" y="12" width="17" height="8.5" rx="1.5" /><path d="M7.5 16.5h9" /></>,
  liste: <><path d="m3 7 2 2 4-4" /><path d="m3 17 2 2 4-4" /><path d="M13 6h8" /><path d="M13 12h8" /><path d="M13 18h8" /></>,
  crayon: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
  livre: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>,
  presse: <><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><path d="m9 14 2 2 4-4" /></>,
  cadenas: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  banque: <><path d="m3 9 9-6 9 6" /><path d="M5 9h14" /><path d="M6 13v5" /><path d="M10 13v5" /><path d="M14 13v5" /><path d="M18 13v5" /><path d="M3 21h18" /></>,
  imprimante: <><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></>,
  tendance: <><path d="m22 7-8.5 8.5-5-5L2 17" /><path d="M16 7h6v6" /></>,
  boite: <><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="M3.3 7 12 12l8.7-5" /><path d="M12 22V12" /></>,
  drapeau: <><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><path d="M4 22v-7" /></>,
  graphique: <><path d="M3 3v18h18" /><path d="M8 17v-4" /><path d="M12 17V9" /><path d="M16 17v-6" /></>,
  balance: <><path d="M12 3v18" /><path d="M7 21h10" /><path d="M3 7h18" /><path d="m6 7-3 7a3 3 0 0 0 6 0Z" /><path d="m18 7-3 7a3 3 0 0 0 6 0Z" /></>,
  carte: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /><path d="M6 15h4" /></>,
  monnaie: <><circle cx="8" cy="8" r="6" /><path d="M18.1 10.4A6 6 0 1 1 10.3 18" /><path d="M7 6h1v4" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  chevronGauche: <path d="m15 18-6-6 6-6" />,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  calculatrice: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M8 6h8" /><path d="M8 10h.01" /><path d="M12 10h.01" /><path d="M16 10h.01" /><path d="M8 14h.01" /><path d="M12 14h.01" /><path d="M16 14v4" /><path d="M8 18h.01" /><path d="M12 18h.01" /></>,
  utilisateurs: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  utilisateurPlus: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6" /><path d="M22 11h-6" /></>,
  document: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8" /><path d="M8 17h5" /></>,
  calendrier: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></>,
  horloge: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  alerte: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
  crochet: <><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></>,
  camera: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></>,
  etiquette: <><path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" /><circle cx="7.5" cy="7.5" r="1" /></>,
  outils: <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z" /></>,
  camion: <><path d="M2.5 6h11.5v10.5H2.5zM14 9.5h4l3.5 3.8v3.2H14" /><circle cx="7" cy="17.5" r="2" fill="var(--surface, #fff)" /><circle cx="17.5" cy="17.5" r="2" fill="var(--surface, #fff)" /></>,
  panier: <><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></>,
  vehicule: <><path d="M10 17h4V5H2v12h3" /><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1" /><circle cx="7.5" cy="17.5" r="2.5" /><circle cx="17.5" cy="17.5" r="2.5" /></>,
  loupe: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>,
  immeuble: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M9 22v-4h6v4" /><path d="M8 6h.01" /><path d="M16 6h.01" /><path d="M12 6h.01" /><path d="M12 10h.01" /><path d="M12 14h.01" /><path d="M16 10h.01" /><path d="M16 14h.01" /><path d="M8 10h.01" /><path d="M8 14h.01" /></>,
  maison: <><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
  reglages: <><path d="M20 7h-9" /><path d="M14 17H5" /><circle cx="17" cy="17" r="3" /><circle cx="7" cy="7" r="3" /></>,
  globe: <><circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" /></>,
  grille: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
  listePlate: <><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3 6h.01" /><path d="M3 12h.01" /><path d="M3 18h.01" /></>,
  bloque: <><circle cx="12" cy="12" r="10" /><path d="m4.9 4.9 14.2 14.2" /></>,
  poubelle: <><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
  cloche: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
  tasse: <><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M16 10h1.5a2.75 2.75 0 0 1 0 5.5H16" /><path d="M8 3v2.5M12 3v2.5" /></>,
  diner: <><path d="M4 3v7a3 3 0 0 0 6 0V3" /><path d="M7 3v18" /><path d="M19 21V3c-2.5 1-4 4-4 7.5 0 2 1 3 4 3" /></>,
  personne: <><circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 0 0-16 0" /></>,
  bouclier: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /></>,
  oeil: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  oeilBarre: <><path d="M9.9 5.2A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.2 3.1" /><path d="M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m3 3 18 18" /></>,
  cle: <><circle cx="8" cy="15" r="5" /><path d="m11.5 11.5 9-9" /><path d="m16 7 3 3" /></>,
  sortie: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  telephone: <><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></>,
  bulle: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>,
  courriel: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>,
  cadeau: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>,
  epingle: <><path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></>,
  pneu: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="4" /><path d="M12 2v3" /><path d="M12 19v3" /><path d="M2 12h3" /><path d="M19 12h3" /><path d="m4.9 4.9 2.1 2.1" /><path d="m17 17 2.1 2.1" /><path d="m4.9 19.1 2.1-2.1" /><path d="m17 7 2.1-2.1" /></>,
};

export function Icone({ nom, taille = 22, couleur = "currentColor" }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke={couleur} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      {ICONES[nom]}
    </svg>
  );
}

// Teintes des groupes de liens — chaque groupe a la sienne pour se repérer.
// Fond d'un choix actif (onglet, filtre) dans la couleur de la déclinaison
// (--marque, app/layout.js), texte blanc
export const FOND_MARQUE = "linear-gradient(120deg, color-mix(in srgb, var(--marque, var(--accent)) 80%, #000), var(--marque, var(--accent)))";

// Tuile d'icône pleine (icône blanche sur la couleur de la teinte, reflet
// en haut à gauche), comme les tuiles du menu ; une teinte « discrète »
// (neutre) garde son fond pâle et son icône de couleur
export function styleTuile(teinte, taille, rayon) {
  const base = { flexShrink: 0, width: taille, height: taille, borderRadius: rayon, display: "inline-flex", alignItems: "center", justifyContent: "center" };
  if (teinte.discret) return { ...base, background: teinte.fond };
  return {
    ...base,
    background: `linear-gradient(145deg, rgba(255,255,255,0.3), rgba(255,255,255,0) 58%), ${teinte.couleur}`,
    boxShadow: `0 4px 10px color-mix(in srgb, ${teinte.couleur} 30%, transparent), inset 0 -1px 0 rgba(0,0,0,0.12)`,
  };
}
export const couleurIconeTuile = (teinte) => (teinte.discret ? teinte.couleur : "#fff");

// Avatar d'une personne ou d'une entreprise : l'initiale sur une couleur
// tirée du nom (toujours la même pour un même nom) ; alerte : pastille rouge
// (solde dû, facture à payer…) ; couleur : imposée (ex. celle du rôle)
const COULEURS_AVATAR = ["#e07338", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#f59e0b", "#14b8a6", "#6366f1", "#0ea5e9", "#84cc16"];
export function Avatar({ nom, taille = 40, alerte, titreAlerte, couleur: imposee }) {
  let h = 0;
  for (const c of String(nom || "?")) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const couleur = imposee || COULEURS_AVATAR[h % COULEURS_AVATAR.length];
  return (
    <span style={{ position: "relative", flexShrink: 0, width: taille, height: taille, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: Math.round(taille * 0.42), fontWeight: 800, color: "#fff", background: `linear-gradient(135deg, ${couleur}, color-mix(in srgb, ${couleur} 60%, #fff))`, boxShadow: `0 3px 8px color-mix(in srgb, ${couleur} 30%, transparent)` }}>
      {String(nom || "?").trim().charAt(0).toUpperCase() || "?"}
      {alerte && <span title={titreAlerte} aria-label={titreAlerte} style={{ position: "absolute", right: -1, bottom: -1, width: Math.round(taille * 0.32), height: Math.round(taille * 0.32), borderRadius: "50%", background: "var(--danger)", border: "2px solid var(--surface)" }} />}
    </span>
  );
}

export const TEINTES = {
  // Ambre fixe (la valeur de --accent-ombre) : reste ambre là où l'accent
  // prend la couleur d'un module (.module-copro, app/globals.css)
  ambre: { couleur: "#b8791f", fond: "rgba(232,163,61,0.16)" },
  bleu: { couleur: "var(--bleu)", fond: "var(--bleu-fond)" },
  vert: { couleur: "var(--success)", fond: "var(--success-fond)" },
  rouge: { couleur: "var(--danger)", fond: "var(--danger-fond)" },
  neutre: { couleur: "var(--text-muted)", fond: "var(--surface-alt)", discret: true },
};

// bas : ligne facultative en plus petit au bas de la carte, sous la note
export function CarteChiffre({ titre, montant, couleur = "var(--text)", note, teinte, href, onClick, actif, bas }) {
  const contenu = (
    <div className={href || onClick ? "carte-chiffre-lien" : undefined} style={{
      position: "relative", overflow: "hidden", border: `1px solid ${actif ? "var(--marque, var(--accent))" : "var(--border)"}`,
      background: teinte ? `linear-gradient(150deg, color-mix(in srgb, ${teinte} 11%, var(--surface)) 0%, var(--surface) 72%)` : "var(--surface)",
      borderRadius: 18, padding: "18px 20px", boxShadow: actif ? "0 0 0 3px color-mix(in srgb, var(--marque, var(--accent)) 25%, transparent)" : "0 1px 2px rgba(0,0,0,0.04)", height: "100%", boxSizing: "border-box",
    }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: teinte }} />
      <div style={{ position: "absolute", right: -30, top: -30, width: 110, height: 110, borderRadius: "50%", background: teinte, opacity: 0.12 }} />
      <div style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>{titre}</div>
      <div style={{ fontSize: 30, fontWeight: 800, color: couleur, letterSpacing: "-0.02em", margin: "6px 0 4px", fontVariantNumeric: "tabular-nums" }}>
        {montant}
      </div>
      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{note}</div>
      {bas && (
        <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 8, paddingTop: 7, borderTop: "1px dashed var(--border)", fontVariantNumeric: "tabular-nums" }}>{bas}</div>
      )}
    </div>
  );
  if (!href && !onClick) return contenu;
  return (
    <LienOuBouton href={href} onClick={onClick} style={{ display: "block", width: "100%", padding: 0, border: "none", background: "none", color: "inherit" }}>
      {contenu}
    </LienOuBouton>
  );
}

export function GrilleChiffres({ children }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 28 }}>
      {children}
    </div>
  );
}

// Lien si `href`, sinon bouton (`onClick`) — même apparence.
function LienOuBouton({ href, onClick, target, style, children, ...rest }) {
  if (href) {
    return <Link href={href} target={target} rel={target === "_blank" ? "noopener noreferrer" : undefined} style={{ textDecoration: "none", ...style }} {...rest}>{children}</Link>;
  }
  return <button type="button" onClick={onClick} style={{ cursor: "pointer", font: "inherit", textAlign: "left", ...style }} {...rest}>{children}</button>;
}

// Bouton à bordure de la couleur de la déclinaison (ex. « État des résultats », « Bilan »).
export function BoutonContour({ href, onClick, target, icone, actif, children, style }) {
  return (
    <LienOuBouton href={href} onClick={onClick} target={target} style={{
      display: "inline-flex", alignItems: "center", gap: 10, padding: "11px 18px", borderRadius: 12,
      border: "1.5px solid color-mix(in srgb, var(--marque, var(--accent)) 60%, var(--border))", background: actif ? "color-mix(in srgb, var(--marque, var(--accent)) 14%, var(--surface))" : "var(--surface)", color: "var(--text)",
      fontSize: 14, fontWeight: 700, ...style,
    }}>
      {icone && <Icone nom={icone} taille={18} couleur="var(--marque, var(--accent-ombre))" />}
      {children}
    </LienOuBouton>
  );
}

// Bouton plein dans la couleur de la déclinaison (action principale de la page).
export function BoutonPlein({ href, onClick, target, icone = "plus", children }) {
  return (
    <LienOuBouton href={href} onClick={onClick} target={target} className="bouton-plein" style={{
      display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 18px", borderRadius: 12,
      border: "none", background: FOND_MARQUE, color: "#fff",
      fontSize: 14, fontWeight: 700, boxShadow: "0 6px 14px color-mix(in srgb, var(--marque, var(--accent)) 30%, transparent)",
    }}>
      {icone && <Icone nom={icone} taille={18} />}
      {children}
    </LienOuBouton>
  );
}

export function TitreGroupe({ couleur, children, droite }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
      <span style={{ width: 8, height: 8, borderRadius: 999, background: couleur, flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700 }}>
        {children}
      </span>
      {droite}
    </div>
  );
}

// Carte-lien : icône teintée, titre, détail, flèche. Bouton si `onClick` sans `href`.
export function CarteLien({ href, onClick, target, icone, label, detail, teinte = TEINTES.ambre, droite }) {
  return (
    <LienOuBouton href={href} onClick={onClick} target={target} className="carte-lien" style={{
      display: "flex", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, width: "100%", boxSizing: "border-box",
      background: teinte.discret ? "var(--surface-alt)" : `linear-gradient(150deg, ${teinte.fond} 0%, var(--surface) 60%)`, border: "1px solid var(--border)",
      color: "var(--text)",
    }}>
      <span style={styleTuile(teinte, 46, 13)}>
        <Icone nom={icone} couleur={couleurIconeTuile(teinte)} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{label}</span>
        {detail && <span style={{ display: "block", fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>{detail}</span>}
      </span>
      {droite}
      <Icone nom="chevron" taille={18} couleur="var(--text-muted)" />
    </LienOuBouton>
  );
}

// Groupe titré de cartes-liens : { titre, teinte, liens: [{ href, icone, label, detail }] }
export function GroupeLiens({ titre, teinte, liens }) {
  return (
    <section style={{ marginBottom: 24 }}>
      <TitreGroupe couleur={teinte.couleur}>{titre}</TitreGroupe>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
        {liens.map((l) => <CarteLien key={l.href || l.label} {...l} teinte={teinte} />)}
      </div>
    </section>
  );
}

// Bouton d'action de même largeur que ses voisins (mettre dans une grille) :
// lien interne, lien tel:/mailto:, ou bouton.
// `compact` : texte et marges réduits, pour trois boutons côte à côte au cellulaire.
export function BoutonAction({ icone, couleur = "var(--text)", fond = "var(--surface)", bordure = "var(--border)", href, target, onClick, disabled, compact, style: styleEnPlus, children }) {
  const style = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: compact ? 4 : 6, padding: compact ? "9px 4px" : "10px 8px", borderRadius: 12,
    fontSize: compact ? 12.5 : 13.5, fontWeight: 700, cursor: disabled ? "default" : "pointer", color: couleur, background: fond,
    border: `1px solid ${bordure}`, textDecoration: "none", opacity: disabled ? 0.6 : 1, boxSizing: "border-box", minWidth: 0,
    fontFamily: "inherit", lineHeight: 1.2, textAlign: "center", ...styleEnPlus,
  };
  const contenu = <>{icone && <Icone nom={icone} taille={compact ? 14 : 16} couleur={couleur} />}<span style={{ minWidth: 0 }}>{children}</span></>;
  if (href && /^(tel|mailto):/.test(href)) return <a href={href} style={style}>{contenu}</a>;
  // Fichier d'une route d'API (export, PDF) : un simple lien, jamais
  // préchargé comme une page (le préchargement l'appellerait sans raison)
  if (href && href.startsWith("/api/")) return <a href={href} target={target} rel={target === "_blank" ? "noopener noreferrer" : undefined} style={style}>{contenu}</a>;
  if (href) return <Link href={href} target={target} rel={target === "_blank" ? "noopener noreferrer" : undefined} style={style}>{contenu}</Link>;
  return <button type="button" onClick={onClick} disabled={disabled} style={style}>{contenu}</button>;
}

// Ligne « libellé … valeur » d'un panneau de fiche, séparée par un trait.
export function LigneDetail({ label, valeur, premiere }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 2px", borderTop: premiere ? "none" : "1px solid var(--border)", fontSize: 13.5 }}>
      <span style={{ color: "var(--text-muted)", flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 700, textAlign: "right", minWidth: 0, overflowWrap: "anywhere" }}>{valeur ?? "—"}</span>
    </div>
  );
}

// Grande carte blanche (ex. Plan comptable, Dernier traitement de paie).
export function Panneau({ titre, action, children, style }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18, marginBottom: 24, ...style }}>
      {(titre || action) && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em" }}>{titre}</div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

// Petite étiquette arrondie colorée (statut).
export function Pastille({ couleur, fond, children }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 700, padding: "3px 10px", borderRadius: 999, color: couleur, background: fond, whiteSpace: "nowrap" }}>
      <span style={{ width: 6, height: 6, borderRadius: 999, background: couleur }} />
      {children}
    </span>
  );
}

// Titre d'un panneau avec sa tuile d'icône teintée (ex. sections de Paramètres)
export function TitrePanneau({ icone, teinte = TEINTES.ambre, titre, sousTitre, droite }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
      <span style={styleTuile(teinte, 40, 12)}>
        <Icone nom={icone} taille={20} couleur={couleurIconeTuile(teinte)} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.01em", lineHeight: 1.25 }}>{titre}</div>
        {sousTitre && <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 2 }}>{sousTitre}</div>}
      </div>
      {droite}
    </div>
  );
}

// Style d'un panneau blanc (à étaler sur un <div> ou un <form>)
export const stylePanneau = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: 18, marginBottom: 16 };
