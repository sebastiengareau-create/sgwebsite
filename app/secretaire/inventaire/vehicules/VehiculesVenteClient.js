"use client";

// Véhicules à vendre : les pancartes du bandeau, les chiffres, ceux en stock et
// ceux vendus ; à côté, celui choisi ou la fiche d'un nouveau
// (ApercuVehicule.js). Calculs et textes : lib/vehiculesVenteVisuel.js.

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { argent, nombre } from "@/lib/format";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ETATS_VENTE as E, chiffresVente, coutantDe, dort, etatVente, joursEnStock, margeDe, montantRond, ordonnerVehicules, pancarte, pancartes, phraseVehicules, prixDe, profitDe, texteDuree } from "@/lib/vehiculesVenteVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import BandeauPhoto from "../../../components/BandeauPhoto";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { useOrdreFiches } from "../../../components/NavigationFiches";
import { envoyer } from "../../../components/PanneauApercu";
import { Icone } from "../../../components/StyleSection";
import { ImageVehicule } from "../../clients/VisuelClient";
import { ApercuVehicule, NouveauVehicule } from "./ApercuVehicule";

const PAGE = "/secretaire/inventaire/vehicules";

export default function VehiculesVenteClient({ vehicules, alignement, acces, initial, nouveauOuvert, heure }) {
  const maintenant = new Date(heure);
  const stock = ordonnerVehicules(vehicules.filter((v) => !v.vente)), vendus = ordonnerVehicules(vehicules.filter((v) => v.vente));
  const voulu = vehicules.find((v) => v.id === initial);
  const [vue, setVue] = useState(voulu?.vente ? "VENDUS" : "STOCK");
  const [etat, setEtat] = useState("");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(voulu?.id || null);
  const [nouveau, setNouveau] = useState(nouveauOuvert);
  const [livres, setLivres] = useState(false);
  const [ouvert, setOuvert] = useState(!!voulu || nouveauOuvert);
  const grille = useRef(null);

  const mots = motsRecherche(recherche), deVue = vue === "STOCK" ? stock : vendus;
  const trouve = (v) => correspondRecherche(mots, v.numero, libelleVehicule(v.vehicule), v.vehicule.niv, v.vehicule.plaque, v.provenance, v.vente?.client.nom, v.vente?.numero);
  const montres = deVue.filter((v) => (!etat || etatVente(v) === etat) && trouve(v));
  const ailleurs = mots.length ? (vue === "STOCK" ? vendus : stock).filter(trouve).length : 0;
  const affiche = montres.find((v) => v.id === choix) || montres[0] || null;
  const aCote = nouveau || !!affiche;
  useOrdreFiches("vehicules-vente", montres.map((v) => v.id));
  const n = chiffresVente(vehicules, maintenant);
  const ecart = alignement && Math.abs(alignement.ecart) >= 0.005;
  const etats = Object.keys(E).map((e) => [e, deVue.filter((v) => etatVente(v) === e).length]).filter(([, nb]) => nb);

  const debutListe = () => requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function changerVue(v, filtre = "", defiler = false) {
    setVue(v);
    setEtat(filtre);
    setNouveau(false);
    setOuvert(false);
    if (defiler) debutListe();
  }
  function ouvrir(v) {
    setVue(v.vente ? "VENDUS" : "STOCK");
    setNouveau(false);
    setChoix(v.id);
    setOuvert(true);
  }
  function montrer(v) {
    setRecherche("");
    setEtat("");
    ouvrir(v);
  }
  function ajouter() {
    setNouveau(true);
    setOuvert(true);
    if (getComputedStyle(grille.current).gridTemplateColumns.includes(" ")) debutListe();
  }
  function fermer() {
    setOuvert(false);
    setNouveau(false);
    document.getElementById(`vehicule-${affiche?.id}`)?.focus({ preventScroll: true });
  }

  const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };
  const papiers = pancartes(vehicules).slice(0, 3).map((v) => {
    const p = pancarte(v, maintenant);
    return { id: v.id, href: `${PAGE}/${v.id}`, genre: "pancarte", ...p, texte: `${p.nom}, ${p.pied[0]}, en stock depuis ${p.numero}`, onClick: clic(() => montrer(v)) };
  });
  const plusVieux = stock[0];

  return (
    <>
      <div className="conteneur-page-large veh-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="vente" titre="Véhicules à vendre" phrase={phraseVehicules(vehicules, maintenant)} papiers={papiers}>
          <div className="rangee">
            <button type="button" className="bouton-bandeau" onClick={ajouter}><Icone nom="plus" taille={17} />Nouveau véhicule</button>
            <Link className="bouton-bandeau second" href="/secretaire/inventaire"><Icone nom="chevronGauche" taille={18} />Inventaire</Link>
          </div>
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large veh" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="vehicule" teinte={E.A_VENDRE.couleur} titre="En stock" valeur={n.stock} note={n.prepare ? `dont ${n.prepare} en préparation` : n.stock ? "tous prêts" : "aucun"} onClick={() => changerVue("STOCK", "", true)} barres={n.etats.map((b) => ({ ...b, titre: `${b.titre} : ${b.total}` }))} />
          <CarteBarres icone="balance" teinte="#d98b1c" titre="Coûtant en stock" valeur={montantRond(n.coutant)} note={plusVieux ? `le plus ancien : ${texteDuree(joursEnStock(plusVieux, maintenant))}` : "rien d'immobilisé"} aide="Ce que ces véhicules t'ont coûté : l'achat et les bons faits dessus. Les barres : depuis quand ils sont là." barres={n.ages} />
          <CarteBarres icone="tendance" teinte="#2f8f4f" titre="Profit au prix demandé" valeur={n.profit === null ? "—" : montantRond(n.profit)} note={n.avecPrix === n.stock ? "si tout se vend" : `${n.stock - n.avecPrix} sans prix`} barres={n.profits} />
          <CarteBarres icone="crochet" teinte="#7c5cc4" titre="Vendus en un an" valeur={n.vendus} note={n.vendus ? `${montantRond(n.profitAnnee)} de profit` : "aucun"} actif={vue === "VENDUS"} onClick={() => changerVue(vue === "VENDUS" ? "STOCK" : "VENDUS", "", true)} barres={n.mois.map((m) => ({ ...m, couleur: "#7c5cc4", titre: `${m.cle} : ${m.total}` }))} />
        </div></div>
        {(acces.factures || alignement) && (
          <nav className="gestion" aria-label="Achats et grand livre">
            {acces.factures && <Link href="/gerant/comptabilite/comptes-a-payer?nouvelle=1" title="Au poste « Achat de véhicule à vendre »"><Icone nom="document" taille={16} />Entrer une facture d&apos;achat</Link>}
            {alignement && <button type="button" aria-pressed={livres} onClick={() => setLivres(!livres)}><Icone nom={ecart ? "alerte" : "balance"} taille={16} />{ecart ? `Écart de ${argent(Math.abs(alignement.ecart))} avec les livres` : "Égal au grand livre"}</button>}
          </nav>
        )}
        {livres && alignement && <AlignementVehicules alignement={alignement} ecart={ecart} />}

        <div ref={grille} className={`factures-grille bons-grille${aCote ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label={vue === "STOCK" ? "Véhicules en stock" : "Véhicules vendus"}>
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                <button type="button" aria-pressed={vue === "STOCK"} onClick={() => changerVue("STOCK")}>En stock<span>{stock.length}</span></button>
                <button type="button" aria-pressed={vue === "VENDUS"} onClick={() => changerVue("VENDUS")}>Vendus<span>{vendus.length}</span></button>
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Modèle, NIV, acheteur…" label="Chercher un véhicule" />
            </div>
            {etats.length > 1 && (
              <div className="puces dus categories" role="group" aria-label="Où ils en sont">
                {etats.map(([e, nb]) => <button key={e} type="button" aria-pressed={etat === e} onClick={() => setEtat(etat === e ? "" : e)}><i style={{ background: E[e].couleur }} /><span>{E[e].nom}</span><b>{nb}</b>{etat === e && <em aria-hidden="true">✕</em>}</button>)}
              </div>
            )}
            {montres.map((v) => {
              const e = etatVente(v), profit = profitDe(v), choisi = aCote && !nouveau && affiche?.id === v.id, tard = dort(v, maintenant);
              return (
                <button key={v.id} type="button" id={`vehicule-${v.id}`} className="veh-rang" onClick={() => ouvrir(v)} aria-current={choisi || undefined}>
                  <span className="im"><ImageVehicule v={v} /></span>
                  <span className="quoi"><b>{libelleVehicule(v.vehicule) || `Véhicule ${v.numero}`}</b><small>{[v.numero, v.kilometrage != null && `${nombre(v.kilometrage, 0)} km`, v.vente && `vendu à ${v.vente.client.nom}`].filter(Boolean).join(" · ")}</small></span>
                  <span className="etat"><em style={{ "--c": E[e].couleur }}>{E[e].nom}</em><small className={tard ? "danger" : undefined}>{v.vente ? dateFacture(v.vente.dateEmission, maintenant) : joursEnStock(v, maintenant) ? `depuis ${texteDuree(joursEnStock(v, maintenant))}` : "arrivé aujourd'hui"}</small></span>
                  <span className="prix"><b>{prixDe(v) > 0 ? montantRond(prixDe(v)) : "Sans prix"}</b><small className={profit < 0 ? "danger" : undefined}>{profit === null ? `coûtant ${montantRond(coutantDe(v))}` : <>{profit < 0 ? "perte" : "profit"} {montantRond(Math.abs(profit))}<i>, {nombre(Math.abs(margeDe(v)), 0)} %</i></>}</small></span>
                </button>
              );
            })}
            {!montres.length && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={mots.length ? "loupe" : "vehicule"} taille={26} couleur="var(--success)" /></span>
                <p>{mots.length ? `Rien ne correspond à « ${recherche.trim()} ».` : vue === "STOCK" ? "Aucun véhicule en stock. Ajoute le premier avec « Nouveau véhicule »." : "Aucun véhicule vendu pour l'instant."}</p>
              </div>
            )}
            {ailleurs > 0 && <button type="button" className="inv-plus" onClick={() => changerVue(vue === "STOCK" ? "VENDUS" : "STOCK")}>{pluriel(ailleurs, "autre")} {vue !== "STOCK" ? "en stock" : ailleurs > 1 ? "vendus" : "vendu"}</button>}
          </section>
          {nouveau ? <NouveauVehicule ouvert={ouvert} onFermer={fermer} />
            : affiche && <ApercuVehicule key={affiche.id} v={affiche} ouvert={ouvert} peutBon={acces.bons} maintenant={maintenant} onFermer={fermer} />}
        </div>
      </div>
    </>
  );
}

// Coûtant des véhicules en stock comparé au compte 1250 du grand livre, avec
// l'alignement contre 3010 Soldes d'ouverture (lib/vehiculesAVendre.js)
function AlignementVehicules({ alignement, ecart }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function aligner() {
    if (!window.confirm(`Passer une écriture de ${argent(Math.abs(alignement.ecart))} entre 1250 Véhicules à vendre et 3010 Soldes d'ouverture ?`)) return;
    setErreur("");
    setEnCours(true);
    try {
      await envoyer("/api/vehicules-a-vendre/aligner");
      router.refresh();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <section className="veh-livres" aria-label="Comparaison avec le grand livre">
      <dl>
        <div><dt>Coûtant des véhicules en stock</dt><dd>{argent(alignement.valeurStock)}</dd></div>
        <div><dt>Grand livre, 1250 Véhicules à vendre</dt><dd>{argent(alignement.soldeGL)}</dd></div>
      </dl>
      {ecart ? (
        <>
          <p>Pour un véhicule déjà à l&apos;entreprise avant la comptabilité, aligne : une écriture entre 1250 et 3010 Soldes d&apos;ouverture, sans toucher au bénéfice. Un achat payé par l&apos;entreprise se saisit plutôt dans les comptes à payer, au poste « Achat de véhicule à vendre ».</p>
          <button type="button" onClick={aligner} disabled={enCours}>{enCours ? "Un instant…" : `Aligner (${argent(Math.abs(alignement.ecart))})`}</button>
        </>
      ) : <p>Les deux sont égaux.</p>}
      {erreur && <p className="refus" role="alert">{erreur}</p>}
    </section>
  );
}
