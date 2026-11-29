"use client";

// Mode côte à côte avec la plateforme du TAL. Le site du TAL refuse d'être
// affiché dans une page d'un autre site (et sa connexion ne marcherait pas
// dans un cadre) : il s'ouvre dans sa propre fenêtre, posée exactement sur la
// zone de droite de cette page. Notre menu et la fiche à recopier restent à
// gauche, le dépôt du bail signé en bas de la fiche. Sur un écran étroit
// (téléphone, tablette), la plateforme s'ouvre dans un onglet.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { URL_BAIL_TAL, JOURS_CONSERVATION_TAL } from "@/lib/bailTal";
import { nomsLocataires } from "@/lib/immobilierCalculs";
import { Fiche, Depot } from "../BailOfficiel";
import { boutonPrincipal, lien } from "../../../ui";
import { BoutonContour } from "../../../../components/StyleSection";

const NOM_FENETRE = "plateforme-tal";
const LARGEUR_MIN = 640; // zone de droite plus étroite : fenêtre sur 60 % de l'écran

// Position à l'écran de la zone de droite (coordonnées de window.open)
export function placementFenetre(zone, fenetre = window) {
  const r = zone.getBoundingClientRect();
  const bordure = Math.max(0, (fenetre.outerWidth - fenetre.innerWidth) / 2);
  const barreHaut = Math.max(0, fenetre.outerHeight - fenetre.innerHeight - bordure);
  const ecran = fenetre.screen || {};
  const hauteur = Math.round(fenetre.innerHeight - Math.max(0, r.top));
  if (r.width >= LARGEUR_MIN) {
    return {
      left: Math.round(fenetre.screenX + bordure + r.left),
      top: Math.round(fenetre.screenY + barreHaut + Math.max(0, r.top)),
      width: Math.round(r.width),
      height: Math.max(400, hauteur),
    };
  }
  const largeur = Math.round((ecran.availWidth || 1280) * 0.6);
  return {
    left: Math.round((ecran.availLeft || 0) + (ecran.availWidth || 1280) - largeur),
    top: Math.round(ecran.availTop || 0),
    width: largeur,
    height: Math.round(ecran.availHeight || 800),
  };
}

export default function CoteACote({ bail, officiel, locateur }) {
  const router = useRouter();
  const zone = useRef(null);
  const [fenetre, setFenetre] = useState(null);
  const [ouverte, setOuverte] = useState(false);
  const [bloquee, setBloquee] = useState(false);
  const retour = `/immobilier/baux/${bail.id}`;

  // Fenêtre fermée par l'utilisateur : la zone propose de la rouvrir
  useEffect(() => {
    if (!fenetre) return undefined;
    const t = setInterval(() => { if (fenetre.closed) { setOuverte(false); setFenetre(null); } }, 800);
    return () => clearInterval(t);
  }, [fenetre]);

  const ouvrir = useCallback(() => {
    if (fenetre && !fenetre.closed) { fenetre.focus(); return; }
    const p = placementFenetre(zone.current);
    const w = window.open(URL_BAIL_TAL, NOM_FENETRE, `popup=yes,left=${p.left},top=${p.top},width=${p.width},height=${p.height}`);
    if (!w) { setBloquee(true); return; }
    setBloquee(false);
    setFenetre(w);
    setOuverte(true);
  }, [fenetre]);

  const fermer = () => { try { fenetre?.close(); } catch { /* déjà fermée */ } setOuverte(false); setFenetre(null); };

  // Bail signé déposé : on ferme la plateforme et on revient au bail
  const fini = () => { fermer(); router.push(retour); router.refresh(); };

  return (
    <div className="cote-a-cote">
      <div className="cote-a-cote-fiche fiche-etroite">
        <Link href={retour} style={{ ...lien, fontSize: 13, fontWeight: 700 }}>← Revenir au bail</Link>
        <h1 style={{ fontSize: 18, margin: "8px 0 2px" }}>🏛️ Bail officiel du TAL</h1>
        <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 12px" }}>
          {bail.logement.immeuble.nom} · logement {bail.logement.numero} · {nomsLocataires(bail)}
        </p>

        {officiel.document && (
          <p className="avis-cote" style={{ borderColor: "var(--success)" }}>
            Un bail officiel est déjà déposé pour ce bail ({officiel.document.titre}). <Link href={retour} style={{ ...lien, fontWeight: 700 }}>Le voir</Link>
          </p>
        )}

        <div className="etape-cote">
          <p className="titre-etape-cote"><span className="numero-cote">1</span> Remplir et signer sur la plateforme</p>
          <p style={{ fontSize: 13, margin: "0 0 8px", lineHeight: 1.5 }}>
            Ouvre la plateforme du TAL (à droite, sur un ordinateur), connecte-toi, achète le formulaire et remplis-le avec la fiche ci-dessous.
            Chaque partie signe à partir de son courriel.
          </p>
          <button type="button" className="bouton-3d cote-ecran-etroit" onClick={() => window.open(URL_BAIL_TAL, "_blank", "noopener")} style={boutonPrincipal}>Ouvrir la plateforme du TAL ↗</button>
        </div>

        <div className="etape-cote">
          <p className="titre-etape-cote"><span className="numero-cote">2</span> Recopier les renseignements</p>
          <Fiche bail={bail} officiel={officiel} locateur={locateur} />
        </div>

        <div className="etape-cote">
          <p className="titre-etape-cote"><span className="numero-cote">3</span> Déposer le bail signé</p>
          <p style={{ fontSize: 13, margin: "0 0 8px", lineHeight: 1.5 }}>
            Le TAL ne garde le bail que {JOURS_CONSERVATION_TAL} jours : télécharge le PDF signé depuis la plateforme et dépose-le ici.
          </p>
          <Depot bail={bail} onFini={fini} />
        </div>
      </div>

      <div ref={zone} className="cote-a-cote-zone" aria-live="polite">
        <div className="cote-a-cote-carte">
          <div style={{ fontSize: 40 }}>🏛️</div>
          {ouverte ? (
            <>
              <p style={{ fontWeight: 800, fontSize: 16, margin: "6px 0 4px" }}>La plateforme du TAL est ouverte ici</p>
              <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 14px", lineHeight: 1.5 }}>
                Elle est dans sa propre fenêtre, posée sur cette partie de l'écran. Si elle passe derrière, ramène-la devant.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                <button type="button" className="bouton-3d" onClick={() => fenetre?.focus()} style={boutonPrincipal}>Ramener devant</button>
                <BoutonContour onClick={fermer}>Fermer la plateforme</BoutonContour>
              </div>
            </>
          ) : (
            <>
              <p style={{ fontWeight: 800, fontSize: 16, margin: "6px 0 4px" }}>Plateforme du Tribunal administratif du logement</p>
              <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 14px", lineHeight: 1.5 }}>
                Le site du TAL s'ouvre dans cette zone, à côté de la fiche : tu copies à gauche, tu colles à droite.
                Le formulaire est payé directement au TAL.
              </p>
              <button type="button" className="bouton-3d" onClick={ouvrir} style={boutonPrincipal}>Ouvrir la plateforme du TAL ici</button>
              {bloquee && (
                <p style={{ fontSize: 12.5, color: "var(--danger)", fontWeight: 600, margin: "12px 0 0" }}>
                  Le navigateur a bloqué la fenêtre : autorise les fenêtres surgissantes pour kontrolshop (icône dans la barre d'adresse), puis réessaie.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
