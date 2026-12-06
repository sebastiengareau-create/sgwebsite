"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LigneInfo } from "../../../components/ui";
import ChampArgent, { lireMontant } from "@/app/components/ChampArgent";
import { PRIORITES, STATUTS_TRAVAIL, STATUTS_DEMANDE, CATEGORIES_TRAVAUX, POSTES_COPRO, MODES_PAIEMENT, argent, libelle, dateLisible, frequenceLisible, posteTravail } from "@/lib/coproprieteCalculs";
import { champsTravail, champsCloture } from "../../entretien/champs";
import {
  Retour, Section, Formulaire, BoutonTexte, BoutonSupprimer, PastilleCode, Vide, valeursDe, useApi, Erreur, EnvoiFichiers, ListeFichiers, champStyle, aujourdhui, Endroit,
} from "../../ui";

export default function TravailClient({ travail: t, unites, batiments, fournisseurs, facture, compta = false, courriel = false }) {
  const router = useRouter();
  const [edition, setEdition] = useState(false);
  const champs = champsTravail({ unites, batiments, fournisseurs });
  const demandeur = t.demande?.coproprietaire;
  return (
    <div className="conteneur-page">
      <Retour href="/copropriete/entretien?onglet=TRAVAUX">Bons de travail</Retour>
      <div style={{ margin: "10px 0 14px" }}>
        <h1 style={{ fontSize: 21, margin: "0 0 6px" }}>🧾 {t.numero} — {t.titre}</h1>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><PastilleCode liste={STATUTS_TRAVAIL} code={t.statut} /><PastilleCode liste={PRIORITES} code={t.priorite} /></div>
      </div>

      <Progression t={t} demandeur={demandeur} />

      <Section titre="Bon de travail" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
        {edition ? (
          <>
            <Formulaire cadre={false} champs={champs} initial={valeursDe(t, champs)} url={`/api/copropriete/travaux/${t.id}`} methode="PATCH" onFini={() => setEdition(false)} />
            <div style={{ marginTop: 10 }}><BoutonSupprimer url={`/api/copropriete/travaux/${t.id}`} confirmation={`Supprimer le bon ${t.numero}, son suivi et ses photos ?`} onFini={() => router.push("/copropriete/entretien?onglet=TRAVAUX")}>Supprimer le bon</BoutonSupprimer></div>
          </>
        ) : (
          <>
            <LigneInfo label="Fournisseur" valeur={t.fournisseur && <Link href={`/gerant/fournisseurs/${t.fournisseur.id}`} style={{ color: "var(--accent)" }}>{t.fournisseur.nom}</Link>} />
            {t.fournisseur?.telephone && <LigneInfo label="Téléphone" valeur={<a href={`tel:${t.fournisseur.telephone}`} style={{ color: "var(--accent)" }}>{t.fournisseur.telephone}</a>} />}
            <LigneInfo label="Endroit" valeur={<Endroit x={t} />} />
            <LigneInfo label="Catégorie" valeur={t.categorie && libelle(CATEGORIES_TRAVAUX, t.categorie)} />
            <LigneInfo label="Date prévue" valeur={t.datePrevue && dateLisible(t.datePrevue)} />
            <LigneInfo label="Coût estimé" valeur={t.coutEstime != null && argent(t.coutEstime)} />
            {t.demande && <LigneInfo label="Demande d'origine" valeur={<Link href={`/copropriete/demandes/${t.demande.id}`} style={{ color: "var(--accent)" }}>{t.demande.numero} — {t.demande.titre} ({libelle(STATUTS_DEMANDE, t.demande.statut).toLowerCase()})</Link>} />}
            {t.entretien && <LigneInfo label="Entretien préventif" valeur={`${t.entretien.titre} · ${frequenceLisible(t.entretien.frequenceMois).toLowerCase()}`} />}
            <LigneInfo label="Créé le" valeur={`${dateLisible(t.creeLe)}${t.creePar ? ` par ${t.creePar}` : ""}`} />
            {t.description && <p style={{ fontSize: 13.5, whiteSpace: "pre-wrap", margin: "10px 0 0" }}>{t.description}</p>}
          </>
        )}
      </Section>

      <BonCommande t={t} courriel={courriel} />

      <FactureFournisseur t={t} fournisseurs={fournisseurs} facture={facture} compta={compta} />

      <Cloture t={t} />

      <Section titre="Photos, soumissions et factures">
        <ListeFichiers fichiers={t.fichiers} />
        <EnvoiFichiers url="/api/copropriete/fichiers" champsFixes={{ travailId: t.id }} />
      </Section>

      <Suivi t={t} demandeur={demandeur} />
    </div>
  );
}

// Faire avancer le bon : chaque étape est notée au suivi, fait avancer la
// demande d'origine et en avise le copropriétaire
function Progression({ t, demandeur }) {
  const [note, setNote] = useState("");
  const [publique, setPublique] = useState(true);
  const { appeler, enCours, erreur } = useApi();
  async function changer(statut) {
    const extra = statut === "TERMINE" && !t.dateFin ? { dateFin: aujourdhui() } : {};
    if (await appeler(`/api/copropriete/travaux/${t.id}`, "PATCH", { statut, noteStatut: note, notePublique: publique, ...extra })) setNote("");
  }
  return (
    <Section titre="Progression">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {STATUTS_TRAVAIL.filter((s) => s.code !== t.statut).map((s) => (
          <button key={s.code} type="button" disabled={enCours} onClick={() => changer(s.code)}
            style={{ fontSize: 12.5, fontWeight: 700, padding: "6px 10px", borderRadius: 9, cursor: "pointer", border: `1px solid ${s.couleur}`, background: "transparent", color: s.couleur }}>
            → {s.label}
          </button>
        ))}
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Note jointe au changement (facultatif)" style={{ ...champStyle, resize: "vertical" }} />
      {demandeur && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, cursor: "pointer" }}>
          <input type="checkbox" checked={publique} onChange={(e) => setPublique(e.target.checked)} />
          Aviser {demandeur.nom}{demandeur.courriel && demandeur.avisCourriel ? " (portail et courriel)" : " (portail)"}
        </label>
      )}
      <Erreur texte={erreur} />
    </Section>
  );
}

// Bon de commande (contrat) remis au fournisseur : montant autorisé (coût
// estimé), conditions propres à ce bon, PDF et envoi par courriel
function BonCommande({ t, courriel }) {
  const [edition, setEdition] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const f = t.fournisseur;
  const champs = [
    { nom: "coutEstime", label: "Montant autorisé, avant taxes ($)", type: "argent" },
    { nom: "datePrevue", label: "Date prévue", type: "date" },
    { nom: "conditions", label: "Conditions propres à ce bon (s'ajoutent aux conditions générales)", type: "long", lignes: 3, pleineLargeur: true },
  ];
  return (
    <Section titre="Bon de commande au fournisseur" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
      {edition ? (
        <Formulaire cadre={false} champs={champs} initial={valeursDe(t, champs)} url={`/api/copropriete/travaux/${t.id}`} methode="PATCH" onFini={() => setEdition(false)} />
      ) : (
        <>
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>
            Le contrat remis au fournisseur : les travaux, l'endroit, la date, le montant autorisé et les conditions, avec une place pour la signature de chacun. Il lui demande de rappeler le numéro {t.numero} sur sa facture.
          </p>
          <LigneInfo label="Fournisseur" valeur={f ? `${f.nom}${f.courriel ? ` · ${f.courriel}` : ""}` : <span style={{ color: "var(--danger)" }}>À choisir (Bon de travail → Modifier)</span>} />
          <LigneInfo label="Montant autorisé" valeur={t.coutEstime != null ? `${argent(t.coutEstime)}, taxes en sus` : "Selon la soumission (à préciser)"} />
          {t.conditions && <LigneInfo label="Conditions propres" valeur={<span style={{ whiteSpace: "pre-wrap" }}>{t.conditions}</span>} />}
          <LigneInfo label="Envoyé" valeur={t.bonEnvoyeLe ? `le ${dateLisible(t.bonEnvoyeLe)} à ${t.bonEnvoyeA}` : "Pas encore"} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <a href={`/api/copropriete/travaux/${t.id}/bon-commande`} target="_blank" rel="noreferrer" className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, textDecoration: "none" }}>📄 Bon de commande (PDF)</a>
            {courriel && f && !envoi && (
              <button type="button" onClick={() => setEnvoi(true)} style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
                ✉️ {t.bonEnvoyeLe ? "Renvoyer" : "Envoyer"} à {f.nom}
              </button>
            )}
          </div>
          {envoi && <EnvoiBon t={t} onFini={() => setEnvoi(false)} />}
        </>
      )}
    </Section>
  );
}

function EnvoiBon({ t, onFini }) {
  const { appeler, enCours, erreur } = useApi();
  const [a, setA] = useState(t.fournisseur?.courriel || t.bonEnvoyeA || "");
  const [message, setMessage] = useState("");
  async function envoyer(e) {
    e.preventDefault();
    if (await appeler(`/api/copropriete/travaux/${t.id}/bon-commande`, "POST", { a, message })) onFini();
  }
  return (
    <form onSubmit={envoyer} style={{ marginTop: 10, border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 }}>Courriel du fournisseur</label>
      <input type="email" value={a} onChange={(e) => setA(e.target.value)} required style={champStyle} />
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 }}>Message (facultatif)</label>
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} placeholder="Accès par la porte arrière, clé au concierge…" style={{ ...champStyle, resize: "vertical" }} />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" onClick={onFini} disabled={enCours} style={{ padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700, background: "none", border: "1px solid var(--border)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>Annuler</button>
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "Envoi…" : "✉️ Envoyer le bon de commande"}</button>
      </div>
    </form>
  );
}

const TAXES_QC = 0.14975;

// Facture du fournisseur : n°, date, montant taxes incluses et poste ; avec
// la Copropriété reliée à la comptabilité, elle va aux comptes à payer (au
// besoin payée tout de suite)
function FactureFournisseur({ t, fournisseurs, facture, compta }) {
  const inscrite = Boolean(t.numeroFacture && t.coutReel > 0);
  const [ouvert, setOuvert] = useState(false);
  const poste = posteTravail(t);
  return (
    <Section titre="Facture du fournisseur" droite={t.statut !== "ANNULE" && <BoutonTexte onClick={() => setOuvert((v) => !v)}>{ouvert ? "Annuler" : inscrite ? "Corriger" : "Inscrire la facture"}</BoutonTexte>}>
      {ouvert ? <FormulaireFacture t={t} fournisseurs={fournisseurs} compta={compta} poste={poste} onFini={() => setOuvert(false)} /> : (
        <>
          {!inscrite && t.coutReel == null && (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "0 0 8px" }}>
              Quand la facture arrive, inscris son numéro, sa date et son montant{compta ? " : elle va aux comptes à payer du syndicat, au poste choisi, et se paie là (ou tout de suite si elle l'est déjà)" : ""}.
            </p>
          )}
          <LigneInfo label="Fournisseur" valeur={t.fournisseur && <Link href={`/gerant/fournisseurs/${t.fournisseur.id}`} style={{ color: "var(--accent)" }}>{t.fournisseur.nom}</Link>} />
          <LigneInfo label="N° de facture" valeur={t.numeroFacture} />
          <LigneInfo label="Date de la facture" valeur={t.dateFacture && dateLisible(t.dateFacture)} />
          <LigneInfo label="Montant (taxes incluses)" valeur={t.coutReel != null && <strong>{argent(t.coutReel)}</strong>} />
          {t.coutReel != null && t.coutEstime != null && (() => {
            // Montant autorisé avant taxes, comparé taxes comprises (TPS 5 % + TVQ 9,975 %)
            const ecart = Math.round((t.coutReel - t.coutEstime * (1 + TAXES_QC)) * 100) / 100;
            return <LigneInfo label="Écart avec le montant autorisé" valeur={<span style={{ color: ecart > 0.005 ? "var(--danger)" : undefined }} title={`Autorisé : ${argent(t.coutEstime)} + taxes = ${argent(t.coutEstime * (1 + TAXES_QC))}`}>{ecart > 0.005 ? "+" : ""}{argent(ecart)} <span style={{ fontSize: 11.5, fontWeight: 400, color: "var(--text-muted)" }}>(taxes comprises)</span></span>} />;
          })()}
          {(inscrite || compta) && <LigneInfo label="Poste" valeur={libelle(POSTES_COPRO, poste)} />}
          {facture && (
            <LigneInfo
              label="Comptes à payer"
              valeur={facture === "AUCUNE" ? "Pas encore inscrite" : <Link href="/gerant/comptabilite/comptes-a-payer" style={{ color: "var(--accent)" }}>{facture === "PAYEE" ? "✅ Facture payée" : "Facture à payer"}</Link>}
            />
          )}
        </>
      )}
    </Section>
  );
}

function FormulaireFacture({ t, fournisseurs, compta, poste, onFini }) {
  const { appeler, enCours, erreur, setErreur } = useApi();
  const [v, setV] = useState({
    fournisseurId: t.fournisseurId || "",
    numeroFacture: t.numeroFacture || "",
    dateFacture: (t.dateFacture || "").slice(0, 10) || aujourdhui(),
    montant: t.coutReel != null ? String(t.coutReel).replace(".", ",") : "",
    poste,
    payee: false,
    modePaiement: "CHEQUE",
  });
  const maj = (nom) => (e) => setV((o) => ({ ...o, [nom]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const montant = lireMontant(v.montant);
  async function inscrire(e) {
    e.preventDefault();
    if (!(Number.isFinite(montant) && montant > 0)) { setErreur("Indique le montant de la facture, taxes incluses."); return; }
    const r = await appeler(`/api/copropriete/travaux/${t.id}/facture`, "POST", { ...v, montant: montant.toFixed(2) });
    if (!r) return;
    if (!r.avertissement) onFini(); // un écart aux livres reste affiché
  }
  const etiquette = { display: "block", fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 };
  const petit = { ...champStyle, marginBottom: 0 };
  return (
    <form onSubmit={inscrire}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <label><span style={etiquette}>Fournisseur</span>
          <select value={v.fournisseurId} onChange={maj("fournisseurId")} required style={petit}>
            <option value="">—</option>
            {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
          </select>
        </label>
        <label><span style={etiquette}>N° de facture</span><input value={v.numeroFacture} onChange={maj("numeroFacture")} required style={petit} autoFocus /></label>
        <label><span style={etiquette}>Date de la facture</span><input type="date" value={v.dateFacture} onChange={maj("dateFacture")} required style={petit} /></label>
        <label><span style={etiquette}>Montant, taxes incluses</span><ChampArgent value={v.montant} onChange={maj("montant")} placeholder={t.coutEstime != null ? argent(t.coutEstime) : "0,00 $"} negatif={false} style={petit} /></label>
        <label style={{ gridColumn: "1 / -1" }}><span style={etiquette}>Poste{compta ? " (compte de dépenses du syndicat)" : ""}</span>
          <select value={v.poste} onChange={maj("poste")} style={petit}>
            {POSTES_COPRO.map((p) => <option key={p.code} value={p.code}>{p.numero} — {p.label}</option>)}
          </select>
        </label>
      </div>
      {compta && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={v.payee} onChange={maj("payee")} /> Déjà payée
          </label>
          {v.payee && (
            <select value={v.modePaiement} onChange={maj("modePaiement")} aria-label="Mode de paiement" style={{ ...champStyle, width: "auto", marginBottom: 0 }}>
              {MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
            </select>
          )}
        </div>
      )}
      <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0" }}>
        {compta
          ? "La facture va aux comptes à payer du syndicat, chez ce fournisseur, au poste choisi. Les taxes restent dans le montant : un syndicat de copropriété ne les récupère pas."
          : "La Copropriété n'est pas reliée à la comptabilité : la facture est notée au bon de travail (historique et carnet d'entretien)."}
      </p>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
        <button type="submit" disabled={enCours} className="bouton-3d" style={{ padding: "8px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>{enCours ? "…" : compta ? "Inscrire aux comptes à payer" : "Inscrire la facture"}</button>
      </div>
    </form>
  );
}

// Fin des travaux, garantie et fonds de prévoyance
function Cloture({ t }) {
  const [edition, setEdition] = useState(false);
  const termine = t.statut === "TERMINE";
  return (
    <Section titre="Fin des travaux et garantie" droite={<BoutonTexte onClick={() => setEdition((v) => !v)}>{edition ? "Annuler" : "Modifier"}</BoutonTexte>}>
      {edition ? (
        <Formulaire cadre={false} champs={champsCloture} initial={valeursDe(t, champsCloture)} url={`/api/copropriete/travaux/${t.id}`} methode="PATCH" onFini={() => setEdition(false)} />
      ) : (
        <>
          <LigneInfo label="Terminé le" valeur={t.dateFin && dateLisible(t.dateFin)} />
          <LigneInfo label="Garantie jusqu'au" valeur={t.garantieFin && dateLisible(t.garantieFin)} />
          <LigneInfo label="Payé par" valeur={t.fondsPrevoyance ? "Le fonds de prévoyance" : "Les charges courantes"} />
          {termine && t.coutReel == null && <p style={{ fontSize: 12.5, color: "var(--accent)", margin: "8px 0 0" }}>Inscris la facture du fournisseur pour tenir l'historique des réparations (et le carnet d'entretien) à jour.</p>}
        </>
      )}
    </Section>
  );
}

function Suivi({ t, demandeur }) {
  const [texte, setTexte] = useState("");
  const [publique, setPublique] = useState(false);
  const { appeler, enCours, erreur } = useApi();
  async function ajouter() {
    if (await appeler(`/api/copropriete/travaux/${t.id}/suivis`, "POST", { texte, public: publique })) setTexte("");
  }
  return (
    <Section titre="Suivi des travaux">
      <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={2} placeholder="Ajouter une note : appel au fournisseur, visite, pièce commandée…" style={{ ...champStyle, resize: "vertical" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        {demandeur ? (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, cursor: "pointer" }}>
            <input type="checkbox" checked={publique} onChange={(e) => setPublique(e.target.checked)} /> Visible par {demandeur.nom} (et envoyée)
          </label>
        ) : <span />}
        <button type="button" onClick={ajouter} disabled={enCours || !texte.trim()} className="bouton-3d" style={{ padding: "7px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700 }}>Ajouter</button>
      </div>
      <Erreur texte={erreur} />
      {t.suivis.length === 0 ? <Vide>Aucune note.</Vide> : t.suivis.map((s) => (
        <div key={s.id} style={{ borderLeft: `3px solid ${s.statut ? "var(--accent)" : "var(--border)"}`, padding: "4px 0 4px 10px", marginBottom: 8 }}>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span>{new Date(s.date).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" })}{s.auteur && ` · ${s.auteur}`}{demandeur && (s.public ? " · 👁️ visible par le demandeur" : " · interne")}</span>
            <BoutonSupprimer url={`/api/copropriete/travaux/${t.id}/suivis?suivi=${s.id}`} confirmation="Supprimer cette note ?">✕</BoutonSupprimer>
          </div>
          <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap" }}>{s.texte}</div>
        </div>
      ))}
    </Section>
  );
}
