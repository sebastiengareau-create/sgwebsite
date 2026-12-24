"use client";

// Comptes à payer : en tête, les enveloppes à payer, la plus urgente
// d'abord (BandeauPhoto.js), puis le choix
// À payer / Payées / Toutes à côté de la recherche, l'échéancier
// (lib/comptesAPayerVisuel.js), qui filtre la liste, le solde dû par
// fournisseur et une ligne par facture (.ligne-facture, globals.css), avec
// le paiement groupé de plusieurs factures d'un même fournisseur.

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SelecteurCompteMode, { compteParDefaut } from "../../../components/SelecteurCompteMode";
import { CONDITIONS_PAIEMENT, ajouterJours } from "@/lib/echeance";
import { ChampAdresse, ChampVille, ChampCodePostal, remplisseurAdresse } from "../../../components/ChampsAdresse";
import SelectProvince from "../../../components/SelectProvince";
import { PROVINCE_DEFAUT, adresseComplete } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { correspondRecherche } from "@/lib/recherche";
import { argent, nombre } from "@/lib/format";
import { LABEL_MODE_PAIEMENT } from "@/lib/modesPaiement";
import BandeauPhoto, { ChiffresBandeau } from "../../../components/BandeauPhoto";
import { ChoixVue, ChampRecherche, Echeancier } from "../../../components/BarreListe";
import { TuileEntrepot } from "../../fournisseurs/ParcFournisseurs";
import {
  TRANCHES_ECHEANCE, ORDRE_ECHEANCES, VUES_DEPENSES, ORIGINES_DEPENSE,
  joursAvant, trancheDepense, texteEcheance, trierParUrgence, prochaineEcheance, filtrerDepenses, groupesDepenses,
  resumeComptesAPayer, phraseComptesAPayer, soldesParFournisseur,
} from "@/lib/comptesAPayerVisuel";
import { Icone, TEINTES, BoutonPlein, GroupeLiens, TitrePanneau, stylePanneau } from "../../../components/StyleSection";
import { formaterQte } from "@/lib/quantites";

export const lienDepense = (id) => `/gerant/comptabilite/comptes-a-payer/${id}`;

const VUES_URL = { "a-payer": "IMPAYEE", payees: "PAYEE", toutes: "TOUTES" };
const URL_DE_VUE = { IMPAYEE: "a-payer", PAYEE: "payees", TOUTES: "toutes" };
const TRANCHES_URL = { retard: "RETARD", semaine: "SEMAINE", mois: "MOIS", "plus-tard": "PLUS_TARD" };
// Un groupe de la liste (une tranche) : une carte, une ligne par facture
const CARTE_GROUPE = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, overflow: "hidden" };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const DATE_CARTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" });
const MOIS_CALENDRIER = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });
const JOUR_CALENDRIER = new Intl.DateTimeFormat("fr-CA", { day: "numeric", timeZone: "America/Toronto" });
const dateCarte = (d) => DATE_CARTE.format(new Date(d));

// payees : { n, total } de toutes les
// payées ; payeMois : { n, total } des factures payées ce mois-ci ;
// vueInitiale : a-payer | payees | toutes (?vue=) ; trancheInitiale :
// retard | semaine | mois | plus-tard (?tranche=, lien « factures échues »)
export default function ComptesAPayerClient({ fournisseurs, categories, comptesDepense, depenses, tpsTaux, tvqTaux, comptesTresorerie, pieces, categorieInventaireId, fournisseurInitial, lectureFacture = false, payees = null, payeMois = { n: 0, total: 0 }, vueInitiale = "a-payer", trancheInitiale = "" }) {
  const router = useRouter();
  const [ongletGestion, setOngletGestion] = useState(null); // null | "fournisseurs" | "categories"
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);
  const [depenseAPayer, setDepenseAPayer] = useState(null); // id de la dépense en train d'être payée
  const [depenseEnEdition, setDepenseEnEdition] = useState(null); // id de la dépense en train d'être corrigée
  const [vue, setVue] = useState(TRANCHES_URL[trancheInitiale] ? "IMPAYEE" : VUES_URL[vueInitiale] || "IMPAYEE");
  const [tranche, setTranche] = useState(TRANCHES_URL[trancheInitiale] || ""); // tranche d'échéance des factures à payer
  const [recherche, setRecherche] = useState("");
  const [fournisseurFiltre, setFournisseurFiltre] = useState(fournisseurInitial || null);
  const [tousFournisseurs, setTousFournisseurs] = useState(false);
  // Paiement groupé : factures impayées cochées, toutes du même fournisseur
  const [selection, setSelection] = useState([]);
  const [paiementGroupe, setPaiementGroupe] = useState(false);

  const impayees = depenses.filter((d) => d.statut === "IMPAYEE");
  const resume = useMemo(() => resumeComptesAPayer(depenses, { payees, payeMois }), [depenses, payees, payeMois]);
  // Échéancier : celui du fournisseur choisi, sinon de tous
  const tranches = useMemo(() => (fournisseurFiltre ? resumeComptesAPayer(depenses.filter((d) => d.fournisseurId === fournisseurFiltre)) : resume).tranches, [depenses, fournisseurFiltre, resume]);
  const soldes = useMemo(() => soldesParFournisseur(depenses), [depenses]);

  function choisirVue(v) {
    setVue(v);
    setTranche("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("vue", URL_DE_VUE[v]);
      window.history.replaceState(null, "", url);
    } catch {}
  }
  // Tranche de l'échéancier : un deuxième clic l'enlève
  const basculerTranche = (cle) => setTranche((t) => (t === cle ? "" : cle));

  const terme = recherche.trim().toLowerCase();
  const cherche = (liste) => (terme ? liste.filter((d) => correspondRecherche(terme, d.fournisseur.nom, d.description, d.referenceVersement, d.montant.toFixed(2), d.lignes.map((l) => l.categorieDepense.nom))) : liste);
  const depensesFiltrees = cherche(filtrerDepenses(depenses, { vue, tranche, fournisseurId: fournisseurFiltre }));
  const groupes = groupesDepenses(depensesFiltrees);
  const totalFiltre = depensesFiltrees.reduce((s, d) => s + d.montant, 0);
  const nomFournisseurFiltre = fournisseurFiltre && (fournisseurs.find((f) => f.id === fournisseurFiltre)?.nom || soldes.find((f) => f.id === fournisseurFiltre)?.nom);
  // Recherche : combien sont dans l'autre vue
  const ailleurs = terme && vue !== "TOUTES" ? cherche(filtrerDepenses(depenses, { vue: "TOUTES", fournisseurId: fournisseurFiltre })).filter((d) => d.statut !== vue).length : 0;

  const selectionnees = impayees.filter((d) => selection.includes(d.id));
  const fournisseurSelection = selectionnees[0]?.fournisseur || null;
  const totalSelection = selectionnees.reduce((s, d) => s + d.montant, 0);
  const autresDuFournisseur = fournisseurSelection ? impayees.filter((d) => d.fournisseurId === fournisseurSelection.id && !selection.includes(d.id)) : [];
  const impayeesFournisseurFiltre = fournisseurFiltre ? impayees.filter((d) => d.fournisseurId === fournisseurFiltre) : [];

  function basculerSelection(d) {
    setPaiementGroupe(false);
    setSelection((prev) => (prev.includes(d.id) ? prev.filter((id) => id !== d.id) : [...prev.filter((id) => impayees.some((x) => x.id === id && x.fournisseurId === d.fournisseurId)), d.id]));
  }
  function viderSelection() {
    setSelection([]);
    setPaiementGroupe(false);
  }

  async function supprimerDepense(id) {
    if (!window.confirm("Supprimer cette dépense ? Retire aussi les écritures comptables liées.")) return;
    const res = await fetch(`/api/depenses/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.erreur || "Erreur lors de la suppression.");
      return;
    }
    router.refresh();
  }

  // Les boutons et formulaires dans une carte ne doivent pas ouvrir la fiche
  const arreter = (e) => e.stopPropagation();

  function ligneDepense(d) {
    const payee = d.statut !== "IMPAYEE";
    const enRetard = trancheDepense(d) === "RETARD";
    const origine = ORIGINES_DEPENSE[d.origine];
    const ouverte = depenseAPayer === d.id || depenseEnEdition === d.id;
    const cochee = selection.includes(d.id);
    const cochable = !payee && (!fournisseurSelection || fournisseurSelection.id === d.fournisseurId);
    const mode = d.modePaiement && LABEL_MODE_PAIEMENT[d.modePaiement];
    const postes = [...new Set(d.lignes.map((l) => l.categorieDepense.nom))].join(", ");
    return (
      <article key={d.id} onClick={() => router.push(lienDepense(d.id))} className={`ligne-facture a-payer${ouverte ? " ouverte" : ""}${cochee ? " cochee" : ""}`}>
        <div className="qui avec-case">
          {!payee && (
            <CaseACocher
              cochee={cochee} desactivee={!cochable}
              titre={cochable ? "Sélectionner pour un paiement groupé" : `Seulement les factures de ${fournisseurSelection?.nom} dans ce paiement`}
              onClick={(e) => { e.stopPropagation(); if (cochable) basculerSelection(d); }}
            />
          )}
          <div>
            <Link href={lienDepense(d.id)} onClick={arreter} className="nom">{d.fournisseur.nom}</Link>
            <span className="detail">{d.description}{postes ? ` · ${postes}` : ""}</span>
          </div>
        </div>
        <div className="numero">
          <span>{dateCarte(d.dateFacture)}</span>
          <span className="detail">Date de facture</span>
        </div>
        <div className="etat">
          {payee ? (
            <>
              <span className="payee"><Icone nom="crochet" taille={14} />Payée{d.datePaiement ? ` le ${dateCarte(d.datePaiement)}` : ""}</span>
              {(mode || d.referenceVersement) && <span className="detail">{[mode, d.referenceVersement && `réf. ${d.referenceVersement}`].filter(Boolean).join(" · ")}</span>}
            </>
          ) : (
            <>
              <span className={enRetard ? "retard" : undefined}>{texteEcheance(d)}</span>
              {enRetard && <span className="detail">Échéance le {dateCarte(d.dateEcheance)}</span>}
            </>
          )}
          {origine && <span className="detail" title={`Elle se corrige dans ${origine.de} ; seul son paiement se fait ici.`}>Vient de {origine.de}</span>}
        </div>
        <div className="montant">{argent(d.montant)}</div>
        <div className="action">
          {!ouverte && (!payee || !origine) && (
            <div className="actions" onClick={arreter}>
              {!payee && <button type="button" onClick={() => setDepenseAPayer(d.id)} aria-label={`Payer ${d.fournisseur.nom}, ${argent(d.montant)}`}>Payer</button>}
              {!origine && <button type="button" className="icone" title="Corriger" aria-label="Corriger" onClick={() => setDepenseEnEdition(d.id)}><Icone nom="crayon" taille={16} couleur="var(--text-muted)" /></button>}
              {!origine && <button type="button" className="icone" title="Supprimer" aria-label="Supprimer" onClick={() => supprimerDepense(d.id)}><Icone nom="poubelle" taille={16} couleur="var(--danger)" /></button>}
            </div>
          )}
        </div>
        {ouverte && (
          <div className="encaissement" onClick={arreter}>
            {depenseAPayer === d.id && (
              <FormulairePaiementDepense depense={d} comptesTresorerie={comptesTresorerie} onTermine={() => { setDepenseAPayer(null); router.refresh(); }} onAnnuler={() => setDepenseAPayer(null)} />
            )}
            {depenseEnEdition === d.id && (
              <FormulaireEditionDepense
                depense={d} fournisseurs={fournisseurs} categories={categories} tpsTaux={tpsTaux} tvqTaux={tvqTaux}
                onTermine={() => { setDepenseEnEdition(null); router.refresh(); }} onAnnuler={() => setDepenseEnEdition(null)}
              />
            )}
          </div>
        )}
      </article>
    );
  }

  const soldesMontres = tousFournisseurs ? soldes : soldes.slice(0, 3); // les plus gros soldes ; les autres sur demande
  const plusGrosSolde = Math.max(1, ...soldes.map((f) => f.total));

  // Bandeau : les factures à payer, la plus urgente d'abord, la prochaine
  // échéance sur le calendrier (aujourd'hui s'il n'y en a pas) et le total dû
  const enveloppes = [...impayees].sort(trierParUrgence).slice(0, 4).map((d) => {
    const echeance = texteEcheance(d);
    const jours = joursAvant(d.dateEcheance);
    return {
      id: d.id, href: lienDepense(d.id), genre: "enveloppe", nom: d.fournisseur?.nom || "Fournisseur", detail: d.description,
      montant: argent(d.montant, d.montant >= 10000 ? 0 : 2), // sans les cents, pour laisser sa place au tampon
      tampon: jours !== null && jours < 0 ? `Retard · ${-jours} j` : echeance, couleur: TRANCHES_ECHEANCE[trancheDepense(d)].couleur, texte: `${d.fournisseur?.nom || ""} · ${d.description} · ${argent(d.montant)} · ${echeance}`,
    };
  });
  const prochaine = prochaineEcheance(depenses);
  const jourCalendrier = new Date(prochaine?.dateEcheance || Date.now());
  const calendrier = <><span className="mois">{MOIS_CALENDRIER.format(jourCalendrier)}</span><b>{JOUR_CALENDRIER.format(jourCalendrier)}</b><span>{prochaine ? "Prochaine échéance" : "Aujourd'hui"}</span></>;

  return (
    <div className="conteneur-page">
      <Link href="/gerant/fournisseurs" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>← Retour aux fournisseurs</Link>
      <div style={{ margin: "8px 0 12px" }}>
        <BandeauPhoto decor="payer" titre="Comptes à payer" phrase={phraseComptesAPayer(resume)} papiers={enveloppes} ecrans={{ calendrier, lcd: nombre(resume.IMPAYEE.total, 2) }}>
          <ChiffresBandeau label="Comptes à payer" chiffres={[
            { libelle: "À payer", valeur: argent(resume.IMPAYEE.total, 0), note: pluriel(resume.IMPAYEE.n, "facture") },
            { libelle: "En retard", valeur: argent(resume.tranches.RETARD.total, 0), note: pluriel(resume.tranches.RETARD.n, "facture") },
            { libelle: "Ce mois-ci", valeur: argent(resume.payeMois.total, 0), note: "payé" },
          ]} />
        </BandeauPhoto>
      </div>

      <div className="barre-liste" style={{ alignItems: "center" }}>
        <BoutonPlein icone={afficherFormulaire ? null : "plus"} onClick={() => setAfficherFormulaire((v) => !v)}>
          {afficherFormulaire ? "Annuler" : "Nouvelle dépense"}
        </BoutonPlein>
        <ChoixVue
          label="Factures à afficher" vue={vue} onVue={choisirVue}
          vues={["IMPAYEE", "PAYEE", "TOUTES"].map((v) => ({ cle: v, libelle: VUES_DEPENSES[v].libelle, n: resume[v].n, titre: argent(resume[v].total) }))}
        />
        <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Fournisseur, poste, montant…" label="Chercher une facture de fournisseur" />
      </div>

      {afficherFormulaire && (
        <FormulaireDepense
          fournisseurs={fournisseurs} categoriesInitiales={categories} comptesDepense={comptesDepense} pieces={pieces}
          categorieInventaireId={categorieInventaireId}
          tpsTaux={tpsTaux} tvqTaux={tvqTaux} fournisseurInitial={fournisseurFiltre} lectureFacture={lectureFacture}
          onCree={() => { setAfficherFormulaire(false); router.refresh(); }}
          onCategorieCreee={() => router.refresh()}
        />
      )}

      {vue === "IMPAYEE" && resume.IMPAYEE.n > 0 && (
        <Echeancier label="Échéancier des factures à payer" ordre={ORDRE_ECHEANCES} infos={TRANCHES_ECHEANCE} totaux={tranches} filtre={tranche} onFiltre={basculerTranche} />
      )}

      {/* Solde dû par fournisseur : un clic ne montre que ses factures */}
      {soldes.length > 0 && vue !== "PAYEE" && (
        <div style={{ ...stylePanneau, marginBottom: 12 }}>
          <h2 style={{ fontSize: 13, fontWeight: 700, margin: "0 0 8px" }}>Solde dû par fournisseur</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))", gap: 8 }}>
            {soldesMontres.map((f) => {
              const choisi = fournisseurFiltre === f.id;
              return (
                <button key={f.id} type="button" onClick={() => { setFournisseurFiltre(choisi ? null : f.id); }} aria-pressed={choisi} className="carte-chiffre-lien" style={{
                  display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", font: "inherit", minWidth: 0,
                  padding: "9px 10px", cursor: "pointer", color: "var(--text)", borderRadius: 12,
                  background: choisi ? "color-mix(in srgb, var(--bleu, #3b74c9) 14%, var(--surface))" : "var(--bg)",
                  border: `1px solid ${choisi ? "var(--bleu, #3b74c9)" : "var(--border)"}`,
                }}>
                  <TuileEntrepot id={f.id} taille={36} alerte={f.nbEnRetard ? "#d64545" : null} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.nom}</span>
                      <span style={{ fontSize: 13.5, fontWeight: 800, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(f.total, 0)}</span>
                    </span>
                    {/* Part de ce qu'on doit, en retard en rouge */}
                    <span style={{ display: "flex", height: 5, borderRadius: 999, background: "var(--border)", overflow: "hidden", margin: "5px 0 3px" }}>
                      <span style={{ width: `${(f.enRetard / plusGrosSolde) * 100}%`, background: TRANCHES_ECHEANCE.RETARD.couleur }} />
                      <span style={{ width: `${((f.total - f.enRetard) / plusGrosSolde) * 100}%`, background: TRANCHES_ECHEANCE.SEMAINE.couleur }} />
                    </span>
                    <span style={{ display: "block", fontSize: 11.5, color: f.nbEnRetard ? TRANCHES_ECHEANCE.RETARD.couleur : "var(--text-muted)", fontWeight: f.nbEnRetard ? 700 : 500 }}>
                      {pluriel(f.nombre, "facture")}{f.nbEnRetard ? ` · ${f.nbEnRetard} en retard` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {soldes.length > 3 && (
            <button type="button" onClick={() => setTousFournisseurs((v) => !v)} style={{ marginTop: 8, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, color: "var(--accent-ombre)" }}>
              {tousFournisseurs ? "Voir moins" : `Voir les ${soldes.length} fournisseurs`}
            </button>
          )}
        </div>
      )}

      {ailleurs > 0 && (
        <p style={{ fontSize: 13, margin: "0 0 10px", color: "var(--text-muted)" }}>
          {ailleurs} autre{ailleurs > 1 ? "s" : ""} dans {vue === "IMPAYEE" ? "« Payées »" : "« À payer »"} —{" "}
          <button type="button" onClick={() => choisirVue("TOUTES")} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700, color: "var(--marque, var(--accent-ombre))", textDecoration: "underline" }}>tout voir</button>
        </p>
      )}

      {fournisseurFiltre && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, padding: "8px 12px", borderRadius: 12, background: "var(--bleu-fond)", marginBottom: 12, fontSize: 13 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <TuileEntrepot id={fournisseurFiltre} taille={26} />
            <span>Fournisseur : <Link href={`/gerant/fournisseurs/${fournisseurFiltre}`} style={{ fontWeight: 700, color: "var(--bleu)" }}>{nomFournisseurFiltre || "—"}</Link></span>
          </span>
          <button onClick={() => setFournisseurFiltre(null)} style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", background: "var(--surface)", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 8, cursor: "pointer" }}>
            ✕ Tous les fournisseurs
          </button>
        </div>
      )}

      {impayeesFournisseurFiltre.length > 1 && vue !== "PAYEE" && impayeesFournisseurFiltre.some((d) => !selection.includes(d.id)) && (
        <button
          type="button"
          onClick={() => { setPaiementGroupe(false); setSelection(impayeesFournisseurFiltre.map((d) => d.id)); }}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 12px", borderRadius: 12, fontSize: 13.5, fontWeight: 700, cursor: "pointer", color: "var(--success)", background: "var(--success-fond)", border: "1.5px dashed var(--success)", marginBottom: 12 }}
        >
          <Icone nom="crochet" taille={16} couleur="var(--success)" />
          Tout sélectionner ({impayeesFournisseurFiltre.length}) · {argent(impayeesFournisseurFiltre.reduce((s, d) => s + d.montant, 0))}
        </button>
      )}
      {impayees.length > 1 && selection.length === 0 && vue !== "PAYEE" && (
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
          Coche plusieurs factures d&apos;un même fournisseur pour les payer ensemble (un seul chèque ou virement).
        </p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, marginBottom: 24 }}>
        {groupes.map((g) => (
          <section key={g.cle} style={CARTE_GROUPE}>
            <header style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 16px", background: "var(--surface-alt)", fontSize: 13 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: g.couleur }} />
              <h2 style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>{g.cle === "PAYEE" && vue !== "TOUTES" ? "Payées récemment" : g.libelle}</h2>
              <span style={{ color: "var(--text-muted)" }}>{pluriel(g.elements.length, "facture")}</span>
              <span style={{ marginLeft: "auto", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{argent(g.total)}</span>
            </header>
            {g.elements.map(ligneDepense)}
          </section>
        ))}
        {depensesFiltrees.length === 0 && (
          <div style={{ textAlign: "center", padding: "30px 16px", background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16 }}>
            <span style={{ display: "inline-flex", width: 52, height: 52, borderRadius: 14, background: "color-mix(in srgb, var(--success) 16%, transparent)", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
              <Icone nom={vue === "IMPAYEE" && !terme && !tranche && !fournisseurFiltre ? "crochet" : "document"} taille={26} couleur="var(--success)" />
            </span>
            <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
              {depenses.length === 0 ? "Aucune dépense encore — ajoute la première facture d'un fournisseur."
                : terme ? `Aucune facture ne correspond à « ${recherche.trim()} » ici.`
                : vue === "IMPAYEE" && !tranche && !fournisseurFiltre ? "Rien à payer — tous les fournisseurs sont à jour."
                : "Aucune facture pour ce choix."}
            </p>
          </div>
        )}
        {vue !== "IMPAYEE" && depensesFiltrees.length > 0 && (
          <p style={{ color: "var(--text-muted)", fontSize: 11.5, margin: 0 }}>Les 50 dernières factures payées sont affichées ; toutes les impayées le sont. Le rapport chronologique donne tout l&apos;historique.</p>
        )}
        {depensesFiltrees.length > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 4px 0", fontSize: 12, fontWeight: 700, color: "var(--text-muted)", borderTop: "1px solid var(--border)" }}>
            <span>{pluriel(depensesFiltrees.length, "facture")}</span>
            <span style={{ color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>{argent(totalFiltre)}</span>
          </div>
        )}
      </div>

      {selectionnees.length > 0 && (
        <div style={{ position: "sticky", bottom: 88, zIndex: 20, background: "var(--surface)", border: "1.5px solid var(--success)", borderRadius: 16, padding: 14, marginBottom: 24, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                {selectionnees.length} facture{selectionnees.length !== 1 ? "s" : ""} sélectionnée{selectionnees.length !== 1 ? "s" : ""}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fournisseurSelection?.nom}</div>
            </div>
            <span style={{ fontSize: 20, fontWeight: 800, color: "var(--success)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(totalSelection)}</span>
          </div>
          {autresDuFournisseur.length > 0 && !paiementGroupe && (
            <button
              type="button" onClick={() => setSelection((prev) => [...prev, ...autresDuFournisseur.map((d) => d.id)])}
              style={{ marginTop: 6, padding: 0, fontSize: 12.5, fontWeight: 700, color: "var(--success)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
            >
              + Ajouter {autresDuFournisseur.length === 1 ? "l'autre facture impayée" : `les ${autresDuFournisseur.length} autres factures impayées`} de ce fournisseur
            </button>
          )}
          {paiementGroupe ? (
            <FormulairePaiementDepense
              depenses={selectionnees} comptesTresorerie={comptesTresorerie}
              onTermine={() => { viderSelection(); router.refresh(); }} onAnnuler={() => setPaiementGroupe(false)}
            />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
              <BoutonAction icone="crochet" couleur="#fff" fond="var(--success)" bordure="var(--success)" onClick={() => setPaiementGroupe(true)}>Payer la sélection</BoutonAction>
              <BoutonAction icone="bloque" couleur="var(--text-muted)" onClick={viderSelection}>Désélectionner</BoutonAction>
            </div>
          )}
        </div>
      )}

      <GroupeLiens
        titre="Outils" teinte={TEINTES.bleu}
        liens={[
          { href: "/gerant/fournisseurs", icone: "immeuble", label: "Fiches fournisseurs", detail: "Coordonnées et historique" },
          { href: "/gerant/comptabilite/rapports/comptes-fournisseurs", target: "_blank", icone: "imprimante", label: "Rapport chronologique", detail: "Comptes fournisseurs, PDF ou imprimer" },
          { onClick: () => setOngletGestion(ongletGestion === "fournisseurs" ? null : "fournisseurs"), icone: "reglages", label: "Gérer les fournisseurs", detail: "Ajouter, corriger ou retirer" },
          { onClick: () => setOngletGestion(ongletGestion === "categories" ? null : "categories"), icone: "liste", label: "Postes de dépenses", detail: "Postes et leur compte" },
        ]}
      />

      {ongletGestion === "fournisseurs" && <GestionFournisseurs fournisseurs={fournisseurs} onModifie={() => router.refresh()} />}
      {ongletGestion === "categories" && <GestionCategories categories={categories} comptesDepense={comptesDepense} onModifie={() => router.refresh()} />}
    </div>
  );
}

function CaseACocher({ cochee, desactivee, titre, onClick }) {
  return (
    <button
      type="button" role="checkbox" aria-checked={cochee} aria-disabled={desactivee} title={titre} aria-label={titre}
      onClick={onClick} onKeyDown={(e) => e.stopPropagation()}
      style={{
        flexShrink: 0, width: 24, height: 24, marginTop: 1, borderRadius: 7, padding: 0,
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        cursor: desactivee ? "not-allowed" : "pointer", opacity: desactivee ? 0.35 : 1,
        background: cochee ? "var(--success)" : "var(--surface)", border: `2px solid ${cochee ? "var(--success)" : "var(--border)"}`,
      }}
    >
      {cochee && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
      )}
    </button>
  );
}

function BoutonIcone({ icone, titre, couleur = "var(--text-muted)", onClick }) {
  return (
    <button
      type="button" onClick={onClick} title={titre} aria-label={titre}
      style={{ width: 34, height: 34, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
    >
      <Icone nom={icone} taille={16} couleur={couleur} />
    </button>
  );
}

export function BoutonAction({ icone, couleur = "var(--text)", fond = "var(--surface)", bordure = "var(--border)", onClick, children }) {
  return (
    <button
      type="button" onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 8px", borderRadius: 10,
        fontSize: 13, fontWeight: 700, cursor: "pointer", color: couleur, background: fond, border: `1px solid ${bordure}`,
      }}
    >
      <Icone nom={icone} taille={16} couleur={couleur} />
      {children}
    </button>
  );
}

export function formaterDate(date) {
  return new Date(date).toLocaleDateString("fr-CA", { timeZone: "America/Toronto" });
}

// Paie une facture (`depense`) ou, avec `depenses`, plusieurs factures du
// même fournisseur d'un coup (même compte, mode et référence).
export function FormulairePaiementDepense({ depense, depenses, comptesTresorerie, onTermine, onAnnuler }) {
  const groupe = Array.isArray(depenses);
  const totalGroupe = groupe ? depenses.reduce((s, d) => s + d.montant, 0) : 0;
  const [reference, setReference] = useState("");
  const [compteTresorerieId, setCompteTresorerieId] = useState(compteParDefaut(comptesTresorerie));
  const [modePaiement, setModePaiement] = useState("VIREMENT");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function confirmer() {
    if (!compteTresorerieId) { setErreur("Aucun compte de trésorerie disponible."); return; }
    setErreur("");
    setEnCours(true);
    const res = groupe
      ? await fetch("/api/depenses/payer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ depenseIds: depenses.map((d) => d.id), reference, compteTresorerieId, modePaiement }),
        })
      : await fetch(`/api/depenses/${depense.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ statut: "PAYEE", reference, compteTresorerieId, modePaiement }),
        });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    onTermine();
  }

  return (
    <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <SelecteurCompteMode
        comptes={comptesTresorerie}
        compteTresorerieId={compteTresorerieId} setCompteTresorerieId={setCompteTresorerieId}
        modePaiement={modePaiement} setModePaiement={setModePaiement}
      />
      <input
        placeholder="No de chèque ou de transaction (optionnel)" value={reference}
        onChange={(e) => setReference(e.target.value)}
        style={{ padding: "8px 9px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 12.5 }}
      />
      {erreur && <p style={{ color: "var(--danger)", fontSize: 11.5, margin: 0 }}>{erreur}</p>}
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={confirmer} disabled={enCours} className="bouton-3d" style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "…" : groupe ? `✓ Payer ${argent(totalGroupe)}` : "✓ Confirmer le paiement"}
        </button>
        <button onClick={onAnnuler} style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, background: "none", border: "1px solid var(--border)", color: "var(--text-muted)", cursor: "pointer" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

export function FormulaireEditionDepense({ depense, fournisseurs, categories, tpsTaux, tvqTaux, onTermine, onAnnuler }) {
  const [fournisseurId, setFournisseurId] = useState(depense.fournisseurId);
  const [description, setDescription] = useState(depense.description);
  const [lignes, setLignes] = useState(
    depense.lignes.map((l) => ({
      categorieDepenseId: l.categorieDepenseId, montant: String(l.montant), description: l.description || "",
      pieceId: l.pieceId || null, qteRecue: l.qteRecue || "",
    }))
  );
  const [tpsPayee, setTpsPayee] = useState(String(depense.tpsPayee || 0));
  const [tvqPayee, setTvqPayee] = useState(String(depense.tvqPayee || 0));
  const [dateFacture, setDateFacture] = useState(new Date(depense.dateFacture).toISOString().slice(0, 10));
  const [dateEcheance, setDateEcheance] = useState(depense.dateEcheance ? new Date(depense.dateEcheance).toISOString().slice(0, 10) : "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const sousTotal = lignes.reduce((s, l) => s + (Number(l.montant) || 0), 0);
  const grandTotal = sousTotal + (Number(tpsPayee) || 0) + (Number(tvqPayee) || 0);

  function modifierLigne(index, champ, valeur) {
    setLignes((prev) => prev.map((l, i) => (i === index ? { ...l, [champ]: valeur } : l)));
  }
  function ajouterLigne() {
    setLignes((prev) => [...prev, { categorieDepenseId: categories[0]?.id || "", montant: "", description: "" }]);
  }
  function retirerLigne(index) {
    setLignes((prev) => prev.filter((_, i) => i !== index));
  }

  async function sauvegarder() {
    setErreur("");
    const manquants = [];
    if (!description.trim()) manquants.push("Description");
    if (lignes.length === 0 || lignes.some((l) => !l.categorieDepenseId || !l.montant || Number(l.montant) <= 0)) {
      manquants.push("Poste et montant de chaque ligne");
    }
    if (manquants.length > 0) {
      setErreur(`Champ(s) manquant(s) : ${manquants.join(", ")}.`);
      return;
    }
    setEnCours(true);
    const res = await fetch(`/api/depenses/${depense.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fournisseurId, description, lignes, tpsPayee, tvqPayee, dateFacture, dateEcheance }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    onTermine();
  }

  return (
    <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} style={{ ...champStyle, marginBottom: 0 }}>
        {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
      </select>
      <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" style={{ ...champStyle, marginBottom: 0 }} />

      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {lignes.map((l, i) => (
          <LigneDepenseInput
            key={i} ligne={l} index={i} categories={categories}
            onChange={modifierLigne} onRetirer={retirerLigne} peutRetirer={lignes.length > 1}
          />
        ))}
        <button type="button" onClick={ajouterLigne} style={{ fontSize: 11, color: "var(--accent)", background: "none", border: "1px dashed var(--border)", borderRadius: 6, padding: "5px 8px", cursor: "pointer", alignSelf: "flex-start" }}>
          + Ajouter une ligne (autre poste)
        </button>
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Date de la facture</label>
          <input type="date" max="9999-12-31" value={dateFacture} onChange={(e) => setDateFacture(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Échéance (optionnel)</label>
          <input type="date" max="9999-12-31" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={() => { setTpsPayee((sousTotal * (tpsTaux / 100)).toFixed(2)); setTvqPayee((sousTotal * (tvqTaux / 100)).toFixed(2)); }}
          style={{ fontSize: 10.5, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}
        >
          Calculer les taxes à partir des lignes
        </button>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <input type="number" min={0} step="0.01" value={tpsPayee} onChange={(e) => setTpsPayee(e.target.value)} placeholder="TPS" style={{ ...champStyle, marginBottom: 0, flex: 1 }} />
        <input type="number" min={0} step="0.01" value={tvqPayee} onChange={(e) => setTvqPayee(e.target.value)} placeholder="TVQ" style={{ ...champStyle, marginBottom: 0, flex: 1 }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <span style={{ color: "var(--text-muted)" }}>Total (lignes + taxes)</span>
        <span style={{ fontWeight: 700 }}>{argent(grandTotal)}</span>
      </div>
      {depense.statut === "PAYEE" && (
        <p style={{ fontSize: 10.5, color: "var(--text-muted)", margin: 0 }}>
          Déjà payée — l'écriture de paiement sera ajustée automatiquement si le montant change.
        </p>
      )}
      {erreur && <p style={{ color: "var(--danger)", fontSize: 11.5, margin: 0 }}>{erreur}</p>}
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={sauvegarder} disabled={enCours} className="bouton-3d" style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "…" : "✓ Sauvegarder la correction"}
        </button>
        <button onClick={onAnnuler} style={{ flex: 1, padding: 8, borderRadius: 6, fontSize: 12, background: "none", border: "1px solid var(--border)", color: "var(--text-muted)", cursor: "pointer" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function LigneDepenseInput({ ligne, index, categories, onChange, onRetirer, peutRetirer, pieces, categorieInventaireId, onNouvellePiece }) {
  const pieceLiee = !!ligne.pieceId;
  const [creationPieceEnCours, setCreationPieceEnCours] = useState(false);
  const [nouvelleNom, setNouvelleNom] = useState("");
  const [nouveauNumero, setNouveauNumero] = useState("");
  const [nouveauPrix, setNouveauPrix] = useState("");
  const [erreurNouvellePiece, setErreurNouvellePiece] = useState("");
  const [creationEnCours, setCreationEnCours] = useState(false);

  // Une ligne liée à une pièce débite toujours l'actif Inventaire (1200), peu
  // importe le poste de dépense normalement choisi — ce n'est pas une charge
  // tant que la pièce n'est pas vendue (voir lib/comptabilite.js).
  function choisirPiece(valeur) {
    if (valeur === "__nouvelle__") {
      setCreationPieceEnCours(true);
      return;
    }
    onChange(index, "pieceId", valeur || null);
    onChange(index, "categorieDepenseId", valeur ? categorieInventaireId : (categories[0]?.id || ""));
  }

  async function creerNouvellePiece() {
    setErreurNouvellePiece("");
    if (!nouvelleNom.trim() || !nouveauNumero.trim() || !nouveauPrix) {
      setErreurNouvellePiece("Nom, numéro et prix de vente sont requis.");
      return;
    }
    setCreationEnCours(true);
    const res = await fetch("/api/inventaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nouvelleNom, numero: nouveauNumero, prix: nouveauPrix, qte: 0 }),
    });
    setCreationEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreurNouvellePiece(data.erreur || "Erreur lors de la création.");
      return;
    }
    const piece = await res.json();
    onNouvellePiece(piece);
    choisirPiece(piece.id);
    setCreationPieceEnCours(false);
    setNouvelleNom(""); setNouveauNumero(""); setNouveauPrix("");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {pieceLiee ? (
          <div style={{ ...champStyle, marginBottom: 0, flex: 1.2, display: "flex", alignItems: "center", color: "var(--text-muted)", fontSize: 12 }}>
            📦 Inventaire de pièces (actif)
          </div>
        ) : (
          <select value={ligne.categorieDepenseId} onChange={(e) => onChange(index, "categorieDepenseId", e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1.2 }}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.compteDepenseNumero} — {c.nom}</option>)}
          </select>
        )}
        <input
          placeholder="Note (optionnel)" value={ligne.description}
          onChange={(e) => onChange(index, "description", e.target.value)}
          style={{ ...champStyle, marginBottom: 0, flex: 1 }}
        />
        <input
          type="number" min={0} step="0.01" placeholder="Montant"
          value={ligne.montant} onChange={(e) => onChange(index, "montant", e.target.value)}
          style={{ ...champStyle, marginBottom: 0, width: 90 }}
        />
        {peutRetirer && (
          <button type="button" onClick={() => onRetirer(index)} style={{ background: "none", border: "none", color: "var(--danger)", cursor: "pointer", fontSize: 14, padding: "0 2px" }}>✕</button>
        )}
      </div>
      {pieces && !creationPieceEnCours && (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select
            value={ligne.pieceId || ""}
            onChange={(e) => choisirPiece(e.target.value)}
            style={{ ...champStyle, marginBottom: 0, flex: 1.2, fontSize: 11.5, color: "var(--text-muted)" }}
          >
            <option value="">— pas de réception d'inventaire —</option>
            {pieces.map((p) => <option key={p.id} value={p.id}>{p.nom} ({p.numero}) — {formaterQte(p.qte)} en stock</option>)}
            <option value="__nouvelle__">+ Créer une nouvelle pièce…</option>
          </select>
          {ligne.pieceId && (
            <input
              type="number" min={1} step="1" placeholder="Qté reçue"
              value={ligne.qteRecue || ""} onChange={(e) => onChange(index, "qteRecue", e.target.value)}
              style={{ ...champStyle, marginBottom: 0, width: 90, fontSize: 11.5 }}
            />
          )}
        </div>
      )}
      {creationPieceEnCours && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, background: "var(--bg)", borderRadius: 6, padding: 8 }}>
          <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
            📦 Nouvel article — ajouté au stock à 0, puis reçu avec la quantité ci-dessous une fois créé.
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input placeholder="Nom de la pièce" value={nouvelleNom} onChange={(e) => setNouvelleNom(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1.4, fontSize: 11.5 }} />
            <input placeholder="Numéro" value={nouveauNumero} onChange={(e) => setNouveauNumero(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1, fontSize: 11.5 }} />
            <input type="number" min={0} step="0.01" placeholder="Prix de vente" value={nouveauPrix} onChange={(e) => setNouveauPrix(e.target.value)} style={{ ...champStyle, marginBottom: 0, width: 90, fontSize: 11.5 }} />
          </div>
          {erreurNouvellePiece && <p style={{ color: "var(--danger)", fontSize: 10.5, margin: 0 }}>{erreurNouvellePiece}</p>}
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" onClick={creerNouvellePiece} disabled={creationEnCours} style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
              {creationEnCours ? "…" : "✓ Créer et lier"}
            </button>
            <button type="button" onClick={() => setCreationPieceEnCours(false)} style={{ fontSize: 11, color: "var(--text-muted)", background: "none", border: "1px solid var(--border)", padding: "5px 10px", borderRadius: 6, cursor: "pointer" }}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {!pieces && pieceLiee && (
        <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
          📦 Réception déjà appliquée à l'inventaire ({ligne.qteRecue} unité{ligne.qteRecue > 1 ? "s" : ""}) — non modifiable ici.
        </div>
      )}
    </div>
  );
}

function GestionFournisseurs({ fournisseurs, onModifie }) {
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [courriel, setCourriel] = useState("");
  const [adresse, setAdresse] = useState(ADRESSE_VIDE);
  const [enCours, setEnCours] = useState(false);
  const [modificationId, setModificationId] = useState(null);

  async function creer(e) {
    e.preventDefault();
    if (!nom.trim()) return;
    setEnCours(true);
    await fetch("/api/fournisseurs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, telephone, courriel, ...adresse }),
    });
    setEnCours(false);
    setNom(""); setTelephone(""); setCourriel(""); setAdresse(ADRESSE_VIDE);
    onModifie();
  }

  async function desactiver(id) {
    if (!window.confirm("Retirer ce fournisseur de la liste ?")) return;
    await fetch(`/api/fournisseurs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: false }),
    });
    onModifie();
  }

  return (
    <div style={stylePanneau}>
      <TitrePanneau icone="reglages" teinte={TEINTES.bleu} titre="Gérer les fournisseurs" sousTitre="Ajouter, corriger ou retirer un fournisseur de la liste." />
      <div style={{ display: "flex", flexDirection: "column", marginBottom: 12, borderBottom: "1px solid var(--border)" }}>
        {fournisseurs.map((f) =>
          modificationId === f.id ? (
            <LigneEditionFournisseur key={f.id} fournisseur={f} onTermine={() => { setModificationId(null); onModifie(); }} onAnnuler={() => setModificationId(null)} />
          ) : (
            <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 2px", borderTop: "1px solid var(--border)" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{f.nom}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {[f.telephone, adresseComplete(f)].filter(Boolean).join(" · ") || "Aucune coordonnée"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <BoutonIcone icone="crayon" titre="Corriger" onClick={() => setModificationId(f.id)} />
                <BoutonIcone icone="poubelle" titre="Retirer" couleur="var(--danger)" onClick={() => desactiver(f.id)} />
              </div>
            </div>
          )
        )}
        {fournisseurs.length === 0 && <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Aucun fournisseur encore.</p>}
      </div>
      <form onSubmit={creer} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <input placeholder="Nom du fournisseur" value={nom} onChange={(e) => setNom(e.target.value)} style={champStyle} />
        <input placeholder="Téléphone (optionnel)" value={telephone} type="tel" onChange={(e) => setTelephone(e.target.value)} onBlur={(e) => setTelephone(formaterTelephone(e.target.value))} style={champStyle} />
        <input placeholder="Courriel (optionnel)" value={courriel} onChange={(e) => setCourriel(e.target.value)} style={champStyle} />
        <ChampsAdresseFournisseur valeur={adresse} onChange={setAdresse} style={champStyle} />
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: 9, borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "…" : "+ Ajouter le fournisseur"}
        </button>
      </form>
    </div>
  );
}

const ADRESSE_VIDE = { adresse: "", ville: "", province: PROVINCE_DEFAUT, codePostal: "" };

// Adresse, ville, province et code postal d'un fournisseur — valeur : objet
// { adresse, ville, province, codePostal }
function ChampsAdresseFournisseur({ valeur, onChange, style }) {
  const champ = (cle) => (v) => onChange((a) => ({ ...a, [cle]: v }));
  const remplir = remplisseurAdresse({
    ville: valeur.ville, setAdresse: champ("adresse"), setVille: champ("ville"),
    setProvince: champ("province"), setCodePostal: champ("codePostal"),
  });
  return (
    <>
      <ChampAdresse placeholder="Adresse (optionnel)" valeur={valeur.adresse} onChange={champ("adresse")} onChoisir={remplir.onChoisir} style={style} />
      <ChampVille placeholder="Ville" valeur={valeur.ville} onChange={champ("ville")} codePostal={valeur.codePostal} style={style} />
      <div style={{ display: "flex", gap: 6 }}>
        <SelectProvince valeur={valeur.province} onChange={champ("province")} style={{ ...style, flex: 1 }} />
        <ChampCodePostal placeholder="Code postal" valeur={valeur.codePostal} onChange={champ("codePostal")} onSecteur={remplir.onSecteur} style={{ ...style, width: 110 }} />
      </div>
    </>
  );
}

function LigneEditionFournisseur({ fournisseur, onTermine, onAnnuler }) {
  const [nom, setNom] = useState(fournisseur.nom);
  const [telephone, setTelephone] = useState(fournisseur.telephone || "");
  const [courriel, setCourriel] = useState(fournisseur.courriel || "");
  const [adresse, setAdresse] = useState({
    adresse: fournisseur.adresse || "", ville: fournisseur.ville || "",
    province: fournisseur.province || PROVINCE_DEFAUT, codePostal: fournisseur.codePostal || "",
  });
  const [enCours, setEnCours] = useState(false);

  async function sauvegarder() {
    setEnCours(true);
    await fetch(`/api/fournisseurs/${fournisseur.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, telephone, courriel, ...adresse }),
    });
    setEnCours(false);
    onTermine();
  }

  return (
    <div style={{ background: "var(--bg)", borderRadius: 8, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
      <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom" style={{ ...champStyle, marginBottom: 0 }} />
      <input value={telephone} type="tel" onChange={(e) => setTelephone(e.target.value)} onBlur={(e) => setTelephone(formaterTelephone(e.target.value))} placeholder="Téléphone" style={{ ...champStyle, marginBottom: 0 }} />
      <input value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="Courriel" style={{ ...champStyle, marginBottom: 0 }} />
      <ChampsAdresseFournisseur valeur={adresse} onChange={setAdresse} style={{ ...champStyle, marginBottom: 0 }} />
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={sauvegarder} disabled={enCours} style={{ flex: 1, fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "1px solid var(--border)", padding: 7, borderRadius: 6, cursor: "pointer" }}>
          ✓ Sauvegarder
        </button>
        <button onClick={onAnnuler} style={{ flex: 1, fontSize: 11, color: "var(--text-muted)", background: "none", border: "1px solid var(--border)", padding: 7, borderRadius: 6, cursor: "pointer" }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function GestionCategories({ categories, comptesDepense, onModifie }) {
  const [nom, setNom] = useState("");
  const [modeCompte, setModeCompte] = useState("nouveau"); // "existant" | "nouveau"
  const [compteDepenseNumero, setCompteDepenseNumero] = useState(comptesDepense[0]?.numero || "");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    if (!nom.trim()) return;
    setEnCours(true);
    const res = await fetch("/api/comptabilite/categories-depense", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        modeCompte === "nouveau" ? { nom, nomNouveauCompte: nom } : { nom, compteDepenseNumero }
      ),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    setNom("");
    onModifie();
  }

  async function desactiver(id) {
    if (!window.confirm("Retirer ce poste de dépense ?")) return;
    await fetch(`/api/comptabilite/categories-depense/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: false }),
    });
    onModifie();
  }

  return (
    <div style={stylePanneau}>
      <TitrePanneau icone="liste" teinte={TEINTES.bleu} titre="Postes de dépenses" sousTitre="Chaque poste est relié à un compte de dépense." />
      <div style={{ display: "flex", flexDirection: "column", marginBottom: 12, borderBottom: "1px solid var(--border)" }}>
        {categories.map((c) => (
          <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 34, padding: "4px 2px", borderTop: "1px solid var(--border)" }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{c.nom} <span style={{ color: "var(--text-muted)", fontFamily: "monospace", fontWeight: 400 }}>→ {c.compteDepenseNumero}</span></span>
            {c.code !== "GENERAL" && (
              <BoutonIcone icone="poubelle" titre="Retirer" couleur="var(--danger)" onClick={() => desactiver(c.id)} />
            )}
          </div>
        ))}
      </div>
      <form onSubmit={creer} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <input placeholder="Nom du poste (ex : Huile et lubrifiants)" value={nom} onChange={(e) => setNom(e.target.value)} style={{ ...champStyle, marginBottom: 0 }} />

        <div style={{ display: "flex", gap: 4, background: "var(--bg)", borderRadius: 8, padding: 3 }}>
          <button type="button" onClick={() => setModeCompte("nouveau")} style={{ flex: 1, fontSize: 11, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "nouveau" ? "var(--accent)" : "none", color: modeCompte === "nouveau" ? "#17150f" : "var(--text-muted)" }}>
            + Nouveau compte
          </button>
          <button type="button" onClick={() => setModeCompte("existant")} style={{ flex: 1, fontSize: 11, fontWeight: 700, padding: "6px 8px", borderRadius: 6, border: "none", cursor: "pointer", background: modeCompte === "existant" ? "var(--accent)" : "none", color: modeCompte === "existant" ? "#17150f" : "var(--text-muted)" }}>
            Compte existant
          </button>
        </div>

        {modeCompte === "nouveau" ? (
          <p style={{ fontSize: 10.5, color: "var(--text-muted)", margin: "2px 0 0" }}>Un compte "{nom || "…"}" sera créé automatiquement, avec le prochain numéro disponible.</p>
        ) : (
          <select value={compteDepenseNumero} onChange={(e) => setCompteDepenseNumero(e.target.value)} style={{ ...champStyle, marginBottom: 0 }}>
            {comptesDepense.map((c) => <option key={c.id} value={c.numero}>{c.numero} — {c.nom}</option>)}
          </select>
        )}

        {erreur && <p style={{ color: "var(--danger)", fontSize: 11.5 }}>{erreur}</p>}
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: 9, borderRadius: 8, fontSize: 12, fontWeight: 700 }}>
          {enCours ? "…" : "+ Ajouter le poste"}
        </button>
      </form>
    </div>
  );
}

function FormulaireDepense({ fournisseurs, categoriesInitiales, comptesDepense, pieces, categorieInventaireId, tpsTaux, tvqTaux, fournisseurInitial, lectureFacture, onCree, onCategorieCreee }) {
  const [categories, setCategories] = useState(categoriesInitiales);
  const [piecesDisponibles, setPiecesDisponibles] = useState(pieces);
  const [fournisseurId, setFournisseurId] = useState(fournisseurs.some((f) => f.id === fournisseurInitial) ? fournisseurInitial : (fournisseurs[0]?.id || ""));
  const [description, setDescription] = useState("");
  const [lignes, setLignes] = useState([{ categorieDepenseId: categoriesInitiales[0]?.id || "", montant: "", description: "", pieceId: null, qteRecue: "" }]);
  const [tpsPayee, setTpsPayee] = useState("");
  const [tvqPayee, setTvqPayee] = useState("");
  const [dateFacture, setDateFacture] = useState(new Date().toISOString().slice(0, 10));
  // Échéance : Net 30 par défaut (le plus courant) — alimente les alertes
  // « en retard » / « à payer cette semaine » du tableau de bord.
  const [condition, setCondition] = useState("30");
  const [dateEcheancePrecise, setDateEcheancePrecise] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  // Lecture automatique d'une facture (photo ou PDF) — lib/lectureFacture.js :
  // remplit le formulaire, à vérifier avant d'enregistrer
  const [lecture, setLecture] = useState(null); // null | { enCours } | { erreur } | { avertissements }
  async function lireFichierFacture(e) {
    const fichier = e.target.files?.[0];
    e.target.value = ""; // permet de rechoisir le même fichier
    if (!fichier) return;
    setErreur("");
    setLecture({ enCours: true });
    const envoi = new FormData();
    envoi.append("fichier", fichier);
    if (categories[0]?.id) envoi.append("categorieDefautId", lignes[0]?.categorieDepenseId || categories[0].id);
    const res = await fetch("/api/depenses/lire-facture", { method: "POST", body: envoi }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data) return setLecture({ erreur: data?.erreur || "La lecture a échoué. Réessaie, ou entre la facture à la main." });
    if (data.fournisseurId) setFournisseurId(data.fournisseurId);
    if (data.description) setDescription(data.description);
    if (data.lignes.length > 0) setLignes(data.lignes.map((l) => ({ ...l, pieceId: null, qteRecue: "" })));
    setTpsPayee(data.tpsPayee);
    setTvqPayee(data.tvqPayee);
    if (data.dateFacture) setDateFacture(data.dateFacture);
    if (data.dateEcheance) {
      setCondition("DATE");
      setDateEcheancePrecise(data.dateEcheance);
    }
    setLecture({ avertissements: data.avertissements });
  }

  const joursCondition = CONDITIONS_PAIEMENT.find((c) => c.valeur === condition)?.jours;
  const dateEcheance = condition === "DATE" ? dateEcheancePrecise : joursCondition != null && dateFacture ? ajouterJours(dateFacture, joursCondition) : "";

  const sousTotal = lignes.reduce((s, l) => s + (Number(l.montant) || 0), 0);
  const grandTotal = sousTotal + (Number(tpsPayee) || 0) + (Number(tvqPayee) || 0);

  function modifierLigne(index, champ, valeur) {
    setLignes((prev) => prev.map((l, i) => (i === index ? { ...l, [champ]: valeur } : l)));
  }
  function ajouterLigne() {
    setLignes((prev) => [...prev, { categorieDepenseId: categories[0]?.id || "", montant: "", description: "", pieceId: null, qteRecue: "" }]);
  }
  function retirerLigne(index) {
    setLignes((prev) => prev.filter((_, i) => i !== index));
  }
  function ajouterNouvellePiece(piece) {
    setPiecesDisponibles((prev) => [...prev, piece].sort((a, b) => a.nom.localeCompare(b.nom)));
  }
  function calculerTaxesAutomatiquement() {
    if (!sousTotal) return;
    setTpsPayee((sousTotal * (tpsTaux / 100)).toFixed(2));
    setTvqPayee((sousTotal * (tvqTaux / 100)).toFixed(2));
  }

  const [afficherNouveauPoste, setAfficherNouveauPoste] = useState(false);
  const [nomNouveauPoste, setNomNouveauPoste] = useState("");
  const [creationPosteEnCours, setCreationPosteEnCours] = useState(false);

  async function creerPoste() {
    if (!nomNouveauPoste.trim()) return;
    setCreationPosteEnCours(true);
    setErreur("");
    const res = await fetch("/api/comptabilite/categories-depense", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom: nomNouveauPoste, nomNouveauCompte: nomNouveauPoste }),
    });
    setCreationPosteEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur lors de la création du poste.");
      return;
    }
    const nouveauPoste = await res.json();
    setCategories((prev) => [...prev, nouveauPoste]);
    setNomNouveauPoste("");
    setAfficherNouveauPoste(false);
    onCategorieCreee(); // rafraîchit la vraie liste côté serveur, pour que ça reste après réouverture
  }

  async function creer(e) {
    e.preventDefault();
    setErreur("");
    const manquants = [];
    if (!fournisseurId) manquants.push("Fournisseur");
    if (!description.trim()) manquants.push("Description");
    if (lignes.length === 0 || lignes.some((l) => !l.categorieDepenseId || !l.montant || Number(l.montant) <= 0)) {
      manquants.push("Poste et montant de chaque ligne");
    }
    if (lignes.some((l) => l.pieceId && !(Number(l.qteRecue) > 0))) {
      manquants.push("Quantité reçue pour chaque ligne liée à une pièce");
    }
    if (manquants.length > 0) {
      setErreur(`Champ(s) manquant(s) : ${manquants.join(", ")}.`);
      return;
    }
    setEnCours(true);
    const res = await fetch("/api/depenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fournisseurId, description, lignes, tpsPayee, tvqPayee, dateFacture, dateEcheance }),
    });
    setEnCours(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErreur(data.erreur || "Erreur.");
      return;
    }
    onCree();
  }

  if (fournisseurs.length === 0) {
    return <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 16 }}>Ajoute d'abord un fournisseur (« Gérer les fournisseurs », dans les outils plus bas).</p>;
  }

  return (
    <form onSubmit={creer} style={stylePanneau}>
      <TitrePanneau icone="presse" titre="Nouvelle dépense" sousTitre="Facture d'un fournisseur, répartie sur un ou plusieurs postes." />
      {lectureFacture && (
        <div style={{ marginBottom: 12 }}>
          <label style={{ ...boutonPointille, display: "block", textAlign: "center", padding: "12px 8px", fontSize: 13.5, cursor: lecture?.enCours ? "wait" : "pointer", opacity: lecture?.enCours ? 0.7 : 1 }}>
            {lecture?.enCours ? "Lecture de la facture…" : "📷 Remplir à partir d'une photo ou d'un PDF de la facture"}
            <input type="file" accept="image/*,application/pdf" onChange={lireFichierFacture} disabled={!!lecture?.enCours} style={{ display: "none" }} />
          </label>
          {lecture?.erreur && <p role="alert" style={{ color: "var(--danger)", fontSize: 12.5, margin: "6px 0 0" }}>{lecture.erreur}</p>}
          {lecture?.avertissements && (
            <div role="status" style={{ marginTop: 6, padding: "8px 10px", borderRadius: 10, border: "1px solid var(--accent)", background: "rgba(232,163,61,0.12)", fontSize: 12.5 }}>
              <strong>Facture lue — vérifie chaque champ avant d&apos;enregistrer.</strong>
              {lecture.avertissements.map((a) => <div key={a} style={{ marginTop: 4 }}>⚠️ {a}</div>)}
            </div>
          )}
        </div>
      )}
      <label style={labelStyle}>Fournisseur</label>
      <select value={fournisseurId} onChange={(e) => setFournisseurId(e.target.value)} style={champStyle}>
        {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
      </select>

      <label style={labelStyle}>Description de la facture</label>
      <input placeholder="Ex : Facture #1234" value={description} onChange={(e) => setDescription(e.target.value)} style={champStyle} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Postes de dépenses — un même fournisseur peut être fractionné sur plusieurs postes</label>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 6 }}>
        {lignes.map((l, i) => (
          <LigneDepenseInput
            key={i} ligne={l} index={i} categories={categories} pieces={piecesDisponibles} categorieInventaireId={categorieInventaireId}
            onChange={modifierLigne} onRetirer={retirerLigne} peutRetirer={lignes.length > 1} onNouvellePiece={ajouterNouvellePiece}
          />
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
        <button type="button" onClick={ajouterLigne} style={boutonPointille}>
          + Ajouter une ligne
        </button>
        <button type="button" onClick={() => setAfficherNouveauPoste((v) => !v)} style={boutonPointille}>
          {afficherNouveauPoste ? "Annuler le poste" : "+ Nouveau poste"}
        </button>
      </div>
      {afficherNouveauPoste && (
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <input placeholder="Nom du nouveau poste" value={nomNouveauPoste} onChange={(e) => setNomNouveauPoste(e.target.value)} style={{ ...champStyle, marginBottom: 0, flex: 1 }} />
            <button type="button" onClick={creerPoste} disabled={creationPosteEnCours} style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", background: "none", border: "1px solid var(--border)", padding: "0 10px", borderRadius: 6, cursor: "pointer" }}>
              {creationPosteEnCours ? "…" : "✓ Créer"}
            </button>
          </div>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Date de la facture</label>
          <input type="date" max="9999-12-31" value={dateFacture} onChange={(e) => setDateFacture(e.target.value)} style={champStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Conditions de paiement</label>
          <select value={condition} onChange={(e) => setCondition(e.target.value)} style={champStyle}>
            {CONDITIONS_PAIEMENT.map((c) => <option key={c.valeur} value={c.valeur}>{c.label}</option>)}
          </select>
        </div>
      </div>
      {condition === "DATE" ? (
        <>
          <label style={labelStyle}>Date d'échéance</label>
          <input type="date" max="9999-12-31" value={dateEcheancePrecise} onChange={(e) => setDateEcheancePrecise(e.target.value)} style={champStyle} />
        </>
      ) : dateEcheance && (
        <p style={{ fontSize: 10.5, color: "var(--text-muted)", margin: "-4px 0 8px" }}>Échéance : {dateEcheance}</p>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <label style={{ ...labelStyle, marginBottom: 0 }}>Taxes payées (optionnel — récupérables)</label>
        <button type="button" onClick={calculerTaxesAutomatiquement} style={{ fontSize: 10.5, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
          Calculer à partir des lignes
        </button>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1 }}>
          <input type="number" min={0} step="0.01" placeholder={`TPS (${tpsTaux}%)`} value={tpsPayee} onChange={(e) => setTpsPayee(e.target.value)} style={champStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <input type="number" min={0} step="0.01" placeholder={`TVQ (${tvqTaux}%)`} value={tvqPayee} onChange={(e) => setTvqPayee(e.target.value)} style={champStyle} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", borderRadius: 12, background: "rgba(232,163,61,0.16)", marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)" }}>Total dû au fournisseur</span>
        <span style={{ fontSize: 18, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(grandTotal)}</span>
      </div>
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12 }}>{erreur}</p>}
      <button type="submit" disabled={enCours} className="bouton-3d" style={{ width: "100%", padding: 12, borderRadius: 12, fontWeight: 700, fontSize: 14 }}>
        {enCours ? "Enregistrement…" : "Enregistrer la dépense"}
      </button>
    </form>
  );
}

const champStyle = {
  width: "100%", padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 13, marginBottom: 8, boxSizing: "border-box",
};
const boutonPointille = {
  padding: "9px 8px", borderRadius: 10, fontSize: 12.5, fontWeight: 700, cursor: "pointer",
  color: "var(--accent-ombre)", background: "none", border: "1.5px dashed var(--accent)",
};
const labelStyle = { fontSize: 11, color: "var(--text-muted)", display: "block", marginBottom: 3 };
