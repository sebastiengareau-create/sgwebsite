"use client";

// En-tête de l'onglet Factures : les factures à encaisser, la plus ancienne
// d'abord, à côté du terminal qui affiche l'encaissé du mois (BandeauPhoto.js),
// qui relancer en premier, et « Nouvelle facture » — une facture se fait au
// comptoir ou depuis un bon.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { libelleVehicule } from "@/lib/vehicules";
import { FILTRE_PARTIEL, ageLisible, estPartielle, joursDepuis, joursRetard, phraseFactures, soldeFacture } from "@/lib/facturesVisuel";
import BandeauPhoto from "../../components/BandeauPhoto";
import { Icone, Pastille } from "../../components/StyleSection";

const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });

// aEncaisser : factures à encaisser, la plus ancienne d'abord ; bonsPrets :
// nombre de bons prêts, pas encore facturés
export default function BandeauFactures({ resume, aEncaisser, encaisse, bonsPrets }) {
  const premiere = aEncaisser[0];
  const papiers = aEncaisser.slice(0, 3).map((f) => {
    const retard = joursRetard(f);
    const montant = argent(soldeFacture(f));
    const age = ageLisible(joursDepuis(f.dateEmission));
    return {
      id: f.id, href: `/bons/${f.bon.id}`, entete: "Facture", numero: f.numero, nom: nomClientBon(f.bon) || "Sans client", montant,
      detail: libelleVehicule(f.bon.vehicule) || `Bon ${f.bon.numero}`,
      tampon: retard ? `En retard · ${retard} j` : estPartielle(f) ? "Solde à payer" : null, couleur: retard ? "#c02f2f" : FILTRE_PARTIEL.couleur,
      note: retard ? null : `Émise ${age}`,
      texte: `Facture ${f.numero} · ${nomClientBon(f.bon)} · ${montant} à encaisser · émise ${age}`,
    };
  });
  const terminal = <><span>Encaissé</span><b>{argent(encaisse, 0)}</b><span>en {MOIS.format(new Date())}</span></>;

  return (
    <NouvelleFacture bonsPrets={bonsPrets}>
      {(bouton) => (
        <BandeauPhoto decor="factures" titre="Factures" phrase={phraseFactures(resume, premiere, premiere && nomClientBon(premiere.bon))} papiers={papiers} ecrans={{ ecran: terminal }}>
          {bouton}
        </BandeauPhoto>
      )}
    </NouvelleFacture>
  );
}

// Le bandeau coupe ce qui dépasse : le menu s'ouvre par-dessus, sous le bouton
function NouvelleFacture({ bonsPrets, children }) {
  const cadre = useRef(null), bouton = useRef(null), menu = useRef(null);
  const [place, setPlace] = useState(null); // { left, top } dans le cadre, ou null (fermé)

  function basculer() {
    if (place) return setPlace(null);
    // Mesures ramenées à celles du cadre : « Texte plus gros » agrandit la page
    const c = cadre.current.getBoundingClientRect(), b = bouton.current.getBoundingClientRect();
    const echelle = cadre.current.offsetWidth / c.width;
    setPlace({ left: (b.left - c.left) * echelle, top: (b.bottom - c.top) * echelle + 6 });
  }
  useEffect(() => {
    if (!place) return;
    menu.current?.querySelector("a")?.focus({ preventScroll: true });
    const dehors = (e) => { if (!menu.current?.contains(e.target) && !bouton.current?.contains(e.target)) setPlace(null); };
    const touche = (e) => { if (e.key === "Escape") { setPlace(null); bouton.current?.focus({ preventScroll: true }); } };
    const fermer = () => setPlace(null);
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    window.addEventListener("resize", fermer);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
      window.removeEventListener("resize", fermer);
    };
  }, [place]);

  return (
    <div ref={cadre} style={{ position: "relative" }}>
      {children(
        <button ref={bouton} type="button" className="bouton-bandeau" onClick={basculer} aria-expanded={!!place} aria-controls="nouvelle-facture">
          <Icone nom="plus" taille={17} />Nouvelle facture<span className="fleche"><Icone nom="chevron" taille={15} /></span>
        </button>
      )}
      {place && (
        <nav ref={menu} id="nouvelle-facture" aria-label="Nouvelle facture" className="menu-nouvelle-facture" style={place}>
          <Link href="/secretaire/comptoir">
            <Icone nom="panier" taille={19} couleur="var(--marque)" />
            <span><b>Facture comptoir</b><small>Une pièce ou un service, sans bon</small></span>
          </Link>
          <Link href="/secretaire">
            <Icone nom="outils" taille={19} couleur="var(--marque)" />
            <span><b>Depuis un bon de commande</b><small>Ouvre le bon terminé, puis facture-le</small></span>
            {bonsPrets > 0 && <Pastille couleur="var(--success)" fond="var(--success-fond)">{bonsPrets} prêt{bonsPrets > 1 ? "s" : ""}</Pastille>}
          </Link>
        </nav>
      )}
    </div>
  );
}
