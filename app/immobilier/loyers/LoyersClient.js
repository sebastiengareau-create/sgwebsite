"use client";

import { useState } from "react";
import ChampArgent, { lireMontant } from "@/app/components/ChampArgent";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BandeauImmo from "@/app/immobilier/BandeauImmo";
import { argent, dateLisible, libelle, periodeLisible, nomsLocataires, loyerDuMois, MODES_PAIEMENT, JOURS_RETARD_TAL } from "@/lib/immobilierCalculs";
import { NavImmo, Section, Onglets, Vide, Tableau, cellule, celluleDroite, useApi, Erreur, Statistique, Solde, nomLogement, lien, aujourdhui, champStyle, BoutonEnvoyer } from "../ui";
import { ChoixPuces } from "../../copropriete/ui";
import DeclarationsInterac from "@/app/components/DeclarationsInterac";
import PrelevementsGestion from "@/app/components/PrelevementsGestion";

// Les 12 derniers mois et le suivant
function moisProposes(courante) {
  const [a, m] = courante.split("-").map(Number);
  return Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(a, m - 1 + 1 - i, 15)).toISOString().slice(0, 7));
}

const FILTRES = [
  { code: "DUS", label: "À encaisser" },
  { code: "RETARD", label: "En retard" },
  { code: "AJOUR", label: "À jour" },
  { code: "TOUS", label: "Tous" },
];

// Mode de paiement habituel du bail (inscrit au bail, section D)
const modeDuBail = (b) => (b.chequesPostdates ? "CHEQUE" : MODES_PAIEMENT.some((m) => m.code === b.modePaiement) ? b.modePaiement : "VIREMENT");
const sansAccents = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default function LoyersClient({ courriel, periode, courante, baux, charges, soldes, comptes, paiements, dus, relances = {}, onglet: ongletInit, interac = null, interacActif = false, prelevements = null, prelevementActif = false }) {
  const [onglet, setOnglet] = useState(ongletInit);
  const nbRetards = dus.filter((b) => comptes[b.id]?.enRetard > 0.005).length;
  const onglets = [
    { code: "MOIS", label: "Loyers du mois" },
    { code: "RETARDS", label: "Retards", nombre: nbRetards || undefined },
    { code: "PAIEMENTS", label: "Paiements reçus" },
  ];
  return (
    <div className="conteneur-page">
      <BandeauImmo icone="💵" titre="Loyers" sousTitre="Loyers du mois, paiements reçus et retards." />
      <NavImmo actif="/immobilier/loyers" />
      <DeclarationsInterac donnees={interac} actif={interacActif} lienReglages="/immobilier/automatisations#interac" />
      <PrelevementsGestion donnees={prelevements} actif={prelevementActif} lienReglages="/immobilier/automatisations#prelevement" />
      <Onglets options={onglets} valeur={onglet} onChange={setOnglet} />
      {onglet === "MOIS" && <Mois periode={periode} courante={courante} baux={baux} charges={charges} soldes={soldes} comptes={comptes} paiements={paiements} courriel={courriel} />}
      {onglet === "RETARDS" && <Retards dus={dus} comptes={comptes} courriel={courriel} relances={relances} />}
      {onglet === "PAIEMENTS" && <Paiements paiements={paiements} courriel={courriel} />}
    </div>
  );
}

function Mois({ periode, courante, baux, charges, soldes, comptes, paiements, courriel }) {
  const router = useRouter();
  const { appeler, enCours, erreur } = useApi();
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [coches, setCoches] = useState(() => new Set());
  // Paiements inscrits depuis l'ouverture de la page : la ligne reste
  // affichée (avec son reçu) même si le compte n'entre plus dans le filtre
  const [faits, setFaits] = useState({});
  const chargeDe = Object.fromEntries(charges.map((c) => [c.bailId, c]));
  // Paiements reçus pendant le mois affiché, par bail (un loyer payé en partie)
  const recuDe = {};
  for (const p of paiements) if (String(p.date).slice(0, 7) === periode) recuDe[p.bail.id] = arrondi2((recuDe[p.bail.id] || 0) + p.montant);
  const lignes = baux
    .map((b) => ({ ...b, du: loyerDuMois(b, periode), charge: chargeDe[b.id], solde: soldes[b.id] || 0, compte: comptes[b.id], recu: recuDe[b.id] || 0, mode: modeDuBail(b) }))
    .filter((b) => b.charge || (b.statut === "ACTIF" && b.du > 0))
    .sort((a, b) => a.logement.immeuble.nom.localeCompare(b.logement.immeuble.nom) || a.logement.numero.localeCompare(b.logement.numero, "fr", { numeric: true }));
  const aGenerer = lignes.filter((l) => !l.charge && l.statut === "ACTIF");
  const totalDu = lignes.reduce((s, l) => s + (l.charge?.montant ?? l.du), 0);
  const enRetard = lignes.filter((l) => l.compte?.enRetard > 0.005);
  const aEncaisser = lignes.filter((l) => l.solde > 0.005);
  const aRecevoir = aEncaisser.filter((l) => !(l.compte?.enRetard > 0.005));
  const aJour = lignes.filter((l) => l.solde <= 0.005);
  const totalRecu = lignes.reduce((s, l) => s + l.recu, 0);
  const partiels = lignes.filter((l) => l.recu > 0.005 && l.solde > 0.005).length;

  const [filtre, setFiltre] = useState(aEncaisser.length > 0 ? "DUS" : "TOUS");
  const nombre = { DUS: aEncaisser.length, RETARD: enRetard.length, AJOUR: aJour.length, TOUS: lignes.length };
  const dansFiltre = (l) => filtre === "TOUS" || (filtre === "DUS" ? l.solde > 0.005 : filtre === "RETARD" ? l.compte?.enRetard > 0.005 : l.solde <= 0.005);
  const terme = sansAccents(recherche.trim());
  const correspond = (l) => !terme || sansAccents(`${nomsLocataires(l)} ${l.logement.immeuble.nom} ${nomLogement(l.logement)}`).includes(terme);
  const visibles = lignes.filter((l) => (dansFiltre(l) || faits[l.id]) && correspond(l));

  // Encaissement en lot : les comptes cochés, chacun pour son solde, au mode de son bail
  const cochables = visibles.filter((l) => l.solde > 0.005 && !faits[l.id]);
  const choisis = lignes.filter((l) => coches.has(l.id) && l.solde > 0.005 && !faits[l.id]);
  const totalChoisis = arrondi2(choisis.reduce((s, l) => s + l.solde, 0));
  const tousCoches = cochables.length > 0 && cochables.every((l) => coches.has(l.id));
  const basculer = (id) => setCoches((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const basculerTous = () => setCoches(tousCoches ? new Set() : new Set(cochables.map((l) => l.id)));

  async function generer() {
    const data = await appeler("/api/immobilier/charges", "POST", { generer: periode });
    if (data) setMessage(`${data.creees} loyer${data.creees > 1 ? "s" : ""} inscrit${data.creees > 1 ? "s" : ""} pour ${periodeLisible(periode)}.`);
  }

  async function encaisserLot() {
    if (choisis.length === 0) return;
    const modes = [...new Set(choisis.map((l) => libelle(MODES_PAIEMENT, l.mode).toLowerCase()))].join(", ");
    if (!window.confirm(`Inscrire ${choisis.length} paiement${choisis.length > 1 ? "s" : ""} reçu${choisis.length > 1 ? "s" : ""} aujourd'hui, pour ${argent(totalChoisis)} en tout (${modes}) ? Chaque compte est payé pour son solde.`)) return;
    const r = await appeler("/api/immobilier/paiements/lot", "POST", { date: aujourdhui(), paiements: choisis.map((l) => ({ bailId: l.id, montant: l.solde, mode: l.mode })) });
    if (!r) return;
    setFaits((f) => ({ ...f, ...Object.fromEntries(choisis.map((l, i) => [l.id, { id: r.ids[i], montant: l.solde, reste: 0 }])) }));
    setCoches(new Set());
    setMessage(`${r.crees} paiement${r.crees > 1 ? "s" : ""} inscrit${r.crees > 1 ? "s" : ""} — ${argent(totalChoisis)}.${r.avertissement ? ` ${r.avertissement}` : ""}`);
  }

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 14 }}>
        <select value={periode} onChange={(e) => router.push(`/immobilier/loyers?mois=${e.target.value}`)} aria-label="Mois" style={{ ...champStyle, width: "auto", marginBottom: 0, textTransform: "capitalize" }}>
          {moisProposes(courante).map((p) => <option key={p} value={p}>{periodeLisible(p)}</option>)}
        </select>
        {aGenerer.length > 0 && (
          <button type="button" onClick={generer} disabled={enCours} className="bouton-3d" style={{ padding: "10px 16px", borderRadius: 12, fontSize: 14, fontWeight: 700 }}>
            {enCours ? "…" : `Inscrire les loyers de ${periodeLisible(periode)} (${aGenerer.length})`}
          </button>
        )}
        {message && <span role="status" style={{ fontSize: 13, fontWeight: 700, color: "var(--success)" }}>{message}</span>}
      </div>
      <Erreur texte={erreur} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(totalDu)} label={`Loyers de ${periodeLisible(periode)}`} teinte="var(--immo)" />
        <Statistique valeur={argent(totalRecu)} label={`Reçu en ${periodeLisible(periode)}`} note={partiels ? `${partiels} paiement${partiels > 1 ? "s" : ""} partiel${partiels > 1 ? "s" : ""}` : undefined} teinte="var(--success)" />
        <Statistique valeur={aJour.length} label="Comptes à jour" teinte="var(--success)" />
        <Statistique valeur={aRecevoir.length} label="À recevoir" note="loyer pas encore échu" teinte="var(--avertissement)" />
        <Statistique valeur={enRetard.length} label="Comptes en retard" teinte={enRetard.length ? "var(--danger)" : "var(--success)"} />
      </div>

      <ChoixPuces label="Comptes à afficher" options={FILTRES.map((f) => ({ ...f, nombre: nombre[f.code] }))} valeur={filtre} onChange={setFiltre}>
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Locataire, immeuble, logement…" aria-label="Chercher un locataire ou un logement" style={{ ...champStyle, width: "auto", flex: "1 1 170px", marginBottom: 0 }} />
      </ChoixPuces>
      <Aide>
        Inscrire les loyers ajoute au compte de chaque bail en cours le loyer du mois (au prorata si le bail commence ou finit en cours de mois), payable au jour prévu au bail : il est « à recevoir » jusque-là, puis en retard dès le lendemain. « Payé » inscrit un paiement aujourd'hui pour le solde du compte ; « Partiel » inscrit un autre montant à la date voulue, et le reste demeure au compte du bail. Coche plusieurs comptes pour les encaisser d'un coup, chacun au mode de paiement de son bail. Le reçu indique le solde du compte après le paiement. Les loyers — et les prélèvements préautorisés et chèques postdatés — peuvent aussi s'inscrire tout seuls : <Link href="/immobilier/automatisations" style={lien}>Automatisations</Link>.
      </Aide>

      <div className="carte">
        {visibles.length === 0 ? (
          <Vide>{terme ? "Aucun compte ne correspond à la recherche." : lignes.length === 0 ? "Aucun bail ne couvre ce mois." : filtre === "RETARD" ? "Aucun retard. 🎉" : filtre === "DUS" ? "Rien à encaisser : tous les comptes sont à jour. 🎉" : "Aucun compte."}</Vide>
        ) : (
          <>
            <div className="ligne-loyer ligne-loyer-entete">
              <span className="qui" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {cochables.length > 0 && <input type="checkbox" checked={tousCoches} onChange={basculerTous} aria-label="Cocher tous les comptes à encaisser affichés" style={caseStyle} />}
                Locataires et logement
              </span>
              <span className="loyer">Loyer du mois</span>
              <span className="solde">Compte</span>
              <span className="action" />
            </div>
            {parImmeuble(visibles).map(([immeuble, liste]) => (
              <section key={immeuble} aria-label={immeuble}>
                <div style={{ fontSize: 11.5, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", fontWeight: 700, padding: "12px 2px 2px" }}>{immeuble}</div>
                {liste.map((l) => (
                  <LigneLoyer
                    key={l.id} l={l} courriel={courriel} coche={coches.has(l.id)} onCocher={() => basculer(l.id)} fait={faits[l.id]}
                    onFait={(r) => setFaits((f) => ({ ...f, [l.id]: r }))}
                    onFermer={() => setFaits((f) => { const n = { ...f }; delete n[l.id]; return n; })}
                  />
                ))}
              </section>
            ))}
          </>
        )}
      </div>

      {choisis.length > 0 && (
        <div className="barre-lot" role="region" aria-label="Encaisser les comptes cochés">
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong>{choisis.length} compte{choisis.length > 1 ? "s" : ""} coché{choisis.length > 1 ? "s" : ""}</strong> · {argent(totalChoisis)}
            <span style={{ display: "block", fontSize: 12, opacity: 0.85 }}>Chacun pour son solde, au mode de paiement de son bail</span>
          </span>
          <button type="button" onClick={() => setCoches(new Set())} disabled={enCours} style={{ background: "none", border: "none", color: "inherit", opacity: 0.85, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 }}>Décocher</button>
          <button type="button" onClick={encaisserLot} disabled={enCours} className="bouton-3d" style={{ padding: "10px 16px", borderRadius: 12, fontSize: 14, fontWeight: 800 }}>{enCours ? "…" : "💵 Payés aujourd'hui"}</button>
        </div>
      )}
    </>
  );
}

const caseStyle = { width: 18, height: 18, accentColor: "var(--immo-fort)", flexShrink: 0, cursor: "pointer", margin: 0 };

// Explication repliée sous « Comment ça marche ? »
function Aide({ children }) {
  return (
    <details style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 10px" }}>
      <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--accent)", width: "fit-content" }}>Comment ça marche ?</summary>
      <p style={{ margin: "6px 0 0", lineHeight: 1.5 }}>{children}</p>
    </details>
  );
}

// Lignes regroupées par immeuble, dans l'ordre du tri : [[nom, lignes], …]
function parImmeuble(lignes) {
  const groupes = new Map();
  for (const l of lignes) {
    const nom = l.logement.immeuble.nom;
    if (!groupes.has(nom)) groupes.set(nom, []);
    groupes.get(nom).push(l);
  }
  return [...groupes];
}

const arrondi2 = (x) => Math.round(x * 100) / 100;

// Une ligne des loyers du mois : case pour l'encaissement en lot, loyer, ce
// qui en est reçu, solde du compte et l'encaissement (tout le solde, ou un
// paiement partiel)
function LigneLoyer({ l, courriel, coche, onCocher, fait, onFait, onFermer }) {
  const [partiel, setPartiel] = useState(false);
  const montantLoyer = l.charge?.montant ?? l.du;
  const aPayer = l.solde > 0.005 && !fait;
  return (
    <div className="ligne-loyer" style={coche ? { background: "color-mix(in srgb, var(--immo) 7%, transparent)" } : undefined}>
      <span className="qui" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        {aPayer ? <input type="checkbox" checked={coche} onChange={onCocher} aria-label={`Cocher ${nomsLocataires(l)} pour l'encaissement en lot`} style={{ ...caseStyle, marginTop: 2 }} /> : <span style={{ width: 18, flexShrink: 0 }} aria-hidden="true" />}
        <span style={{ minWidth: 0 }}>
          <Link href={`/immobilier/baux/${l.id}`} style={{ ...lien, fontWeight: 700 }}>{nomsLocataires(l)}</Link>
          <Link href={`/immobilier/logements/${l.logement.id}`} style={{ display: "block", fontSize: 12, color: "var(--text-muted)", textDecoration: "none" }}>{nomLogement(l.logement)}{l.mode !== "VIREMENT" ? ` · ${libelle(MODES_PAIEMENT, l.mode).toLowerCase()}${l.chequesPostdates ? "s postdatés" : ""}` : ""}</Link>
        </span>
      </span>
      <span className="loyer">
        <span style={{ fontWeight: 700 }}>{argent(montantLoyer)}</span>
        {!l.charge && <span style={{ display: "block", fontSize: 11, color: "var(--avertissement)", fontWeight: 700 }}>pas inscrit</span>}
        {l.recu > 0.005 && <span style={{ display: "block", fontSize: 11.5, color: "var(--success)", fontWeight: 700 }} title="Paiements reçus ce mois-là">reçu {argent(l.recu)}</span>}
      </span>
      <span className="solde">{fait ? <span style={{ color: "var(--success)", fontWeight: 700 }}>✓ Payé</span> : <Solde solde={l.solde} compte={l.compte} />}</span>
      <span className="action">{aPayer && !partiel && <Encaisser bail={l} montant={l.solde} modeInitial={l.mode} onPartiel={() => setPartiel(true)} onFait={onFait} />}</span>
      {(partiel || fait) && (
        <div className="partiel">
          {partiel
            ? <PaiementPartiel bail={l} solde={l.solde} loyer={montantLoyer} modeInitial={l.mode} onAnnuler={() => setPartiel(false)} onFait={(r) => { setPartiel(false); onFait(r); }} />
            : <PaiementInscrit {...fait} courriel={courriel} onFermer={onFermer} />}
        </div>
      )}
    </div>
  );
}

// Paiement du solde en un clic, ou « Partiel » pour un autre montant
function Encaisser({ bail, montant, modeInitial = "VIREMENT", onPartiel, onFait }) {
  const { appeler, enCours, erreur } = useApi();
  const [mode, setMode] = useState(modeInitial);
  async function payer() {
    if (!window.confirm(`Inscrire un paiement de ${argent(montant)} reçu aujourd'hui de ${nomsLocataires(bail)} (${libelle(MODES_PAIEMENT, mode).toLowerCase()}) ?`)) return;
    const r = await appeler("/api/immobilier/paiements", "POST", { bailId: bail.id, date: aujourdhui(), montant: String(montant), mode });
    if (r && onFait) onFait({ id: r.id, montant, reste: 0 });
  }
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
      <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label={`Mode de paiement — ${nomsLocataires(bail)}`} style={{ ...champStyle, width: "auto", marginBottom: 0, padding: "6px 6px", fontSize: 12.5 }}>
        {MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label.split(" ")[0]}</option>)}
      </select>
      <button type="button" onClick={payer} disabled={enCours} aria-label={`Payé : ${argent(montant)} de ${nomsLocataires(bail)}`} className="bouton-3d" style={{ padding: "7px 11px", borderRadius: 9, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : "💵 Payé"}</button>
      <button type="button" onClick={onPartiel} disabled={enCours} aria-label={`Paiement partiel de ${nomsLocataires(bail)}`} title="Inscrire un autre montant : le reste demeure au compte" style={{ padding: "7px 10px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Partiel</button>
      {erreur && <span style={{ color: "var(--danger)", fontSize: 12, flexBasis: "100%", textAlign: "right" }}>{erreur}</span>}
    </span>
  );
}

// Ce que le compte devient après le paiement (fait : déjà inscrit)
function phraseReste(reste, fait = false) {
  if (reste > 0.005) return <>{fait ? "il reste" : "il restera"} <strong style={{ color: "var(--danger)" }}>{argent(reste)}</strong> au compte</>;
  if (reste < -0.005) return <>{fait ? "le compte a" : "le compte aura"} un crédit de <strong style={{ color: "var(--success)" }}>{argent(-reste)}</strong> (payé d'avance)</>;
  return <>{fait ? "le compte est" : "le compte sera"} <strong style={{ color: "var(--success)" }}>à jour</strong></>;
}

// Paiement partiel : montant, date, mode et référence, avec le solde du
// compte avant et après. Le reste demeure au compte du bail.
function PaiementPartiel({ bail, solde, loyer, modeInitial = "VIREMENT", onAnnuler, onFait }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [v, setV] = useState({ montant: "", date: aujourdhui(), mode: modeInitial, reference: "", note: "" });
  const maj = (nom) => (e) => setV((o) => ({ ...o, [nom]: e.target.value }));
  const montant = lireMontant(v.montant);
  const valide = Number.isFinite(montant) && montant > 0;
  const reste = valide ? arrondi2(solde - montant) : null;
  async function inscrire(e) {
    e.preventDefault();
    if (!valide) { setErreur("Indique le montant reçu."); return; }
    const r = await appeler("/api/immobilier/paiements", "POST", { bailId: bail.id, date: v.date, montant: montant.toFixed(2), mode: v.mode, reference: v.reference, note: v.note });
    if (r) onFait({ id: r.id, montant, reste });
  }
  const petit = { ...champStyle, marginBottom: 0 };
  const etiquette = { display: "block", fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 };
  return (
    <form onSubmit={inscrire} aria-label={`Paiement partiel — ${nomsLocataires(bail)}`} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, background: "var(--surface)" }}>
      <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>Paiement partiel — {nomsLocataires(bail)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
        <label><span style={etiquette}>Montant reçu</span><ChampArgent value={v.montant} onChange={maj("montant")} placeholder={argent(Math.min(solde, loyer || solde))} negatif={false} style={petit} autoFocus /></label>
        <label><span style={etiquette}>Date</span><input type="date" value={v.date} onChange={maj("date")} style={petit} /></label>
        <label><span style={etiquette}>Mode</span>
          <select value={v.mode} onChange={maj("mode")} style={petit}>{MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}</select>
        </label>
        <label><span style={etiquette}>Référence</span><input value={v.reference} onChange={maj("reference")} placeholder="n° de chèque, de virement…" style={petit} /></label>
      </div>
      <label style={{ display: "block", marginTop: 8 }}><span style={etiquette}>Note</span><input value={v.note} onChange={maj("note")} placeholder="Entente de paiement, reste promis le…" style={petit} /></label>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "10px 0 8px" }}>
        Solde du compte : <strong style={{ color: "var(--text)" }}>{argent(solde)}</strong>
        {valide && <> · après ce paiement, {phraseReste(reste)}.</>}
      </p>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
        <button type="button" onClick={onAnnuler} disabled={enCours} style={{ padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
        <button type="submit" disabled={enCours || !valide} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : valide ? `💵 Inscrire ${argent(montant)}` : "💵 Inscrire le paiement"}</button>
      </div>
    </form>
  );
}

// Paiement inscrit : montant, ce qui reste au compte, le reçu et son envoi
// par courriel aux locataires du bail
function PaiementInscrit({ id, montant, reste, courriel, onFermer }) {
  return (
    <div role="status" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 12.5, padding: "8px 10px", borderRadius: 10, background: "color-mix(in srgb, var(--success) 10%, transparent)" }}>
      <span style={{ flex: 1, minWidth: 0 }}>✓ Paiement de <strong>{argent(montant)}</strong> inscrit — {phraseReste(reste, true)}.</span>
      {id && <a href={`/api/immobilier/paiements/${id}/recu`} target="_blank" rel="noreferrer" style={{ ...lien, fontWeight: 700 }}>🧾 Reçu</a>}
      {id && courriel && <BoutonEnvoyer url={`/api/immobilier/paiements/${id}/recu`} style={{ fontSize: 12.5 }}>✉️ Envoyer le reçu</BoutonEnvoyer>}
      <button type="button" onClick={onFermer} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 14 }}>✕</button>
    </div>
  );
}

function Retards({ dus, comptes, courriel, relances }) {
  // Relances faites depuis l'ouverture de la page
  const [nouvelles, setNouvelles] = useState({});
  const relancesDe = (id) => [...(nouvelles[id] || []), ...(relances[id] || [])];
  const noter = (id, r) => setNouvelles((n) => ({ ...n, [id]: [r, ...(n[id] || [])] }));
  const lignes = dus.map((b) => ({ ...b, compte: comptes[b.id] })).filter((l) => l.compte).sort((a, b) => b.compte.joursRetard - a.compte.joursRetard || b.compte.enRetard - a.compte.enRetard);
  const total = lignes.reduce((s, l) => s + l.compte.enRetard, 0);
  const tal = lignes.filter((l) => l.compte.tal).length;
  const sansRelance = lignes.filter((l) => relancesDe(l.id).length === 0);
  return (
    <Section titre={`Comptes en retard — ${argent(total)}`} sousTitre={lignes.length ? `${lignes.length} compte${lignes.length > 1 ? "s" : ""}${sansRelance.length ? ` · ${sansRelance.length} sans relance` : " · tous relancés"}` : undefined}>
      <Aide>
        Un loyer est en retard dès le lendemain de son échéance ; un loyer inscrit d'avance n'est pas compté. Un retard de plus de trois semaines ({JOURS_RETARD_TAL} jours) permet de demander au Tribunal administratif du logement la résiliation du bail ; un retard fréquent cause un préjudice au propriétaire. « Rappel » envoie un courriel avec le relevé de compte (ou prépare la lettre en PDF) ; « Mise en demeure » prépare la lettre officielle, rangée dans les documents du bail, à envoyer par courriel et par la poste. Chaque relance est notée sur la ligne
        {courriel ? <> — ou laisse partir le rappel tout seul : <Link href="/immobilier/automatisations" style={lien}>Automatisations</Link>.</> : "."}
      </Aide>
      {tal > 0 && <p style={{ fontSize: 13, fontWeight: 700, color: "var(--danger)", margin: "0 0 10px" }}>{tal} compte{tal > 1 ? "s" : ""} en retard de plus de trois semaines.</p>}
      {courriel && sansRelance.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <RappelsGroupes lignes={sansRelance} onFait={(ids) => ids.forEach((id) => noter(id, { quoi: "Rappel", le: new Date().toISOString(), courriel: true }))} />
        </div>
      )}
      {lignes.length === 0 ? <Vide>Aucun retard. 🎉</Vide> : (
        <Tableau entetes={["Locataires et logement", "En retard"]} alignDroite={[1]}>
          {lignes.map((l) => <LigneRetard key={l.id} l={l} courriel={courriel} relances={relancesDe(l.id)} onRelance={(r) => noter(l.id, r)} />)}
        </Tableau>
      )}
    </Section>
  );
}

const jourCourt = (iso) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "America/Toronto" }).format(new Date(iso));

// Relances déjà faites pour ce retard : « ✉️ Rappel le 3 déc. · ⚖️ Mise en demeure le 9 déc. »
function Relances({ relances }) {
  if (relances.length === 0) return <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Aucune relance pour ce retard</div>;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
      {relances.slice(0, 3).map((r, i) => (
        <span key={i} style={{ fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: r.quoi === "Mise en demeure" ? "var(--danger-fond)" : "var(--immo-fond)", color: r.quoi === "Mise en demeure" ? "var(--danger)" : "var(--immo)" }}>
          {r.quoi === "Mise en demeure" ? "⚖️" : r.courriel ? "✉️" : "📄"} {r.quoi} le {jourCourt(r.le)}{r.courriel ? "" : " (PDF)"}
        </span>
      ))}
    </div>
  );
}

// Un compte en retard : à qui téléphoner, combien, depuis quand, les
// relances faites ; l'encaissement (tout le solde, ou un paiement partiel),
// le rappel et la mise en demeure
function LigneRetard({ l, courriel, relances, onRelance }) {
  const [ouvert, setOuvert] = useState(null); // null | "PARTIEL" | "RELANCE"
  const [fait, setFait] = useState(null);
  const solde = l.compte.solde;
  return (
    <>
      <tr>
        <td style={cellule}>
          <Link href={`/immobilier/baux/${l.id}`} style={{ ...lien, fontWeight: 700 }}>{nomsLocataires(l)}</Link>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{nomLogement(l.logement)} · {l.logement.immeuble.nom}{l.statut !== "ACTIF" && " · bail terminé"}</div>
          {l.locataires.map((x) => x.telephone).filter(Boolean).map((t) => <div key={t} style={{ fontSize: 12.5, whiteSpace: "nowrap" }}><a href={`tel:${t}`} style={lien}>{t}</a></div>)}
          <Relances relances={relances} />
        </td>
        <td style={celluleDroite}>
          <div style={{ color: "var(--danger)", fontWeight: 700 }}>{argent(l.compte.enRetard)}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>depuis le {dateLisible(l.compte.depuis)}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: l.compte.tal ? "var(--danger)" : "var(--avertissement)" }}>{l.compte.joursRetard} j{l.compte.tal ? " · plus de 3 sem." : ""}</div>
          {solde - l.compte.enRetard > 0.005 && <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>solde du compte {argent(solde)}</div>}
          {!ouvert && (
            <div style={{ marginTop: 6, display: "grid", gap: 6, justifyItems: "end" }}>
              {solde > 0.005 && <Encaisser bail={l} montant={solde} modeInitial={l.chequesPostdates ? "CHEQUE" : l.modePaiement || "VIREMENT"} onPartiel={() => { setFait(null); setOuvert("PARTIEL"); }} onFait={setFait} />}
              <button type="button" onClick={() => { setFait(null); setOuvert("RELANCE"); }} style={boutonContour}>✉️ Rappel · ⚖️ Mise en demeure</button>
            </div>
          )}
        </td>
      </tr>
      {(ouvert || fait) && (
        <tr>
          <td colSpan={2} style={{ ...cellule, paddingTop: 0 }}>
            {ouvert === "PARTIEL" && <PaiementPartiel bail={l} solde={solde} loyer={l.loyer} onAnnuler={() => setOuvert(null)} onFait={(r) => { setOuvert(null); setFait(r); }} />}
            {ouvert === "RELANCE" && <Relancer bail={l} courriel={courriel} dejaRappel={relances.some((r) => r.quoi === "Rappel")} onAnnuler={() => setOuvert(null)} onFait={onRelance} />}
            {!ouvert && fait && <PaiementInscrit {...fait} courriel={courriel} onFermer={() => setFait(null)} />}
          </td>
        </tr>
      )}
    </>
  );
}

const boutonContour = { padding: "7px 11px", borderRadius: 9, fontSize: 12.5, fontWeight: 700, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" };

// Relancer un retard : rappel par courriel (relevé de compte joint) ou en
// PDF, mise en demeure en PDF (délai de paiement) — envoyée aussi par
// courriel au besoin. Le PDF s'ouvre dans un nouvel onglet.
function Relancer({ bail, courriel, dejaRappel, onAnnuler, onFait }) {
  const { appeler, enCours, erreur } = useApi();
  const [delai, setDelai] = useState("10");
  const [resultat, setResultat] = useState("");
  const aCourriel = bail.locataires.some((x) => x.courriel);

  async function document(type, envoyer) {
    const onglet = envoyer ? null : window.open("", "_blank");
    const r = await appeler(`/api/immobilier/baux/${bail.id}/documents`, "POST", { type, delaiJours: delai, envoyer });
    if (!r) { onglet?.close(); return; }
    if (onglet) onglet.location.href = `/api/immobilier/documents/${r.id}`;
    const quoi = type === "MISE_EN_DEMEURE" ? "Mise en demeure" : "Rappel";
    const envoye = envoyer && r.envoi?.envoyes > 0;
    setResultat(envoyer ? (envoye ? `${quoi} envoyé${quoi === "Rappel" ? "" : "e"} par courriel.` : r.envoi?.erreur || "Envoi impossible.") : `${quoi} prêt${quoi === "Rappel" ? "" : "e"} — rangé${quoi === "Rappel" ? "" : "e"} dans les documents du bail.`);
    onFait({ quoi, le: new Date().toISOString(), courriel: envoye });
  }
  async function rappelCourriel() {
    const r = await appeler(`/api/immobilier/baux/${bail.id}/rappel`, "POST", {});
    if (!r) return;
    setResultat(`Rappel envoyé par courriel à ${r.envoyes} locataire${r.envoyes > 1 ? "s" : ""}${r.sansCourriel?.length ? ` (sans courriel : ${r.sansCourriel.join(", ")})` : ""}.`);
    onFait({ quoi: "Rappel", le: new Date().toISOString(), courriel: true });
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, background: "var(--surface)", display: "grid", gap: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 800 }}>Relancer — {nomsLocataires(bail)}</div>
      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}><strong style={{ color: "var(--text)" }}>Rappel</strong> — un mot courtois avec le montant dû{dejaRappel ? " (un rappel est déjà parti pour ce retard)" : ""}.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {courriel && aCourriel && <button type="button" onClick={rappelCourriel} disabled={enCours} className="bouton-3d" style={{ padding: "8px 13px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>✉️ Rappel par courriel</button>}
          <button type="button" onClick={() => document("RAPPEL_RETARD", false)} disabled={enCours} style={boutonContour}>📄 Lettre de rappel (PDF)</button>
        </div>
      </div>
      <div style={{ display: "grid", gap: 6, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
        <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}><strong style={{ color: "var(--text)" }}>Mise en demeure</strong> — la lettre officielle avant le Tribunal administratif du logement : à envoyer aussi par courrier recommandé, ou à remettre en main propre.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ fontSize: 12.5, display: "inline-flex", alignItems: "center", gap: 6 }}>
            Délai pour payer
            <select value={delai} onChange={(e) => setDelai(e.target.value)} style={{ ...champStyle, width: "auto", marginBottom: 0, padding: "6px 8px", fontSize: 12.5 }}>
              {["5", "7", "10", "15", "30"].map((j) => <option key={j} value={j}>{j} jours</option>)}
            </select>
          </label>
          <button type="button" onClick={() => document("MISE_EN_DEMEURE", false)} disabled={enCours} style={boutonContour}>⚖️ Préparer (PDF)</button>
          {courriel && aCourriel && <button type="button" onClick={() => document("MISE_EN_DEMEURE", true)} disabled={enCours} style={boutonContour}>⚖️ Préparer et envoyer par courriel</button>}
        </div>
      </div>
      <Erreur texte={erreur} />
      {resultat && <div role="status" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--success)" }}>{resultat}</div>}
      <div style={{ textAlign: "right" }}><button type="button" onClick={onAnnuler} style={{ ...boutonContour, border: "none", background: "none", color: "var(--text-muted)" }}>Fermer</button></div>
    </div>
  );
}

// Paiements reçus des 12 derniers mois, groupés par mois : le plus récent
// ouvert, les autres repliés avec leur total
function Paiements({ paiements, courriel }) {
  const mois = groupesParMois(paiements);
  const courant = aujourdhui().slice(0, 7);
  const duMois = mois.find((m) => m.cle === courant)?.total || 0;
  const [ouverts, setOuverts] = useState(() => new Set(mois.slice(0, 1).map((m) => m.cle)));
  const basculer = (cle) => setOuverts((o) => { const n = new Set(o); if (n.has(cle)) n.delete(cle); else n.add(cle); return n; });
  return (
    <Section titre="Paiements reçus — 12 derniers mois" droite={<span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Ce mois-ci : <strong style={{ color: "var(--text)" }}>{argent(duMois)}</strong></span>}>
      {mois.length === 0 ? <Vide>Aucun paiement reçu ces 12 derniers mois.</Vide> : mois.map((m) => {
        const ouvert = ouverts.has(m.cle);
        return (
          <div key={m.cle} style={{ borderTop: "1px solid var(--border)" }}>
            <button
              type="button" onClick={() => basculer(m.cle)} aria-expanded={ouvert} aria-controls={`paiements-${m.cle}`}
              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "12px 2px", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", color: "var(--text)", textAlign: "left" }}
            >
              <span style={{ display: "inline-block", width: 12, color: "var(--text-muted)", transition: "transform 0.15s", transform: ouvert ? "rotate(90deg)" : "none" }} aria-hidden="true">›</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 800, textTransform: "capitalize" }}>{periodeLisible(m.cle)}</span>
              <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{argent(m.total)}</span>
                <span style={{ display: "block", fontSize: 11.5, color: "var(--text-muted)" }}>{m.paiements.length} paiement{m.paiements.length > 1 ? "s" : ""}</span>
              </span>
            </button>
            {ouvert && (
              <div id={`paiements-${m.cle}`} style={{ paddingLeft: 22, paddingBottom: 6 }}>
                {m.paiements.map((p) => (
                  <div key={p.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "9px 2px", borderTop: "1px solid var(--border)", fontSize: 13.5 }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <Link href={`/immobilier/baux/${p.bail.id}`} style={{ ...lien, fontWeight: 700 }}>{nomsLocataires(p.bail)}</Link>
                      <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{nomLogement(p.bail.logement)} · {p.bail.logement.immeuble.nom}</span>
                      <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[dateLisible(p.date), libelle(MODES_PAIEMENT, p.mode), p.reference, p.note].filter((x) => x && x !== "—").join(" · ")}</span>
                    </span>
                    <span style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                      <span style={{ display: "block", fontWeight: 700 }}>{argent(p.montant)}</span>
                      <a href={`/api/immobilier/paiements/${p.id}/recu`} target="_blank" rel="noreferrer" title="Reçu de loyer (PDF)" style={{ ...lien, fontSize: 12, fontWeight: 700 }}>🧾 Reçu</a>
                      {courriel && <span style={{ display: "block" }}><BoutonEnvoyer url={`/api/immobilier/paiements/${p.id}/recu`} confirmation={`Envoyer le reçu de ${argent(p.montant)} par courriel aux locataires ?`}>✉️ Envoyer</BoutonEnvoyer></span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </Section>
  );
}

// [{ cle: "2026-11", total, paiements }] du mois le plus récent au plus ancien
// (dates enregistrées à midi UTC : le jour UTC est le bon)
function groupesParMois(paiements) {
  const groupes = new Map();
  for (const p of paiements) {
    const cle = String(p.date).slice(0, 7);
    if (!groupes.has(cle)) groupes.set(cle, { cle, total: 0, paiements: [] });
    const g = groupes.get(cle);
    g.total = Math.round((g.total + p.montant) * 100) / 100;
    g.paiements.push(p);
  }
  return [...groupes.values()].sort((a, b) => b.cle.localeCompare(a.cle));
}

// Rappel par courriel (relevé de compte joint) à tous les comptes en retard
// qui n'ont eu aucune relance depuis le début de leur retard
function RappelsGroupes({ lignes, onFait }) {
  const { appeler, enCours, erreur } = useApi();
  const [resultat, setResultat] = useState("");
  const n = lignes.length;
  async function envoyer() {
    if (!window.confirm(`Envoyer un rappel par courriel, avec le relevé de compte, aux locataires des ${n} compte${n > 1 ? "s" : ""} en retard qui n'ont eu aucune relance ? Les locataires sans courriel sont sautés.`)) return;
    setResultat("");
    const r = await appeler("/api/immobilier/releves-comptes", "POST", { rappel: true });
    if (!r) return;
    setResultat(`Rappel envoyé pour ${r.baux} compte${r.baux > 1 ? "s" : ""} (${r.envoyes} courriel${r.envoyes > 1 ? "s" : ""})${r.sansCourriel ? ` ; ${r.sansCourriel} sans courriel` : ""}.`);
    onFait(lignes.filter((l) => l.locataires.some((x) => x.courriel)).map((l) => l.id));
  }
  return (
    <span style={{ display: "inline-flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={{ padding: "9px 14px", borderRadius: 10, fontSize: 13.5, fontWeight: 700 }}>{enCours ? "Envoi…" : `✉️ Rappel aux ${n} compte${n > 1 ? "s" : ""} sans relance`}</button>
      {resultat && <span role="status" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--success)" }}>{resultat}</span>}
      <Erreur texte={erreur} />
    </span>
  );
}
