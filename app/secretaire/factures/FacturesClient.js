"use client";

// Onglet Factures de Bons de commande / Factures : en tête, le bureau de la
// facturation illustré (EcheancierFactures.js) — l'échéancier des impayées
// par âge —, puis le choix Impayées / Payées / Annulées / Toutes avec ses
// sous-filtres (lib/facturesVisuel.js) et les cartes des factures.
//
// La page ne reçoit que les factures impayées et celles de ce mois-ci, plus
// le résumé des mois passés (moisAnciens), dont les dossiers se chargent à
// l'ouverture — voir lib/listeFactures.js. La recherche passe par le serveur
// pour couvrir tout l'historique.

import { useState, useEffect, useRef, useMemo } from "react";
import { nomClientBon } from "@/lib/nomClient";
import { useRouter } from "next/navigation";
import FormulaireEncaissement from "../../components/FormulaireEncaissement";
import { regrouperParJour, cleMoisQuebec } from "@/lib/regroupementDates";
import DossiersParMois, { DossiersParMoisACharger } from "../../components/DossiersParMois";
import { correspondRecherche } from "@/lib/recherche";
import { argent } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { libelleVehicule } from "@/lib/vehicules";
import { CLIENT } from "@/lib/client";
import { Icone, Pastille, FOND_MARQUE } from "../../components/StyleSection";
import HeroRue from "../../components/HeroRue";
import TuileVehicule from "../../components/TuileVehicule";
import EcheancierFactures from "./EcheancierFactures";
import {
  ETATS_FACTURE, VUES_FACTURES, TRANCHES_AGE, ORDRE_TRANCHES, FILTRE_PARTIEL, RETARD_JOURS,
  etatFacture, couleurFacture, joursDepuis, soldeFacture, estPartielle, trancheAge, ageLisible,
  correspondFiltre, filtrerFactures, groupesImpayees, resumeFactures, phraseFactures, fichesEcheancier,
} from "@/lib/facturesVisuel";

const VUES_URL = { impayees: "IMPAYEE", payees: "PAYEE", annulees: "ANNULEE", toutes: "TOUTES" };
const URL_DE_VUE = { IMPAYEE: "impayees", PAYEE: "payees", ANNULEE: "annulees", TOUTES: "toutes" };
const DATE_LONGUE = { timeZone: "America/Toronto", day: "numeric", month: "long", year: "numeric" };
const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });
const vr = CLIENT.typeVehicules === "vr";
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
// Cartes d'un groupe : deux colonnes au bureau, une au téléphone
const GRILLE_GROUPE = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))", gap: 10, alignItems: "start" };

// visuel : ciel du moment et prénom ; encaisse : paiements reçus ce mois-ci ;
// vueInitiale : impayees | payees | annulees | toutes (?vue=) ; entre : les
// onglets des Opérations et la facturation, rendus par la page entre
// l'en-tête et la liste
export default function FacturesClient({ factures, moisAnciens, totaux, comptesTresorerie, encaisse = 0, nomEntreprise = "", visuel, vueInitiale = "impayees", entre = null }) {
  const router = useRouter();
  const [vue, setVue] = useState(VUES_URL[vueInitiale] || "IMPAYEE");
  const [filtre, setFiltre] = useState(""); // sous-filtre des impayées : tranche d'âge, PARTIEL ou RETOUR
  const [choisie, setChoisie] = useState(null); // facture montrée depuis l'échéancier
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState(null); // { q, factures, tronque } — réponse du serveur pour la recherche q
  const [avertissement, setAvertissement] = useState("");
  const [factureAPayer, setFactureAPayer] = useState(null); // id de la facture en train d'être marquée payée
  const [version, setVersion] = useState(0); // augmente après un paiement : recharge les dossiers ouverts
  const moisCharges = useRef(new Map()); // cle du mois → promesse de ses factures

  const resume = useMemo(() => resumeFactures(factures, moisAnciens, { encaisse }), [factures, moisAnciens, encaisse]);
  const fiches = useMemo(() => fichesEcheancier(factures, new Date(), (f) => nomClientBon(f.bon)), [factures]);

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

  // Fiche de l'échéancier : les impayées, puis sa carte en vue, surlignée
  useEffect(() => {
    if (!choisie) return;
    const t = setTimeout(() => document.getElementById(`facture-${choisie}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    return () => clearTimeout(t);
  }, [choisie, vue]);

  function choisirVue(v) {
    setVue(v);
    setFiltre("");
    setChoisie(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", URL_DE_VUE[v]);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  function choisirTranche(cle) {
    if (vue !== "IMPAYEE") choisirVue("IMPAYEE");
    setRecherche("");
    setChoisie(null);
    setFiltre((f) => (f === cle ? "" : cle));
  }
  function montrerFacture(id) {
    if (vue !== "IMPAYEE") choisirVue("IMPAYEE");
    setFiltre("");
    setRecherche("");
    setChoisie(id);
  }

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
  const facturesFiltrees = filtrerFactures(source, { vue, filtre });
  // Recherche : combien sont dans une autre vue
  const ailleurs = q && vue !== "TOUTES" ? source.filter((f) => f.statut !== vue).length : 0;
  const compteFiltre = (f) => factures.filter((x) => x.statut === "IMPAYEE" && correspondFiltre(x, f)).length;

  // Impayées : par tranche d'âge, la plus vieille d'abord (c'est la liste de
  // travail, toutes chargées avec la page). Autres vues : les factures du
  // mois en cours une par une, par jour ; les plus anciennes dans un dossier
  // repliable par mois d'émission, chargé à l'ouverture hors recherche.
  const moisCourant = cleMoisQuebec(new Date());
  const estAncienne = (f) => cleMoisQuebec(f.dateEmission) < moisCourant;
  const parTranche = vue === "IMPAYEE";
  const anciennes = !parTranche && q && vue === "TOUTES" ? facturesFiltrees.filter(estAncienne) : [];
  const recentes = parTranche ? [] : !q && vue === "TOUTES" ? facturesFiltrees.filter((f) => !estAncienne(f)) : facturesFiltrees.filter((f) => !anciennes.includes(f));
  const totalSansAnnulees = (liste) => liste.filter((f) => f.statut !== "ANNULEE").reduce((s, f) => s + f.totalAvecTaxes, 0);
  const dossiersACharger = q || parTranche ? [] : moisAnciens.flatMap(({ cle, statuts }) => {
    const retenus = Object.entries(statuts).filter(([statut]) => vue === "TOUTES" || statut === vue);
    const nombre = retenus.reduce((s, [, r]) => s + r.nombre, 0);
    const total = retenus.filter(([statut]) => statut !== "ANNULEE").reduce((s, [, r]) => s + r.total, 0);
    return nombre > 0 ? [{ cle, nombre, resume: `${argent(total)}` }] : [];
  });

  async function encaisser(id, paiements) {
    setAvertissement("");
    const res = await fetch(`/api/factures/${id}/paiements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paiements, excedentEnCredit: true }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.erreur || "Erreur.";
    if (data.avertissementComptable) {
      setAvertissement(`Paiement enregistré, mais aucune écriture comptable créée : ${data.avertissementComptable}.`);
    }
    setFactureAPayer(null);
    moisCharges.current.clear();
    setVersion((v) => v + 1);
    router.refresh();
    return null;
  }

  function carteFacture(f) {
    const etat = etatFacture(f);
    const info = ETATS_FACTURE[etat];
    const couleur = couleurFacture(f);
    const jours = joursDepuis(f.dateEmission);
    const impayee = f.statut === "IMPAYEE";
    const retour = etat === "RETOUR";
    const partielle = estPartielle(f);
    const solde = soldeFacture(f);
    const surlignee = choisie === f.id;
    const vehicule = libelleVehicule(f.bon.vehicule);
    const tranche = impayee && !retour ? TRANCHES_AGE[trancheAge(jours)] : null;
    const mode = f.modePaiement && LABEL_MODE_PAIEMENT[f.modePaiement];
    return (
      <article
        key={f.id} id={`facture-${f.id}`}
        onClick={() => router.push(`/bons/${f.bon.id}`)}
        className="carte-lien"
        style={{
          position: "relative", overflow: "hidden", cursor: "pointer", borderRadius: 16, padding: "14px 16px 14px 20px", minWidth: 0,
          background: `linear-gradient(160deg, color-mix(in srgb, ${couleur} 7%, var(--surface)) 0%, var(--surface) 55%)`,
          border: `1px solid ${surlignee ? couleur : etat === "RETARD" ? `color-mix(in srgb, ${couleur} 45%, var(--border))` : "var(--border)"}`,
          boxShadow: surlignee ? `0 0 0 3px color-mix(in srgb, ${couleur} 30%, transparent)` : undefined,
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: couleur }} />
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          {f.bon.vehiculeId ? <TuileVehicule cle={f.bon.vehiculeId} vr={vr} taille={46} /> : (
            <span aria-hidden="true" style={{ width: 46, height: 46, borderRadius: 12, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 21, background: `color-mix(in srgb, ${couleur} 15%, var(--surface))` }}>{info.icone}</span>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                Facture #{f.numero} · {DATE_COURTE.format(new Date(f.dateEmission))}
              </span>
              <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
                {partielle && <Pastille couleur={FILTRE_PARTIEL.couleur} fond={`color-mix(in srgb, ${FILTRE_PARTIEL.couleur} 14%, transparent)`}>½ Partiel</Pastille>}
                <Pastille couleur={couleur} fond={`color-mix(in srgb, ${couleur} 14%, transparent)`}>{etat === "RETARD" ? `${jours} jours` : info.court}</Pastille>
              </span>
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nomClientBon(f.bon)}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              Bon #{f.bon.numero}{vehicule ? ` · ${vehicule}` : ""}
            </div>
          </div>
        </div>

        {/* Paiement partiel : ce qui est payé sur le total */}
        {partielle && f.totalAvecTaxes > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ height: 7, borderRadius: 999, background: `color-mix(in srgb, ${couleur} 16%, var(--bg))`, overflow: "hidden" }}>
              <div style={{ width: `${Math.min(100, (f.montantPaye / f.totalAvecTaxes) * 100)}%`, height: "100%", background: "var(--success)", borderRadius: 999 }} />
            </div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 3 }}>
              Payé {argent(f.montantPaye)} sur {argent(f.totalAvecTaxes)}
            </div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.45, minWidth: 0 }}>
            {impayee && !retour && (
              <span style={{ display: "block", fontWeight: etat === "RETARD" ? 700 : 500, color: etat === "RETARD" ? couleur : "var(--text-muted)" }}>
                Émise {ageLisible(jours)}{etat === "RETARD" ? ` — ${tranche.court}` : ""}
              </span>
            )}
            {retour && <span style={{ display: "block", fontWeight: 700, color: couleur }}>↩ À remettre au client — sur le bon</span>}
            {f.statut === "PAYEE" && (
              <span style={{ display: "block", color: "var(--success)", fontWeight: 600 }}>
                ✅ Payée{f.datePaiement ? ` le ${new Date(f.datePaiement).toLocaleDateString("fr-CA", DATE_LONGUE)}` : ""}{mode ? ` · ${mode}` : ""}
              </span>
            )}
            {f.statut === "PAYEE" && f.referenceVersement && <span style={{ display: "block" }}>Réf. {f.referenceVersement}</span>}
            {f.statut === "ANNULEE" && <span style={{ display: "block" }}>Facture annulée</span>}
          </span>
          <span style={{ textAlign: "right", marginLeft: "auto" }}>
            <span style={{
              fontSize: 21, fontWeight: 800, fontVariantNumeric: "tabular-nums",
              color: f.statut === "PAYEE" ? "var(--success)" : f.statut === "ANNULEE" ? "var(--text-muted)" : retour ? couleur : etat === "RETARD" ? couleur : "var(--text)",
              textDecoration: f.statut === "ANNULEE" ? "line-through" : "none",
            }}>
              {argent(impayee && !retour ? solde : retour ? -f.totalAvecTaxes : f.totalAvecTaxes)}
            </span>
            <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>
              {impayee && !retour ? (partielle ? "solde à encaisser" : "à encaisser, taxes incluses") : retour ? "à remettre" : "taxes incluses"}
            </span>
          </span>
        </div>

        {impayee && !retour && factureAPayer !== f.id && (
          <button
            onClick={(e) => { e.stopPropagation(); setFactureAPayer(f.id); }}
            style={{ marginTop: 12, width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13.5, fontWeight: 700, padding: "10px 14px", borderRadius: 12, border: "none", background: "var(--success)", color: "#fff", cursor: "pointer", fontFamily: "inherit" }}
          >
            <Icone nom="crochet" taille={17} /> {partielle ? "Encaisser le solde" : "Marquer payée"}
          </button>
        )}
        {factureAPayer === f.id && (
          <div onClick={(e) => e.stopPropagation()}>
            <FormulaireEncaissement
              comptesTresorerie={comptesTresorerie} solde={solde}
              onConfirmer={(paiements) => encaisser(f.id, paiements)}
              onAnnuler={() => setFactureAPayer(null)}
              excedentEnCredit
            />
          </div>
        )}
      </article>
    );
  }

  const enteteGroupe = (cle, libelle, couleur, n, total) => (
    <div key={`t-${cle}`} style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 6, marginTop: 6, padding: "0 2px", flexWrap: "wrap" }}>
      {couleur && <span style={{ width: 9, height: 9, borderRadius: 3, background: couleur }} />}
      <span style={{ fontSize: 12, fontWeight: 700, color: couleur || "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{libelle}</span>
      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>({n}) · {argent(total)}</span>
      <span style={{ flex: 1, height: 1, background: "var(--border)", minWidth: 20 }} />
    </div>
  );

  const aPayer = resume.IMPAYEE.n - resume.retour.n;
  const puces = [
    aPayer > 0 ? `🧾 ${aPayer} à encaisser` : "✅ Tout est payé",
    resume.retard.n > 0 && `⏰ ${resume.retard.n} en retard (${argent(resume.retard.total, 0)})`,
    resume.partiel > 0 && `½ ${pluriel(resume.partiel, "paiement")} partiel${resume.partiel > 1 ? "s" : ""}`,
    resume.retour.n > 0 && `↩ ${resume.retour.n} à remettre`,
    resume.encaisse > 0.005 && `💵 ${argent(resume.encaisse, 0)} encaissés ce mois-ci`,
    resume.moisCourant.n > 0 && `📄 ${pluriel(resume.moisCourant.n, "facture")} ce mois-ci (${argent(resume.moisCourant.total, 0)})`,
  ].filter(Boolean);

  return (
    <>
      {visuel && (
        <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
          <HeroRue
            visuel={visuel} badge="🧾 FACTURES" phrase={phraseFactures(resume)} puces={puces}
            scene={<EcheancierFactures fiches={fiches} resume={resume} tranche={vue === "IMPAYEE" && TRANCHES_AGE[filtre] ? filtre : null} visuel={visuel} nomEntreprise={nomEntreprise}
              onTranche={choisirTranche} onFiche={montrerFacture} onPayees={() => choisirVue("PAYEE")} />}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px", marginTop: 12, fontSize: 12.5, fontWeight: 600, textShadow: "none" }}>
              {ORDRE_TRANCHES.map((t) => (
                <span key={t} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 14, height: 9, borderRadius: 2, background: TRANCHES_AGE[t].couleur, border: "1px solid #fff" }} />{TRANCHES_AGE[t].court}
                </span>
              ))}
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 14, height: 9, borderRadius: 2, background: FILTRE_PARTIEL.couleur, border: "1px solid #fff" }} />{FILTRE_PARTIEL.court}
              </span>
            </div>
          </HeroRue>
        </div>
      )}
      {entre}
      <div className="conteneur-page-large" style={{ padding: 16, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {avertissement && <p style={{ fontSize: 13, color: "var(--accent-ombre)", marginBottom: 12 }}>⚠️ {avertissement}</p>}

        {/* Choix de la vue : Impayées, Payées, Annulées, Toutes */}
        <div role="tablist" aria-label="Factures à afficher" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))", gap: 8, marginBottom: 10 }}>
          {["IMPAYEE", "PAYEE", "ANNULEE", "TOUTES"].map((v) => {
            const V = VUES_FACTURES[v];
            const actif = vue === v;
            const couleur = V.couleur || "var(--marque, var(--accent))";
            const note = v === "IMPAYEE" ? `${argent(resume.IMPAYEE.total, 0)} à encaisser` : `${argent(resume[v].total, 0)}${v === "ANNULEE" ? " annulés" : ""}`;
            return (
              <button key={v} type="button" role="tab" aria-selected={actif} onClick={() => choisirVue(v)} className="carte-chiffre-lien" style={{
                position: "relative", overflow: "hidden", textAlign: "left", cursor: "pointer", fontFamily: "inherit", padding: "11px 12px 11px 16px", borderRadius: 14, minWidth: 0,
                border: `1.5px solid ${actif ? "transparent" : "var(--border)"}`,
                background: actif ? (V.couleur ? `linear-gradient(135deg, ${V.couleur}, color-mix(in srgb, ${V.couleur} 70%, #000))` : FOND_MARQUE) : `linear-gradient(150deg, color-mix(in srgb, ${couleur} 10%, var(--surface)) 0%, var(--surface) 75%)`,
                color: actif ? "#fff" : "var(--text)", boxShadow: actif ? `0 8px 18px color-mix(in srgb, ${couleur} 35%, transparent)` : "none",
              }}>
                {!actif && <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: couleur }} />}
                <span style={{ display: "block", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{V.libelle}</span>
                <span style={{ display: "flex", alignItems: "baseline", gap: 6, fontSize: 24, fontWeight: 800, lineHeight: 1.15, fontVariantNumeric: "tabular-nums", color: actif ? "#fff" : couleur }}>
                  {resume[v].n}<span aria-hidden="true" style={{ fontSize: 15 }}>{V.icone}</span>
                </span>
                <span style={{ display: "block", fontSize: 12, fontWeight: 600, opacity: actif ? 0.92 : 1, color: actif ? "#fff" : "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{note}</span>
              </button>
            );
          })}
        </div>

        {/* Sous-filtres des impayées : âge, paiement partiel, retours */}
        {vue === "IMPAYEE" && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {["", ...VUES_FACTURES.IMPAYEE.filtres].map((f) => {
              const n = f ? compteFiltre(f) : resume.IMPAYEE.n;
              if (f && n === 0 && filtre !== f) return null;
              const info = f === "PARTIEL" ? FILTRE_PARTIEL : f === "RETOUR" ? ETATS_FACTURE.RETOUR : f ? { ...TRANCHES_AGE[f], icone: f === "J30" ? "🧾" : "⏰" } : null;
              const actif = filtre === f;
              const couleur = info?.couleur || VUES_FACTURES.IMPAYEE.couleur;
              return (
                <button key={f || "tout"} type="button" onClick={() => { setFiltre(f); setChoisie(null); }} aria-pressed={actif} title={info?.libelle} style={{
                  display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700,
                  border: `1px solid ${actif ? couleur : "var(--border)"}`, background: actif ? couleur : "var(--surface)", color: actif ? "#fff" : "var(--text)",
                }}>
                  {info ? `${info.icone} ${info.court}` : "Toutes"}
                  <span style={{ fontSize: 11.5, fontWeight: 800, padding: "0 6px", borderRadius: 999, background: actif ? "rgba(255,255,255,0.25)" : `color-mix(in srgb, ${couleur} 16%, var(--surface))`, color: actif ? "#fff" : couleur }}>{n}</span>
                </button>
              );
            })}
          </div>
        )}

        <div style={{ position: "relative", marginBottom: 12 }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", display: "flex" }}>
            <Icone nom="loupe" taille={18} couleur="var(--text-muted)" />
          </span>
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Numéro de facture ou de bon, client…"
            aria-label="Chercher une facture"
            style={{
              width: "100%", padding: "11px 12px 11px 40px", borderRadius: 12, border: "1px solid var(--border)",
              background: "var(--surface)", color: "var(--text)", fontSize: 14, boxSizing: "border-box",
            }}
          />
        </div>
        {ailleurs > 0 && (
          <p style={{ fontSize: 13, margin: "0 0 10px", color: "var(--text-muted)" }}>
            {ailleurs} autre{ailleurs > 1 ? "s" : ""} dans les autres vues —{" "}
            <button type="button" onClick={() => choisirVue("TOUTES")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)" }}>tout voir</button>
          </p>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
          {parTranche && groupesImpayees(facturesFiltrees).map((g) => (
            <div key={g.cle} style={GRILLE_GROUPE}>
              {enteteGroupe(g.cle, g.cle === "RETOUR" ? "Retours à remettre" : g.cle === "J30" ? `${TRANCHES_AGE.J30.court} — à jour` : `${TRANCHES_AGE[g.cle].court} — en retard`, g.couleur, g.elements.length, Math.abs(g.solde))}
              {g.elements.map(carteFacture)}
            </div>
          ))}
          {regrouperParJour(recentes, (f) => f.dateEmission).map((g) => (
            <div key={g.cle} style={GRILLE_GROUPE}>
              {enteteGroupe(g.cle, g.libelle, null, g.elements.length, totalSansAnnulees(g.elements))}
              {g.elements.map(carteFacture)}
            </div>
          ))}
          <DossiersParMois
            elements={anciennes} obtenirDate={(f) => f.dateEmission} carte={carteFacture}
            ouvert={!!q} resume={(liste) => `${argent(totalSansAnnulees(liste))}`}
          />
          <DossiersParMoisACharger key={vue} mois={dossiersACharger} charger={chargerMois} carte={carteFacture} version={version} />
          {serveur?.tronque && (
            <p style={{ fontSize: 12, color: "var(--text-muted)", textAlign: "center" }}>
              Seules les {serveur.factures.length} factures les plus récentes qui correspondent sont affichées — précise la recherche pour en trouver une plus ancienne.
            </p>
          )}
          {rechercheEnCours && facturesFiltrees.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", padding: 20 }}>Recherche dans tout l&apos;historique…</p>
          )}
          {!rechercheEnCours && facturesFiltrees.length === 0 && dossiersACharger.length === 0 && (
            <div style={{ textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16 }}>
              <span style={{ display: "inline-flex", width: 52, height: 52, borderRadius: 14, background: vue === "IMPAYEE" && !q && !filtre ? "color-mix(in srgb, var(--success) 16%, transparent)" : "rgba(232,163,61,0.16)", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                <Icone nom={vue === "IMPAYEE" && !q && !filtre ? "crochet" : "document"} taille={26} couleur={vue === "IMPAYEE" && !q && !filtre ? "var(--success)" : "var(--accent-ombre)"} />
              </span>
              <p style={{ fontSize: 14, color: "var(--text-muted)", margin: 0 }}>
                {q ? `Aucune facture ne correspond à « ${recherche.trim()} » ici.`
                  : vue === "IMPAYEE" && !filtre ? "Aucune facture impayée : tout est encaissé."
                  : filtre ? "Aucune facture dans ce filtre."
                  : "Aucune facture pour ce choix — les factures se créent depuis un bon de commande terminé."}
              </p>
            </div>
          )}
        </div>
        {vue === "IMPAYEE" && resume.retard.n > 0 && !q && (
          <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "12px 2px 0" }}>
            ⏰ En retard : impayée depuis plus de {RETARD_JOURS} jours. Un clic sur une facture ouvre son bon.
          </p>
        )}
      </div>
    </>
  );
}
