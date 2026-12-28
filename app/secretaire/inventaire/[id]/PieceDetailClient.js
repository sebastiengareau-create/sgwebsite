"use client";

// La fiche complète d'une pièce : en tête, les tablettes avec son étiquette
// d'abord, puis celles de ses voisines ; ses quatre chiffres ; à droite, sa
// photo, son stock et de quoi la commander (le même aperçu que dans
// l'Inventaire, ApercuPiece.js) ; à gauche, son dossier en cartes
// (FournisseursPiece.js, CartesPiece.js). Modifier ouvre un seul panneau
// (ModifierPiece.js). Styles : .emp-fiche et .fiche-cartes, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { phrasePiece, texteReste } from "@/lib/inventaireVisuel";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { Icone } from "../../../components/StyleSection";
import { CotePiece, avisComptable } from "../ApercuPiece";
import { CarteAchats, CarteDescription, CarteHistorique, CarteKits, CarteMouvements, CarteVentes } from "./CartesPiece";
import ChiffresPiece from "./ChiffresPiece";
import FournisseursPiece from "./FournisseursPiece";
import GestionPiece from "./GestionPiece";
import ModifierPiece from "./ModifierPiece";

const PAGE = "/secretaire/inventaire", FORMULAIRE = "fiche-piece";

// piece : son dossier (page.js) ; detail : apercuPiece ; voisines : deux
// pièces près d'elle ; autresPieces : pour verser un doublon ; heure : celle
// du serveur
export default function PieceDetailClient({ piece, detail, voisines, categories, fournisseurs, autresPieces, lienFournisseurs, heure }) {
  const router = useRouter();
  const [partie, setPartie] = useState(null); // le formulaire ouvert, et où
  const [message, setMessage] = useState(null);
  const [version, setVersion] = useState(0); // l'aperçu se relit
  const [enCours, setEnCours] = useState(false);
  const [maintenant, setMaintenant] = useState(() => new Date(heure));
  const haut = useRef(null);
  useEffect(() => setMaintenant(new Date()), [heure]);

  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function modifier(ou = "description") {
    setMessage(null);
    setPartie(ou);
    montrer();
  }
  // Commandée, ajustée, corrigée… : tout se relit
  function change(avis) {
    setMessage(avis);
    setVersion((n) => n + 1);
    router.refresh();
  }

  // Bandeau : son étiquette d'abord, puis celles de ses voisines, qui ouvrent leur fiche
  const papiers = [piece, ...voisines].map((p) => ({
    id: p.id, href: `${PAGE}/${p.id}`, genre: "etiquette", entete: p.numero, numero: p.emplacement, nom: p.nom,
    pied: [texteReste(p), p.qteMin > 0 ? `min. ${p.qteMin}` : ""], texte: `${p.nom} · ${p.numero} · ${texteReste(p)}`,
  }));
  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes">
      <BandeauPhoto decor="inventaire" titre={piece.nom} phrase={phrasePiece(detail)} papiers={papiers}>
        <div className="rangee">
          {/* key : deux boutons distincts, sinon le clic sur Modifier enverrait aussitôt le formulaire */}
          {partie ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau" disabled={enCours}><Icone nom="crochet" taille={17} />{enCours ? "Un instant…" : "Enregistrer"}</button>
            : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => modifier()}><Icone nom="crayon" taille={16} />Modifier<span className="long">la fiche</span></button>}
          <Link className="bouton-bandeau second" href={PAGE}><Icone nom="chevronGauche" taille={18} />Inventaire</Link>
        </div>
      </BandeauPhoto>
      <div ref={haut} className="suite">
        {partie ? (
          <ModifierPiece
            {...{ id: FORMULAIRE, piece, partie, categories, fournisseurs, enCours, setEnCours }} onAnnuler={() => setPartie(null)}
            onEnregistre={(data) => { setPartie(null); change(avisComptable(data, "Fiche enregistrée.")); montrer(); }}
          />
        ) : (
          <>
            <ChiffresPiece {...{ piece, detail, maintenant }} />
            <div className="nbon-grille">
              <CotePiece {...{ piece: detail, version, maintenant, categories, fournisseurs, lienFournisseurs, message }} onChange={change} onModifier={modifier} />
              <div>
                <div className="paires">
                  <div>
                    <FournisseursPiece {...{ piece, fournisseurs, lienFournisseurs, maintenant }} onChange={change} />
                    <CarteVentes utilisee={piece.utilisee} maintenant={maintenant} />
                    <CarteMouvements mouvements={piece.mouvements} maintenant={maintenant} />
                  </div>
                  <div>
                    <CarteDescription {...{ piece, categories }} onModifier={modifier} />
                    <CarteAchats lignes={piece.lignesDepense} maintenant={maintenant} />
                    {piece.historique.length > 0 && <CarteHistorique historique={piece.historique} maintenant={maintenant} />}
                    {piece.dansKits.length > 0 && <CarteKits kits={piece.dansKits} />}
                  </div>
                </div>
                <GestionPiece {...{ piece, autresPieces }} photo={!!detail.photoLe} onChange={change} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
