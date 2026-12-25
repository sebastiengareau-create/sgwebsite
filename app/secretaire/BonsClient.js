"use client";

// Accueil des Bons de commande : en tête, les bons ouverts sur les planchettes
// (BandeauBons.js), puis les quatre chiffres (ChiffresBons.js), le tableau par
// étape — ou la liste, ou les bons facturés — et, à côté, l'aperçu du bon
// choisi (ApercuBon.js), où il se marque prêt et se facture. Styles : .bons-*,
// globals.css ; états et textes : lib/bonsVisuel.js.
//
// La page reçoit tous les bons ouverts et ceux facturés ce mois-ci, plus le
// nombre de bons facturés des mois passés (moisAnciens), dont les dossiers se
// chargent à l'ouverture (lib/listeBons.js). La recherche passe par le serveur
// pour couvrir tout l'historique.

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { cleMoisQuebec, libelleMois } from "@/lib/regroupementDates";
import { correspondRecherche } from "@/lib/recherche";
import { libelleVehicule } from "@/lib/vehicules";
import { separerPiecesSoumission } from "@/lib/piecesSoumission";
import { COLONNES, ETATS_BON, colonneDe, heuresFaites, jourBon, piedCarte, resumeBons } from "@/lib/bonsVisuel";
import { imageTravail } from "@/lib/visuelBon";
import OperationsTabs from "../components/OperationsTabs";
import { DossiersParMoisACharger } from "../components/DossiersParMois";
import { ChampRecherche } from "../components/BarreListe";
import { BoutonPlein, Icone } from "../components/StyleSection";
import { StatutFacture } from "./factures/ApercuFacture";
import BandeauBons from "./BandeauBons";
import ChiffresBons from "./ChiffresBons";
import ApercuBon, { StatutBon } from "./ApercuBon";

const VUES = [["TABLEAU", "grille", "Tableau"], ["LISTE", "listePlate", "Liste"], ["FACTURES", "document", "Facturés"]];

// Un bon facturé de lib/listeBons.js → même forme qu'une carte
function bonFacture(b) {
  const { taches } = separerPiecesSoumission(b.problemes);
  return {
    id: b.id, numero: b.numero, etat: "FACTURE", client: nomClientBon(b) || "Sans client", dossier: b.client.nom, vehicule: libelleVehicule(b.vehicule), comptoir: b.comptoir,
    travail: (taches[0] || b.problemes[0])?.description || "", autres: Math.max(0, taches.length - 1),
    montant: b.facture?.totalAvecTaxes ?? null, facture: b.facture, date: b.facture?.dateEmission || b.datePrevue || b.creeLe,
  };
}

// cartes : bonsOuverts ; factures : bonsFacturesCourants ; chiffres :
// chiffresBons ; apercuInitial : aperçu du premier bon, chargé avec la page ;
// colonneInitiale : étape demandée (?statut=) ; heure : celle du serveur
export default function BonsClient({ cartes, factures, moisAnciens, chiffres, apercuInitial, colonneInitiale = null, vueInitiale = "TABLEAU", nomEntreprise, heure }) {
  const router = useRouter();
  const [vue, setVue] = useState(vueInitiale);
  const [filtre, setFiltre] = useState(""); // liste : une étape, TRAVAUX (pas encore prêts) ou tout
  const [colonne, setColonne] = useState(colonneInitiale || COLONNES.find((c) => c === "COURS" && cartes.some((x) => colonneDe(x.etat) === c)) || (cartes[0] ? colonneDe(cartes[0].etat) : "COURS")); // téléphone : une étape à la fois
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState(null); // { q, bons, tronque } — réponse du serveur pour la recherche q
  const [choix, setChoix] = useState(null); // bon choisi ; sinon celui de l'aperçu chargé avec la page
  const [ouvert, setOuvert] = useState(false); // aperçu par-dessus la page (petit écran)
  const [message, setMessage] = useState(null); // après une action : { id, texte, alerte }
  const [version, setVersion] = useState(0); // augmente après une action : recharge l'aperçu et les dossiers ouverts
  const [maintenant, setMaintenant] = useState(() => new Date(heure)); // les chronos avancent à l'écran
  const moisCharges = useRef(new Map()); // cle du mois → promesse de ses bons

  useEffect(() => {
    setMaintenant(new Date());
    const minuterie = setInterval(() => setMaintenant(new Date()), 30000);
    return () => clearInterval(minuterie);
  }, [cartes]);

  const resume = useMemo(() => resumeBons(cartes), [cartes]);
  const faits = useMemo(() => factures.map(bonFacture), [factures]);
  const q = recherche.trim().toLowerCase();

  // Recherche : les bons déjà chargés sont filtrés tout de suite, puis le
  // serveur répond avec tout l'historique.
  useEffect(() => {
    if (!q) return;
    let annule = false;
    const minuterie = setTimeout(() => {
      fetch(`/api/bons?recherche=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { if (!annule) setResultats({ q, bons: d.bons, tronque: d.tronque }); })
        .catch(() => { if (!annule) setResultats({ q, bons: null }); });
    }, 300);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [q]);

  function chargerMois(cle) {
    if (!moisCharges.current.has(cle)) {
      const promesse = fetch(`/api/bons?mois=${cle}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => d.bons.map(bonFacture));
      promesse.catch(() => moisCharges.current.delete(cle));
      moisCharges.current.set(cle, promesse);
    }
    return moisCharges.current.get(cle);
  }

  const serveur = q && resultats?.q === q ? resultats : null;
  const trouves = serveur?.bons && new Set(serveur.bons.map((b) => b.id));
  const correspond = (c) => !q || trouves?.has(c.id) || correspondRecherche(q, c.numero, c.client, c.dossier, c.vehicule, c.plaque);
  const ouverts = cartes.filter(correspond);
  const facturesTrouvees = q && serveur?.bons ? serveur.bons.filter((b) => b.statut === "TERMINE").map(bonFacture) : faits.filter(correspond);
  const nbFactures = q ? facturesTrouvees.length : faits.length + moisAnciens.reduce((s, m) => s + m.nombre, 0);
  const deLEtape = (c) => !filtre || (filtre === "TRAVAUX" ? c.etat !== "PRET" : colonneDe(c.etat) === filtre);
  const liste = vue === "FACTURES" ? facturesTrouvees : ouverts.filter(deLEtape);
  const ailleurs = q ? (vue === "FACTURES" ? ouverts.length : facturesTrouvees.length) : 0; // trouvés dans l'autre vue
  const nombre = (c) => ouverts.filter((x) => colonneDe(x.etat) === c).length;

  const affiche = choix ? cartes.find((c) => c.id === choix.id) || faits.find((c) => c.id === choix.id) || choix : cartes.find((c) => c.id === apercuInitial?.id) || cartes[0] || null;

  function ouvrir(c) {
    setChoix(c);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    document.getElementById(`bon-${affiche?.id}`)?.focus({ preventScroll: true });
  }
  function voir(v, f = "") {
    setVue(v);
    setFiltre(f);
  }
  // Cartes du haut : la même une deuxième fois ramène au tableau
  const choixCarte = vue === "FACTURES" ? "FACTURES" : vue === "LISTE" && (filtre === "TRAVAUX" || filtre === "PRET") ? filtre : null;
  const choisirCarte = (c) => (choixCarte === c ? voir("TABLEAU") : c === "FACTURES" ? voir("FACTURES") : voir("LISTE", c));

  // Bon marqué prêt, facturé, photo ajoutée… : tout se relit
  function change(texte, alerte = false) {
    setChoix(affiche);
    setMessage(texte ? { id: affiche.id, texte, alerte } : null);
    moisCharges.current.clear();
    setVersion((v) => v + 1);
    router.refresh();
  }

  function rang(c) {
    const pied = c.etat === "FACTURE" ? { texte: jourBon(c.date) } : piedCarte(c, maintenant);
    const montant = c.montant === null || (c.etat !== "FACTURE" && Math.abs(c.montant) < 0.005) ? "—" : argent(c.montant); // rien d'inscrit encore
    return (
      <div key={c.id} className="rang" aria-current={c.id === affiche?.id || undefined}>
        <span className="num">{c.numero}<i> · {pied.texte}</i></span>
        <span className="qui">
          <button type="button" id={`bon-${c.id}`} onClick={() => ouvrir(c)} aria-label={`Bon ${c.numero}, ${c.client}, ${montant === "—" ? "" : `${montant}, `}${ETATS_BON[c.etat].libelle}`}>{c.client}</button>
          <small>{c.vehicule || (c.comptoir ? "Facture comptoir" : "Sans véhicule")}</small>
        </span>
        <span className="travail">{c.travail}{c.autres > 0 && <small> +{c.autres}</small>}</span>
        <span className={`date${pied.alerte ? ` ${pied.alerte}` : ""}`}>{pied.texte}</span>
        <span className="montant"><b>{montant}</b></span>
        <span className="etat">{c.facture ? <StatutFacture facture={c.facture} /> : <StatutBon etat={c.etat} />}</span>
      </div>
    );
  }

  const vide = liste.length === 0 && !(vue === "FACTURES" && !q && moisAnciens.length > 0);
  const recherchant = !!q && !serveur;
  // Au téléphone, une recherche montre l'étape où elle trouve quelque chose
  const etapeVue = q && !nombre(colonne) ? COLONNES.find((c) => nombre(c) > 0) || colonne : colonne;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauBons cartes={cartes} maintenant={maintenant} />
      </div>
      <OperationsTabs bandeau={false} />
      <div className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <ChiffresBons resume={resume} prets={cartes.filter((c) => c.etat === "PRET")} chiffres={chiffres} choix={choixCarte} onChoix={choisirCarte} />
        <div className={`factures-grille bons-grille${affiche ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Bons de commande">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {VUES.map(([cle, icone, nom]) => (
                  <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => voir(cle)}><Icone nom={icone} taille={15} />{nom}{cle === "FACTURES" && <span>{nbFactures}</span>}</button>
                ))}
              </div>
              <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Bon, client, véhicule…" label="Chercher un bon" />
            </div>
            {ailleurs > 0 && (
              <p className="note">{ailleurs} {ailleurs > 1 ? "bons" : "bon"} {vue === "FACTURES" ? "ouvert" : "facturé"}{ailleurs > 1 ? "s correspondent" : " correspond"} aussi — <button type="button" onClick={() => voir(vue === "FACTURES" ? "LISTE" : "FACTURES")}>voir</button></p>
            )}

            {vue === "TABLEAU" && (cartes.length > 0 || q) && (
              <>
                <div className="etats-bons" role="group" aria-label="Étape à afficher">
                  {COLONNES.map((c) => <button key={c} type="button" aria-pressed={etapeVue === c} onClick={() => setColonne(c)} style={{ "--c": ETATS_BON[c].couleur }}>{ETATS_BON[c].libelle}<b>{nombre(c)}</b></button>)}
                </div>
                <div className="tableau-bons">
                  {COLONNES.map((c) => (
                    <section key={c} className={`colonne${etapeVue === c ? " montre" : ""}`} style={{ "--c": ETATS_BON[c].couleur }} aria-label={ETATS_BON[c].libelle}>
                      <h2><Icone nom={ETATS_BON[c].icone} taille={17} couleur={ETATS_BON[c].couleur} />{ETATS_BON[c].libelle}<b>{nombre(c)}</b></h2>
                      {ouverts.filter((x) => colonneDe(x.etat) === c).map((x) => <CarteAtelier key={x.id} c={x} choisie={x.id === affiche?.id} maintenant={maintenant} onClick={() => ouvrir(x)} />)}
                      {nombre(c) === 0 && <p>{q ? "Rien ici pour cette recherche" : "Aucun bon"}</p>}
                    </section>
                  ))}
                </div>
              </>
            )}

            {vue === "LISTE" && (
              <div className="puces" role="group" aria-label="Étape à afficher">
                {COLONNES.map((c) => {
                  const actif = filtre === c || (filtre === "TRAVAUX" && c !== "PRET");
                  return <button key={c} type="button" aria-pressed={actif} onClick={() => setFiltre(filtre === c ? "" : c)}><i style={{ background: ETATS_BON[c].couleur }} />{ETATS_BON[c].libelle}<b>{nombre(c)}</b></button>;
                })}
              </div>
            )}
            {vue !== "TABLEAU" && !vide && (
              <div className="rang tete" aria-hidden="true">
                <span className="num">Numéro</span><span>Client</span><span className="travail">Travail</span><span className="date">{vue === "FACTURES" ? "Facturé" : "Suivi"}</span><span className="montant">Montant</span><span>État</span>
              </div>
            )}
            {vue === "FACTURES" && !q && liste.length > 0 && (
              <h2 className="mois">{libelleMois(cleMoisQuebec(maintenant))}<span>{liste.length}</span><b>{argent(liste.reduce((s, c) => s + (c.montant || 0), 0))}</b></h2>
            )}
            {vue !== "TABLEAU" && liste.map(rang)}
            {vue === "FACTURES" && !q && <DossiersParMoisACharger mois={moisAnciens} charger={chargerMois} carte={rang} version={version} plat />}
            {serveur?.tronque && <p className="note">Seuls les {serveur.bons.length} bons les plus récents qui correspondent sont affichés — précise la recherche pour en trouver un plus ancien.</p>}
            {recherchant && vue === "FACTURES" && liste.length === 0 && <p className="note">Recherche dans tout l&apos;historique…</p>}
            {!recherchant && (vue === "TABLEAU" ? !cartes.length && !q : vide) && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--marque) 14%, transparent)" }}><Icone nom="outils" taille={26} couleur="var(--marque)" /></span>
                <p>
                  {q ? `Aucun bon ne correspond à « ${recherche.trim()} » ici.`
                    : vue === "FACTURES" ? "Aucun bon facturé encore."
                    : filtre ? "Aucun bon à cette étape."
                    : "Aucun bon ouvert pour le moment."}
                </p>
                {!q && vue !== "FACTURES" && !filtre && <div style={{ marginTop: 14 }}><BoutonPlein href="/secretaire/nouveau" icone="plus">Nouveau bon</BoutonPlein></div>}
              </div>
            )}
          </section>
          {affiche && (
            <ApercuBon
              bon={affiche} initial={apercuInitial} ouvert={ouvert} version={version} maintenant={maintenant} nomEntreprise={nomEntreprise}
              message={message?.id === affiche.id ? message : null} onChange={change} onFermer={fermer}
            />
          )}
        </div>
      </div>
    </>
  );
}

// Une carte du tableau : la pièce du travail, le client, le travail, le
// véhicule, le temps fait sur le temps prévu, et le montant avec taxes
function CarteAtelier({ c, choisie, maintenant, onClick }) {
  const pied = piedCarte(c, maintenant);
  const fait = heuresFaites(c, maintenant);
  return (
    <button type="button" id={`bon-${c.id}`} className="carte-atelier" aria-current={choisie || undefined} onClick={onClick}>
      <span className="photo">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imageTravail(c.vignette)} alt="" width={96} height={96} loading="lazy" decoding="async" /></span>
      <span className="qui"><small>{c.numero}{c.etat === "TRAVAIL" && <em><i />au travail</em>}</small><b>{c.client}</b></span>
      <span className="travail">{c.travail || "Aucun travail inscrit"}{c.autres > 0 && <small> +{c.autres}</small>}<span>{c.vehicule || (c.comptoir ? "Facture comptoir" : "Sans véhicule")}</span></span>
      {colonneDe(c.etat) === "COURS" && c.prevu > 0 && <span className="temps"><i><u style={{ width: `${Math.min(100, (fait / c.prevu) * 100)}%`, background: fait > c.prevu ? "var(--danger)" : undefined }} /></i></span>}
      {c.bo > 0 && <span className="bo">{c.bo > 1 ? `${c.bo} pièces` : "Pièce"} à recevoir</span>}
      <span className="bas">
        <small className={pied.alerte || undefined}>{pied.texte}</small>
        {Math.abs(c.montant) > 0.005 && <b title={c.estEstime ? "Total prévu, avec taxes" : "Total à ce jour, avec taxes"}>{argent(c.montant, 0)}</b>}
      </span>
    </button>
  );
}
