"use client";

// Onglet Factures de Bons de commande / Factures : en tête, les factures les
// plus anciennes à encaisser (BandeauFactures.js), puis les quatre chiffres
// (ChiffresFactures.js), la liste — choix Impayées / Payées / Annulées /
// Toutes, recherche, âge des impayées — et, à côté, l'aperçu de la facture
// choisie (ApercuFacture.js), où elle s'encaisse. Styles : .factures-*,
// globals.css ; calculs : lib/facturesVisuel.js.
//
// La page ne reçoit que les factures impayées et celles de ce mois-ci, plus
// le résumé des mois passés (moisAnciens), dont les dossiers se chargent à
// l'ouverture — voir lib/listeFactures.js. La recherche passe par le serveur
// pour couvrir tout l'historique.

import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { nomClientBon } from "@/lib/nomClient";
import { cleMoisQuebec, libelleMois } from "@/lib/regroupementDates";
import { correspondRecherche } from "@/lib/recherche";
import { argent } from "@/lib/format";
import { libelleVehicule } from "@/lib/vehicules";
import OperationsTabs from "../../components/OperationsTabs";
import { DossiersParMoisACharger } from "../../components/DossiersParMois";
import { Icone } from "../../components/StyleSection";
import { ChoixVue, ChampRecherche } from "../../components/BarreListe";
import {
  ETATS_FACTURE, VUES_FACTURES, TRANCHES_AGE, ORDRE_TRANCHES, FILTRE_PARTIEL, RETARD_JOURS,
  dateFacture, echeanceFacture, estPartielle, estRetour, etatFacture, facturationAnnee, filtrerFactures, joursRetard, ordonnerImpayees, resumeFactures, soldeFacture,
} from "@/lib/facturesVisuel";
import BandeauFactures from "./BandeauFactures";
import { AnneeFactures, CartesFactures } from "./ChiffresFactures";
import ApercuFacture, { StatutFacture } from "./ApercuFacture";

const VUES_URL = { impayees: "IMPAYEE", payees: "PAYEE", annulees: "ANNULEE", toutes: "TOUTES" };
const URL_DE_VUE = { IMPAYEE: "impayees", PAYEE: "payees", ANNULEE: "annulees", TOUTES: "toutes" };

// chiffres : chiffresFactures (lib/listeFactures.js) ; vueInitiale : impayees |
// payees | annulees | toutes (?vue=) ; apercuInitial : aperçu de la première
// impayée, chargé avec la page
export default function FacturesClient({ factures, moisAnciens, chiffres, comptesTresorerie, bonsPrets = 0, apercuInitial = null, vueInitiale = "impayees" }) {
  const router = useRouter();
  const [vue, setVue] = useState(VUES_URL[vueInitiale] || "IMPAYEE");
  const [filtre, setFiltre] = useState(""); // sous-filtre des impayées : RETARD, tranche d'âge, PARTIEL ou RETOUR
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState(null); // { q, factures, tronque } — réponse du serveur pour la recherche q
  const [choix, setChoix] = useState(null); // facture choisie ; sinon la première de la liste
  const [ouvert, setOuvert] = useState(false); // aperçu par-dessus la page (petit écran)
  const [encaissement, setEncaissement] = useState(false);
  const [message, setMessage] = useState(null); // après un paiement : { id, texte, alerte }
  const [version, setVersion] = useState(0); // augmente après un paiement : recharge l'aperçu et les dossiers ouverts
  const moisCharges = useRef(new Map()); // cle du mois → promesse de ses factures

  const encaisse = chiffres.encaisse[5].total;
  const resume = useMemo(() => resumeFactures(factures, moisAnciens, { encaisse }), [factures, moisAnciens, encaisse]);
  const annee = useMemo(() => facturationAnnee(factures, moisAnciens), [factures, moisAnciens]);
  const impayees = useMemo(() => ordonnerImpayees(factures), [factures]);
  const aEncaisser = impayees.filter((f) => !estRetour(f)); // la plus ancienne d'abord

  const q = recherche.trim().toLowerCase();

  // Recherche : les factures déjà chargées sont filtrées tout de suite, puis
  // le serveur répond avec tout l'historique.
  useEffect(() => {
    if (!q) return;
    let annule = false;
    const minuterie = setTimeout(() => {
      fetch(`/api/factures?recherche=${encodeURIComponent(q)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { if (!annule) setResultats({ q, factures: d.factures, tronque: d.tronque }); })
        .catch(() => { if (!annule) setResultats({ q, factures: null }); });
    }, 300);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [q]);

  // L'aperçu suit la liste : la première, jusqu'à ce qu'on en choisisse une
  function filtrer(v, f = "") {
    setVue(v);
    setFiltre(f);
    setChoix(null);
    setEncaissement(false);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", URL_DE_VUE[v]);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  const basculerFiltre = (cle) => filtrer("IMPAYEE", vue === "IMPAYEE" && filtre === cle ? "" : cle);

  function chargerMois(cle) {
    if (!moisCharges.current.has(cle)) {
      const promesse = fetch(`/api/factures?mois=${cle}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => d.factures);
      promesse.catch(() => moisCharges.current.delete(cle));
      moisCharges.current.set(cle, promesse);
    }
    return moisCharges.current.get(cle).then((liste) => (vue === "TOUTES" ? liste : liste.filter((f) => f.statut === vue)));
  }

  const serveur = q && resultats?.q === q ? resultats : null;
  const rechercheEnCours = !!q && !serveur;
  const source = !q ? factures : serveur?.factures || factures.filter((f) => correspondRecherche(q, f.numero, nomClientBon(f.bon), f.bon.client.nom, f.bon.numero));
  const trouvees = filtrerFactures(source, { vue, filtre });
  // Recherche : combien sont dans une autre vue
  const ailleurs = q && vue !== "TOUTES" ? source.filter((f) => f.statut !== vue).length : 0;

  // Impayées : la plus ancienne d'abord (c'est la liste de travail, toutes
  // chargées avec la page). Autres vues : celles de ce mois-ci, puis un
  // dossier par mois passé, chargé à l'ouverture ; une recherche montre tout.
  const moisCourant = cleMoisQuebec(new Date());
  const liste = vue === "IMPAYEE" ? ordonnerImpayees(trouvees) : q ? trouvees : trouvees.filter((f) => cleMoisQuebec(f.dateEmission) === moisCourant);
  const parMois = vue !== "IMPAYEE" && !q;
  const dossiers = !parMois ? [] : moisAnciens.flatMap(({ cle, statuts }) => {
    const retenus = Object.entries(statuts).filter(([statut]) => vue === "TOUTES" || statut === vue);
    const nombre = retenus.reduce((s, [, r]) => s + r.nombre, 0);
    const total = retenus.filter(([statut]) => vue === "ANNULEE" || statut !== "ANNULEE").reduce((s, [, r]) => s + r.total, 0);
    return nombre > 0 ? [{ cle, nombre, resume: argent(total) }] : [];
  });
  const totalListe = liste.filter((f) => vue === "ANNULEE" || f.statut !== "ANNULEE").reduce((s, f) => s + f.totalAvecTaxes, 0);

  const affichee = choix ? factures.find((f) => f.id === choix.id) || choix : liste[0] || null;

  function ouvrir(f, encaisser = false) {
    setChoix(f);
    setEncaissement(encaisser);
    setMessage(null);
    setOuvert(true);
  }
  function fermer() {
    setOuvert(false);
    setEncaissement(false);
    document.getElementById(`facture-${affichee?.id}`)?.focus({ preventScroll: true });
  }
  function chercher(texte) {
    if (!choix && affichee) setChoix(affichee); // l'aperçu ne change pas à chaque lettre
    setRecherche(texte);
  }

  async function encaisserFacture(paiements) {
    const f = affichee;
    const res = await fetch(`/api/factures/${f.id}/paiements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paiements, excedentEnCredit: true }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.erreur || "Erreur.";
    setMessage({
      id: f.id, alerte: !!data.avertissementComptable,
      texte: data.avertissementComptable
        ? `Paiement enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`
        : `Paiement de ${argent(paiements.reduce((s, p) => s + p.montant, 0))} enregistré.`,
    });
    setChoix(f);
    setEncaissement(false);
    moisCharges.current.clear();
    setVersion((v) => v + 1);
    router.refresh();
    return null;
  }

  function ligne(f) {
    const etat = etatFacture(f);
    const impayee = etat === "A_PAYER" || etat === "RETARD";
    const nom = nomClientBon(f.bon) || "Sans client";
    const vehicule = libelleVehicule(f.bon.vehicule);
    const montant = argent(vue === "IMPAYEE" ? Math.abs(soldeFacture(f)) : f.totalAvecTaxes);
    const date = f.statut === "PAYEE" && vue === "PAYEE" ? f.datePaiement : impayee && echeanceFacture(f);
    return (
      <div key={f.id} className="rang" aria-current={f.id === affichee?.id || undefined}>
        <span className="num">{f.numero}<i> · {dateFacture(f.dateEmission)}</i></span>
        <span className="qui">
          <button type="button" id={`facture-${f.id}`} onClick={() => ouvrir(f)} aria-label={`Facture ${f.numero}, ${nom}, ${montant}, ${ETATS_FACTURE[etat].court}`}>{nom}</button>
          <small>{q || !vehicule ? `Bon ${f.bon.numero}${vehicule ? ` · ${vehicule}` : ""}` : vehicule}</small>
        </span>
        <span className="date">{dateFacture(f.dateEmission)}</span>
        <span className={`echeance${etat === "RETARD" ? " retard" : ""}`}>{date ? dateFacture(date) : "—"}</span>
        <span className={`montant${f.statut === "ANNULEE" ? " annulee" : ""}`}>
          <b>{montant}</b>
          {estPartielle(f) && <small>{vue === "IMPAYEE" ? `sur ${argent(f.totalAvecTaxes)}` : `reste ${argent(soldeFacture(f))}`}</small>}
        </span>
        <span className="etat"><StatutFacture facture={f} /></span>
        <span className="action">{impayee && <button type="button" onClick={() => ouvrir(f, true)} aria-label={`Encaisser la facture ${f.numero}`}>Encaisser</button>}</span>
      </div>
    );
  }

  const puces = [
    ...ORDRE_TRANCHES.map((t) => ({ cle: t, info: TRANCHES_AGE[t], n: resume.tranches[t].n, valeur: argent(resume.tranches[t].total, 0) })),
    { cle: "PARTIEL", info: FILTRE_PARTIEL, n: resume.partiel, valeur: resume.partiel },
    { cle: "RETOUR", info: ETATS_FACTURE.RETOUR, n: resume.retour.n, valeur: resume.retour.n },
  ].filter((p) => p.n > 0 || filtre === p.cle);
  const vide = !rechercheEnCours && liste.length === 0 && dossiers.length === 0;
  const toutPaye = vue === "IMPAYEE" && !q && !filtre && resume.TOUTES.n > 0;

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauFactures resume={resume} aEncaisser={aEncaisser} encaisse={encaisse} bonsPrets={bonsPrets} />
      </div>
      <OperationsTabs bandeau={false} />
      <div className="conteneur-page-large" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <CartesFactures
          resume={resume} annee={annee} chiffres={chiffres} vieille={aEncaisser.length ? joursRetard(aEncaisser[0]) : 0}
          choix={vue !== "IMPAYEE" ? null : filtre === "RETARD" ? "RETARD" : !filtre ? "ENCAISSER" : null}
          onChoix={(c) => (c === "RETARD" ? basculerFiltre("RETARD") : filtrer("IMPAYEE"))}
        />
        <div className={`factures-grille${affichee ? "" : " sans-apercu"}`}>
          <section className="factures-liste" aria-label="Liste des factures">
            <div className="barre-liste">
              <ChoixVue
                label="Factures à afficher" vue={vue} onVue={(v) => filtrer(v)}
                vues={["IMPAYEE", "PAYEE", "ANNULEE", "TOUTES"].map((v) => ({ cle: v, libelle: VUES_FACTURES[v].libelle, n: resume[v].n, titre: `${argent(resume[v].total)}${v === "IMPAYEE" ? " à encaisser" : ""}` }))}
              />
              <ChampRecherche valeur={recherche} onChange={chercher} placeholder="Facture, bon, client…" label="Chercher une facture" />
            </div>
            {vue === "IMPAYEE" && puces.length > 0 && (
              <div className="puces" role="group" aria-label="Âge des factures impayées">
                <span>Émises depuis</span>
                {puces.map(({ cle, info, valeur }) => (
                  <button key={cle} type="button" aria-pressed={filtre === cle} onClick={() => basculerFiltre(cle)} title={info.libelle}>
                    <i style={{ background: info.couleur }} />{info.court}<b>{valeur}</b>
                  </button>
                ))}
              </div>
            )}
            {ailleurs > 0 && (
              <p className="note">{ailleurs} autre{ailleurs > 1 ? "s" : ""} dans les autres vues — <button type="button" onClick={() => filtrer("TOUTES")}>tout voir</button></p>
            )}
            {!vide && (
              <div className="rang tete" aria-hidden="true">
                <span>Numéro</span><span>Client</span><span className="date">Émise</span><span>{vue === "PAYEE" ? "Payée le" : "Échéance"}</span><span className="montant">{vue === "IMPAYEE" ? "Solde" : "Montant"}</span><span>Statut</span><span />
              </div>
            )}
            {parMois && liste.length > 0 && (
              <h2 className="mois">{libelleMois(moisCourant)}<span>{liste.length}</span><b>{argent(totalListe)}</b></h2>
            )}
            {liste.map(ligne)}
            <DossiersParMoisACharger key={vue} mois={dossiers} charger={chargerMois} carte={ligne} version={version} plat />
            {serveur?.tronque && <p className="note">Seules les {serveur.factures.length} factures les plus récentes qui correspondent sont affichées — précise la recherche pour en trouver une plus ancienne.</p>}
            {rechercheEnCours && liste.length === 0 && <p className="note">Recherche dans tout l&apos;historique…</p>}
            {vue === "IMPAYEE" && liste.length > 0 && !q && <p className="note">Échéance : {RETARD_JOURS} jours après l&apos;émission.</p>}
            {vide && (
              <div className="vide">
                <span style={{ background: toutPaye ? "var(--success-fond)" : "color-mix(in srgb, var(--marque) 14%, transparent)" }}>
                  <Icone nom={toutPaye ? "crochet" : "document"} taille={26} couleur={toutPaye ? "var(--success)" : "var(--marque)"} />
                </span>
                <p>
                  {q ? `Aucune facture ne correspond à « ${recherche.trim()} » ici.`
                    : toutPaye ? "Aucune facture impayée : tout est encaissé."
                    : filtre ? "Aucune facture dans ce filtre."
                    : resume.TOUTES.n ? "Aucune facture pour ce choix."
                    : "Aucune facture pour le moment : fais-en une avec « Nouvelle facture », en haut."}
                </p>
              </div>
            )}
          </section>
          {affichee && (
            <ApercuFacture
              facture={affichee} initial={apercuInitial} comptesTresorerie={comptesTresorerie} ouvert={ouvert} encaissement={encaissement} version={version}
              message={message?.id === affichee.id ? message : null}
              onEncaissement={(v) => { setChoix(affichee); setMessage(null); setEncaissement(v); }}
              onEncaisser={encaisserFacture} onFermer={fermer}
            />
          )}
          <AnneeFactures annee={annee} delai={chiffres.delai} />
        </div>
      </div>
    </>
  );
}
