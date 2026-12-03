"use client";

import { useMemo, useState } from "react";
import BandeauSection from "../../components/BandeauSection";
import { argent, etatFacture, soldeFacture, joursRetard, jourISO, libellePeriode } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Recherche, CarteListe, Vide, PastilleEtat, couleurEtat, dateCourte, bouton, boutonContour, Link } from "../ui";

const VUES = [
  { code: "ouvertes", label: "À recevoir", filtre: (f) => f.statut === "IMPAYEE" },
  { code: "retard", label: "En retard", filtre: (f, j) => etatFacture(f, j) === "EN_RETARD" },
  { code: "pasEnvoyees", label: "Pas envoyées", filtre: (f) => f.statut === "IMPAYEE" && !f.envoyeeLe },
  { code: "payees", label: "Payées", filtre: (f) => f.statut === "PAYEE" },
  { code: "annulees", label: "Annulées", filtre: (f) => f.statut === "ANNULEE" },
  { code: "toutes", label: "Toutes", filtre: () => true },
];

export default function FacturesClient({ factures, aujourdhui, vue: vueInitiale }) {
  const [vue, setVue] = useState(VUES.some((v) => v.code === vueInitiale) ? vueInitiale : "ouvertes");
  const [recherche, setRecherche] = useState("");
  const def = VUES.find((v) => v.code === vue);
  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const l = factures.filter((f) => def.filtre(f, aujourdhui)).filter((f) => !q || `${f.numero} ${f.client.nom} ${f.abonnement?.titre || ""}`.toLowerCase().includes(q));
    return vue === "ouvertes" || vue === "retard" ? [...l].sort((a, b) => String(a.dateEcheance).localeCompare(String(b.dateEcheance))) : l;
  }, [factures, def, recherche, vue, aujourdhui]);
  const total = liste.reduce((s, f) => s + (["ouvertes", "retard", "pasEnvoyees"].includes(vue) ? soldeFacture(f) : f.statut === "ANNULEE" ? 0 : f.total), 0);

  function choisir(code) {
    setVue(code);
    window.history.replaceState(null, "", `/abonnements/factures?vue=${code}`);
  }

  return (
    <div className="conteneur-page">
      <BandeauSection icone="🧾" titre="Factures" sousTitre="Factures des abonnements et factures ponctuelles, paiements et envois." />
      <NavAbo actif="/abonnements/factures" />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <Link href="/abonnements/factures/nouvelle" className="bouton-3d" style={{ ...bouton, textDecoration: "none" }}>+ Facture ponctuelle</Link>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {VUES.map((v) => {
          const n = factures.filter((f) => v.filtre(f, aujourdhui)).length;
          return (
            <button key={v.code} type="button" onClick={() => choisir(v.code)} className="onglet" aria-pressed={vue === v.code}
              style={{ ...bouton, padding: "6px 12px", fontSize: 12.5, border: "1px solid var(--border)", background: vue === v.code ? "var(--fond-marque)" : "var(--surface)", color: vue === v.code ? "#fff" : "var(--text-muted)" }}>
              {v.label} ({n})
            </button>
          );
        })}
      </div>
      <Recherche valeur={recherche} onChange={setRecherche} placeholder="Chercher un numéro, un client…" />
      <Section titre={def.label} sousTitre={`${liste.length} facture${liste.length > 1 ? "s" : ""} · ${argent(total)}${["ouvertes", "retard", "pasEnvoyees"].includes(vue) ? " à recevoir" : ""}`}>
        {liste.length === 0 ? <Vide>Aucune facture dans cette vue.</Vide> : (
          <div style={{ display: "grid", gap: 8 }}>
            {liste.map((f) => {
              const retard = joursRetard(f, aujourdhui);
              return (
                <CarteListe
                  key={f.id} href={`/abonnements/factures/${f.id}`} couleur={couleurEtat(f)}
                  titre={`${f.numero} — ${f.client.nom}`}
                  sousTitre={[
                    f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "Facture ponctuelle",
                    `émise le ${dateCourte(jourISO(f.dateEmission))}`,
                    f.statut === "IMPAYEE" && (retard ? `${retard} jours de retard` : `échéance ${dateCourte(jourISO(f.dateEcheance))}`),
                    f.statut === "IMPAYEE" && !f.envoyeeLe && "pas envoyée",
                  ].filter(Boolean).join(" · ")}
                  droite={<><div style={{ fontWeight: 800 }}>{argent(f.statut === "IMPAYEE" ? soldeFacture(f) : f.total)}</div><PastilleEtat facture={f} /></>}
                />
              );
            })}
          </div>
        )}
      </Section>
      <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
        <Link href="/abonnements" style={{ ...boutonContour, padding: 0, border: "none", background: "none" }}>← Tableau de bord</Link>
      </p>
    </div>
  );
}
