"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import { Pastille } from "../../components/StyleSection";
import {
  CATEGORIES_DEPENSE_ABO, trouver, argent, arrondi, rentabilite, etatRentabilite, periodesRentabilite, pourcent, jourValide,
} from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Statistique, Vide, champStyle, lien, Link, dateCourte } from "../ui";

// Barre horizontale (part d'un maximum)
function Barre({ valeur, max, couleur }) {
  const l = max > 0 ? Math.max(0, Math.min(100, (valeur / max) * 100)) : 0;
  return (
    <div style={{ height: 8, borderRadius: 4, background: "var(--border)", overflow: "hidden" }}>
      <div style={{ width: `${l}%`, height: "100%", background: couleur, borderRadius: 4 }} />
    </div>
  );
}

export default function RentabiliteClient({ factures, depenses, clients, aujourdhui, periode: periodeDepart, du: duDepart, au: auDepart }) {
  const router = useRouter();
  const periodes = periodesRentabilite(aujourdhui);
  const [code, setCode] = useState(duDepart || auDepart ? "autre" : periodes.some((p) => p.code === periodeDepart) ? periodeDepart : "12-mois");
  const [du, setDu] = useState(duDepart);
  const [au, setAu] = useState(auDepart);

  const choisie = code === "autre"
    ? { label: "Période choisie", du: jourValide(du) ? du : null, au: jourValide(au) ? au : null }
    : periodes.find((p) => p.code === code);

  function choisir(c) {
    setCode(c);
    router.replace(c === "autre" ? "/abonnements/rentabilite?periode=autre" : `/abonnements/rentabilite?periode=${c}`, { scroll: false });
  }

  const r = useMemo(() => rentabilite({ factures, depenses, du: choisie.du, au: choisie.au }), [factures, depenses, choisie.du, choisie.au]);
  const nom = Object.fromEntries(clients.map((c) => [c.id, c]));
  const maxBarre = Math.max(1, ...r.clients.map((c) => Math.max(c.revenus, c.depenses)));
  const apresGeneraux = arrondi(r.totaux.marge - r.nonAttribue);
  const rentables = r.clients.filter((c) => etatRentabilite(c.taux).code === "RENTABLE").length;
  const aPerte = r.clients.filter((c) => c.marge < 0);
  const libellePeriode = choisie.du && choisie.au ? `du ${dateCourte(choisie.du)} au ${dateCourte(choisie.au)}` : choisie.du ? `depuis le ${dateCourte(choisie.du)}` : choisie.au ? `jusqu'au ${dateCourte(choisie.au)}` : "depuis le début";
  const categories = CATEGORIES_DEPENSE_ABO.filter((c) => r.parCategorie[c.code] > 0);
  const maxCategorie = Math.max(1, ...categories.map((c) => r.parCategorie[c.code]));

  return (
    <div className="conteneur-page">
      <BandeauSection icone="📈" titre="Rentabilité par client" sousTitre="Ce que chaque client rapporte, moins ce qu'il coûte" />
      <NavAbo actif="/abonnements/rentabilite" />

      {/* Choix de la période */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        {[...periodes, { code: "autre", label: "Du … au …" }].map((p) => {
          const actif = p.code === code;
          return (
            <button
              key={p.code} type="button" onClick={() => choisir(p.code)} aria-pressed={actif}
              style={{ fontSize: 13, fontWeight: 700, padding: "8px 12px", borderRadius: 10, cursor: "pointer", border: "1px solid var(--border)", background: actif ? "var(--fond-marque)" : "var(--surface)", color: actif ? "#fff" : "var(--text-muted)" }}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      {code === "autre" && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 10, fontSize: 13 }}>
          Du <input type="date" max="9999-12-31" value={du} onChange={(e) => setDu(e.target.value)} style={{ ...champStyle, marginBottom: 0, width: "auto" }} />
          au <input type="date" max="9999-12-31" value={au} onChange={(e) => setAu(e.target.value)} style={{ ...champStyle, marginBottom: 0, width: "auto" }} />
        </div>
      )}

      <p style={{ fontSize: 15, margin: "4px 0 14px" }}>
        <strong>{choisie.label}</strong> <span style={{ color: "var(--text-muted)" }}>({libellePeriode})</span> :{" "}
        {r.clients.length === 0 ? "rien de facturé ni de dépensé." : (
          <>
            {argent(r.totaux.revenus)} facturés, {argent(r.totaux.depenses)} de dépenses des clients,{" "}
            {r.totaux.marge >= 0 ? <>marge de <strong style={{ color: "var(--success)" }}>{argent(r.totaux.marge)}</strong></> : <>perte de <strong style={{ color: "var(--danger)" }}>{argent(-r.totaux.marge)}</strong></>}
            {r.totaux.taux !== null && ` (${pourcent(r.totaux.taux)})`}.
            {aPerte.length > 0 && <> <span style={{ color: "var(--danger)", fontWeight: 700 }}>{aPerte.length} client{aPerte.length > 1 ? "s" : ""} à perte.</span></>}
          </>
        )}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(r.totaux.revenus)} label="Facturé" note="avant taxes, factures annulées exclues" teinte="#2f855a" />
        <Statistique valeur={argent(r.totaux.depenses)} label="Dépenses des clients" note="leur part des factures des fournisseurs" teinte="#c05621" />
        <Statistique valeur={argent(r.totaux.marge)} label={`Marge · ${pourcent(r.totaux.taux)}`} note={`${rentables} client${rentables > 1 ? "s" : ""} rentable${rentables > 1 ? "s" : ""} sur ${r.clients.length}`} teinte={etatRentabilite(r.totaux.taux).couleur} couleur={r.totaux.marge < 0 ? "var(--danger)" : undefined} />
        <Statistique valeur={argent(r.nonAttribue)} label="Frais généraux" note={`attribués à aucun client · reste ${argent(apresGeneraux)}`} teinte="#718096" />
      </div>

      <Section titre="Chaque client" sousTitre="La meilleure marge d'abord · rentable dès 20 %, juste de 0 à 20 %, à perte sous 0 %">
        {r.clients.length === 0 ? <Vide>Aucune facture ni dépense dans cette période.</Vide> : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 10 }}>
            {r.clients.map((c, i) => {
              const fiche = nom[c.clientId];
              const etat = etatRentabilite(c.taux);
              const cats = Object.entries(c.parCategorie).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
              return (
                <Link key={c.clientId} href={`/abonnements/clients/${c.clientId}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "13px 16px 13px 20px", height: "100%", boxSizing: "border-box" }}>
                    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: etat.couleur }} />
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                      <div style={{ fontWeight: 800, fontSize: 15, minWidth: 0 }}>{i === 0 && c.marge > 0 ? "🏆 " : ""}{fiche?.nom || "Client"}</div>
                      <Pastille couleur={etat.couleur} fond={`${etat.couleur}22`}>{etat.label}</Pastille>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                      {c.factures} facture{c.factures > 1 ? "s" : ""}{fiche?.actif ? ` · ${argent(fiche.parMois)} par mois` : fiche ? " · sans abonnement actif" : ""}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "88px minmax(0, 1fr) 90px", gap: "6px 8px", alignItems: "center", fontSize: 12.5, marginTop: 10 }}>
                      <span style={{ color: "var(--text-muted)" }}>Facturé</span><Barre valeur={c.revenus} max={maxBarre} couleur="#2f855a" /><span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{argent(c.revenus)}</span>
                      <span style={{ color: "var(--text-muted)" }}>Dépenses</span><Barre valeur={c.depenses} max={maxBarre} couleur="#c05621" /><span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{argent(c.depenses)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 10, gap: 8 }}>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {cats.map(([k, m]) => `${trouver(CATEGORIES_DEPENSE_ABO, k)?.icone || ""} ${argent(m)}`).join("  ") || "Aucune dépense"}
                      </span>
                      <span style={{ fontWeight: 800, fontSize: 16, color: c.marge < 0 ? "var(--danger)" : "var(--success)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                        {c.marge < 0 ? "−" : ""}{argent(Math.abs(c.marge))} <span style={{ fontSize: 12, fontWeight: 700 }}>{pourcent(c.taux)}</span>
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Section>

      {(categories.length > 0 || r.nonAttribue > 0) && (
        <Section titre="Où va l'argent" sousTitre={`${argent(r.totalDepenses)} de dépenses dans la période, frais généraux compris`}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 190px) minmax(0, 1fr) 100px", gap: "8px 10px", alignItems: "center", fontSize: 13 }}>
            {categories.map((c) => (
              <div key={c.code} style={{ display: "contents" }}>
                <span>{c.icone} {c.label}</span>
                <Barre valeur={r.parCategorie[c.code]} max={maxCategorie} couleur={c.couleur} />
                <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{argent(r.parCategorie[c.code])}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
        Ici, chaque client et sa part des dépenses inscrites dans <Link href="/abonnements/depenses" style={lien}>Dépenses</Link>. Le portrait global de l'entreprise — toutes les dépenses, salaires et frais de bureau compris — est
        dans la comptabilité : <Link href="/gerant/comptabilite/etat-resultats" style={lien}>état des résultats</Link>, <Link href="/gerant/comptabilite/bilan" style={lien}>bilan</Link> et <Link href="/gerant/comptabilite" style={lien}>grand livre</Link>.
      </p>
    </div>
  );
}
