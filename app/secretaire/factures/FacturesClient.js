"use client";

// Onglet Factures de Bons de commande / Factures : en tête, un bandeau mince
// (BandeauCiel.js), puis le choix Impayées / Payées / Annulées / Toutes et la
// recherche, l'échéancier des impayées par âge (lib/facturesVisuel.js), qui
// filtre la liste, et une ligne par facture (.ligne-facture, globals.css).
//
// La page ne reçoit que les factures impayées et celles de ce mois-ci, plus
// le résumé des mois passés (moisAnciens), dont les dossiers se chargent à
// l'ouverture — voir lib/listeFactures.js. La recherche passe par le serveur
// pour couvrir tout l'historique.

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { nomClientBon } from "@/lib/nomClient";
import { useRouter } from "next/navigation";
import FormulaireEncaissement from "../../components/FormulaireEncaissement";
import { regrouperParJour, cleMoisQuebec } from "@/lib/regroupementDates";
import DossiersParMois, { DossiersParMoisACharger } from "../../components/DossiersParMois";
import { correspondRecherche } from "@/lib/recherche";
import { argent } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import { libelleVehicule } from "@/lib/vehicules";
import { Icone, FOND_MARQUE } from "../../components/StyleSection";
import BandeauCiel from "../../components/BandeauCiel";
import {
  ETATS_FACTURE, VUES_FACTURES, TRANCHES_AGE, ORDRE_TRANCHES, FILTRE_PARTIEL, RETARD_JOURS,
  etatFacture, joursDepuis, soldeFacture, estPartielle, ageLisible,
  correspondFiltre, filtrerFactures, groupesImpayees, resumeFactures, phraseFactures,
} from "@/lib/facturesVisuel";

const VUES_URL = { impayees: "IMPAYEE", payees: "PAYEE", annulees: "ANNULEE", toutes: "TOUTES" };
const URL_DE_VUE = { IMPAYEE: "impayees", PAYEE: "payees", ANNULEE: "annulees", TOUTES: "toutes" };
const DATE_LONGUE = { timeZone: "America/Toronto", day: "numeric", month: "long", year: "numeric" };
const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" });
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
// Un groupe de la liste (une tranche, un jour) : une carte, une ligne par facture
const CARTE_GROUPE = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden" };

// visuel : ciel du moment ; encaisse : paiements reçus ce mois-ci ;
// vueInitiale : impayees | payees | annulees | toutes (?vue=) ; onglets : ceux
// des Opérations ; facturation : jour, semaine et mois (FacturationPeriodes),
// rendus par la page
export default function FacturesClient({ factures, moisAnciens, comptesTresorerie, encaisse = 0, visuel, vueInitiale = "impayees", onglets = null, facturation = null }) {
  const router = useRouter();
  const [vue, setVue] = useState(VUES_URL[vueInitiale] || "IMPAYEE");
  const [filtre, setFiltre] = useState(""); // sous-filtre des impayées : tranche d'âge, PARTIEL ou RETOUR
  const [recherche, setRecherche] = useState("");
  const [resultats, setResultats] = useState(null); // { q, factures, tronque } — réponse du serveur pour la recherche q
  const [avertissement, setAvertissement] = useState("");
  const [factureAPayer, setFactureAPayer] = useState(null); // id de la facture en train d'être marquée payée
  const [version, setVersion] = useState(0); // augmente après un paiement : recharge les dossiers ouverts
  const moisCharges = useRef(new Map()); // cle du mois → promesse de ses factures

  const resume = useMemo(() => resumeFactures(factures, moisAnciens, { encaisse }), [factures, moisAnciens, encaisse]);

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

  function choisirVue(v) {
    setVue(v);
    setFiltre("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", URL_DE_VUE[v]);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  // Tranche de l'échéancier ou sous-filtre : un deuxième clic l'enlève
  const basculerFiltre = (cle) => setFiltre((f) => (f === cle ? "" : cle));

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

  function ligneFacture(f) {
    const etat = etatFacture(f);
    const jours = joursDepuis(f.dateEmission);
    const aEncaisser = f.statut === "IMPAYEE" && etat !== "RETOUR";
    const partielle = estPartielle(f);
    const solde = soldeFacture(f);
    const vehicule = libelleVehicule(f.bon.vehicule);
    const mode = f.modePaiement && LABEL_MODE_PAIEMENT[f.modePaiement];
    const ouverte = factureAPayer === f.id;
    return (
      <article key={f.id} className={`ligne-facture${ouverte ? " ouverte" : ""}`} onClick={() => router.push(`/bons/${f.bon.id}`)}>
        <div className="qui">
          <Link href={`/bons/${f.bon.id}`} onClick={(e) => e.stopPropagation()} className="nom">{nomClientBon(f.bon)}</Link>
          <span className="detail">Bon {f.bon.numero}{vehicule ? ` · ${vehicule}` : ""}</span>
        </div>
        <div className="numero">
          <span>{f.numero}</span>
          <span className="detail">{DATE_COURTE.format(new Date(f.dateEmission))}</span>
        </div>
        <div className="etat">
          {aEncaisser && <span className={etat === "RETARD" ? "retard" : undefined}>{etat === "RETARD" ? `Impayée depuis ${jours} jours` : `Émise ${ageLisible(jours)}`}</span>}
          {partielle && <span className="detail">{argent(f.montantPaye)} payés sur {argent(f.totalAvecTaxes)}</span>}
          {etat === "RETOUR" && <><span>À remettre au client</span><span className="detail">Depuis le bon</span></>}
          {f.statut === "PAYEE" && (
            <>
              <span className="payee"><Icone nom="crochet" taille={14} />Payée{f.datePaiement ? ` le ${new Date(f.datePaiement).toLocaleDateString("fr-CA", DATE_LONGUE)}` : ""}</span>
              {(mode || f.referenceVersement) && <span className="detail">{[mode, f.referenceVersement && `réf. ${f.referenceVersement}`].filter(Boolean).join(" · ")}</span>}
            </>
          )}
          {f.statut === "ANNULEE" && <span className="detail">Annulée</span>}
        </div>
        <div className={`montant${f.statut === "ANNULEE" ? " annulee" : ""}`}>
          {argent(aEncaisser ? solde : etat === "RETOUR" ? -solde : f.totalAvecTaxes)}
        </div>
        <div className="action">
          {aEncaisser && !ouverte && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setFactureAPayer(f.id); }}
              aria-label={`${partielle ? "Encaisser le solde" : "Encaisser"} — facture ${f.numero}`}>
              {partielle ? "Encaisser le solde" : "Encaisser"}
            </button>
          )}
        </div>
        {ouverte && (
          <div className="encaissement" onClick={(e) => e.stopPropagation()}>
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

  const groupe = (cle, libelle, couleur, elements, total) => (
    <section key={cle} style={CARTE_GROUPE}>
      <header style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 16px", background: "var(--surface-alt)", fontSize: 13 }}>
        {couleur && <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: couleur }} />}
        <h2 style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>{libelle}</h2>
        <span style={{ color: "var(--text-muted)" }}>{pluriel(elements.length, "facture")}</span>
        <span style={{ marginLeft: "auto", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{argent(total)}</span>
      </header>
      {elements.map(ligneFacture)}
    </section>
  );

  // Sous-filtres hors de l'échéancier : seulement quand il y en a
  const sousFiltres = [["PARTIEL", FILTRE_PARTIEL], ["RETOUR", ETATS_FACTURE.RETOUR]]
    .map(([cle, info]) => ({ cle, info, n: factures.filter((x) => correspondFiltre(x, cle)).length }))
    .filter(({ cle, n }) => n > 0 || filtre === cle);

  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauCiel visuel={visuel} titre="Factures" phrase={phraseFactures(resume)}>{facturation}</BandeauCiel>
      </div>
      {onglets}
      <div className="conteneur-page-large" style={{ padding: "12px 16px 90px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {avertissement && (
          <p role="alert" style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "var(--avertissement)", margin: "0 0 12px" }}>
            <Icone nom="alerte" taille={16} /> {avertissement}
          </p>
        )}

        <div className="barre-factures">
          {/* Choix de la vue : Impayées, Payées, Annulées, Toutes */}
          <div role="tablist" aria-label="Factures à afficher" className="vues">
            {["IMPAYEE", "PAYEE", "ANNULEE", "TOUTES"].map((v) => {
              const actif = vue === v;
              return (
                <button key={v} type="button" role="tab" aria-selected={actif} onClick={() => choisirVue(v)} title={`${argent(resume[v].total)}${v === "IMPAYEE" ? " à encaisser" : ""}`}
                  style={{ background: actif ? FOND_MARQUE : "transparent", color: actif ? "#fff" : "var(--text)" }}>
                  {VUES_FACTURES[v].libelle} <span style={{ fontWeight: 600, color: actif ? "#fff" : "var(--text-muted)" }}>{resume[v].n}</span>
                </button>
              );
            })}
          </div>
          <div className="recherche">
            <span aria-hidden="true"><Icone nom="loupe" taille={17} couleur="var(--text-muted)" /></span>
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Numéro de facture ou de bon, client…" aria-label="Chercher une facture" />
          </div>
        </div>

        {/* L'échéancier : la part de chaque tranche d'âge, un clic la filtre */}
        {vue === "IMPAYEE" && resume.IMPAYEE.n > 0 && (
          <section aria-label="Échéancier des factures impayées" style={{ ...CARTE_GROUPE, padding: "14px 16px 10px", marginBottom: 12 }}>
            <div aria-hidden="true" style={{ display: "flex", gap: 2, height: 8, borderRadius: 999, overflow: "hidden", background: "var(--border)" }}>
              {ORDRE_TRANCHES.filter((t) => resume.tranches[t].total > 0).map((t) => (
                <span key={t} style={{ flex: `${resume.tranches[t].total} 0 6px`, background: TRANCHES_AGE[t].couleur, opacity: TRANCHES_AGE[filtre] && filtre !== t ? 0.3 : 1 }} />
              ))}
            </div>
            <div className="tranches-factures">
              {ORDRE_TRANCHES.map((t) => {
                const { n, total } = resume.tranches[t];
                const actif = filtre === t;
                return (
                  <button key={t} type="button" aria-pressed={actif} disabled={n === 0 && !actif} title={TRANCHES_AGE[t].libelle} onClick={() => basculerFiltre(t)}>
                    <span className="libelle"><span aria-hidden="true" style={{ background: n ? TRANCHES_AGE[t].couleur : "var(--border)" }} />{TRANCHES_AGE[t].court}</span>
                    <span className="total">{n ? argent(total, 0) : "—"}</span>
                    <span className="libelle">{n ? pluriel(n, "facture") : "Aucune"}</span>
                  </button>
                );
              })}
            </div>
            {sousFiltres.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0 4px" }}>
                {sousFiltres.map(({ cle, info, n }) => {
                  const actif = filtre === cle;
                  return (
                    <button key={cle} type="button" onClick={() => basculerFiltre(cle)} aria-pressed={actif} title={info.libelle} style={{
                      padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
                      border: `1px solid ${actif ? "transparent" : "var(--border)"}`, background: actif ? FOND_MARQUE : "var(--surface)", color: actif ? "#fff" : "var(--text)",
                    }}>
                      {info.court} · {n}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {ailleurs > 0 && (
          <p style={{ fontSize: 13, margin: "0 0 10px", color: "var(--text-muted)" }}>
            {ailleurs} autre{ailleurs > 1 ? "s" : ""} dans les autres vues —{" "}
            <button type="button" onClick={() => choisirVue("TOUTES")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "var(--marque, var(--accent-ombre))", textDecoration: "underline" }}>tout voir</button>
          </p>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
          {parTranche && groupesImpayees(facturesFiltrees).map((g) => (
            groupe(g.cle, g.cle === "RETOUR" ? "Retours à remettre" : g.cle === "J30" ? "30 jours ou moins" : `En retard · ${TRANCHES_AGE[g.cle].court}`, g.couleur, g.elements, Math.abs(g.solde))
          ))}
          {regrouperParJour(recentes, (f) => f.dateEmission).map((g) => groupe(g.cle, g.libelle, null, g.elements, totalSansAnnulees(g.elements)))}
          <DossiersParMois
            elements={anciennes} obtenirDate={(f) => f.dateEmission} carte={ligneFacture}
            ouvert={!!q} resume={(liste) => `${argent(totalSansAnnulees(liste))}`}
          />
          <DossiersParMoisACharger key={vue} mois={dossiersACharger} charger={chargerMois} carte={ligneFacture} version={version} />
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
            En retard : impayée depuis plus de {RETARD_JOURS} jours. Un clic sur une facture ouvre son bon.
          </p>
        )}
      </div>
    </>
  );
}
