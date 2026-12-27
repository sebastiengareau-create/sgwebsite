import { argent, nombre } from "@/lib/format";
import { detailRetenues } from "@/lib/retenuesPaie";
import { remunerationPaie } from "@/lib/talonPaie";
import LogoClient from "@/app/components/LogoClient";

// Talon de paie (une paie, ou tous ceux d'un lot, un par page) : en-tête de
// l'entreprise et période, l'employé et sa rémunération (taux horaire ou
// salaire fixe, lib/talonPaie.js), trois chiffres (brut, retenues, net), le
// détail des gains (heures × taux, heures supplémentaires, fériés, boni), les
// retenues de la paie et de l'année, puis les cumulatifs (anneeCourante :
// l'année du versement, lib/cumulatifPaie.js). Fait pour l'impression : fond
// blanc, couleurs gardées (print-color-adjust), filet et net dans la couleur
// de la déclinaison (--marque).

const FUSEAU = "America/Toronto";
const dateLongue = (d) => (d ? new Date(d).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU }) : "—");
const dateCourte = (d) => new Date(d).toLocaleDateString("fr-CA", { day: "numeric", month: "long", timeZone: FUSEAU });
const taux = (n) => `${argent(n)} / h`;

const ENCRE = "#1d1b16";
const DOUX = "#6b675e";
const FILET = "#e6e2d8";
const MARQUE = "var(--marque, #e07338)";

const sur = { fontSize: 10, fontWeight: 800, letterSpacing: "0.09em", textTransform: "uppercase", color: DOUX };
const th = { ...sur, padding: "0 0 6px", textAlign: "right", fontSize: 9.5 };
const td = { padding: "7px 0", borderTop: `1px solid ${FILET}`, textAlign: "right", fontVariantNumeric: "tabular-nums" };

export default function TalonPaie({ paie, cumulatif, anneeCourante, entreprise, className }) {
  const estVacances = paie.typePaie === "VACANCES";
  const e = paie.employe || {};
  const remu = remunerationPaie(paie, e);
  const retenues = [
    { libelle: "RRQ", montant: paie.rrqEmploye, cumul: cumulatif.rrq },
    ...(paie.rrq2Employe > 0 || cumulatif.rrq2 > 0 ? [{ libelle: "RRQ — 2e cotisation supplémentaire", montant: paie.rrq2Employe, cumul: cumulatif.rrq2 }] : []),
    { libelle: "RQAP", montant: paie.rqapEmploye, cumul: cumulatif.rqap },
    { libelle: "Assurance-emploi", montant: paie.aeEmploye, cumul: cumulatif.ae },
    { libelle: "Impôt fédéral", montant: paie.impotFederal, cumul: cumulatif.impotFederal },
    { libelle: "Impôt du Québec", montant: paie.impotQuebec, cumul: cumulatif.impotQuebec },
    ...detailRetenues(paie).map((r) => ({ libelle: r.libelle, montant: r.montant, cumul: cumulatif.retenues?.[r.libelle] ?? r.montant })),
  ];
  const totalRetenues = Math.max(0, paie.salaireBrut - paie.salaireNet);
  const adresse = [entreprise.adresseLigne1, entreprise.adresseLigne2].filter(Boolean).join(", ");

  return (
    <article className={`talon ${className || ""}`} style={{
      position: "relative", maxWidth: 720, margin: "0 auto 40px", background: "#fff", color: ENCRE,
      padding: "34px 40px 28px", borderRadius: 14, boxShadow: "0 10px 30px rgba(0,0,0,0.08)", overflow: "hidden",
      fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif", fontSize: 12.5,
      WebkitPrintColorAdjust: "exact", printColorAdjust: "exact",
    }}>
      {/* Filet de la déclinaison en haut */}
      <span aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 6, background: "var(--marque-degrade, #e07338)" }} />

      {/* Entreprise · talon et période */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, paddingBottom: 18, borderBottom: `1px solid ${FILET}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <LogoClient alt="" width={70} height={50} clair />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{entreprise.nomEntreprise}</div>
            <div style={{ fontSize: 10.5, color: DOUX, marginTop: 2, lineHeight: 1.45 }}>
              {adresse}{entreprise.telephone ? <><br />{entreprise.telephone}</> : null}
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ ...sur, color: MARQUE, fontSize: 11 }}>{estVacances ? "Talon de paie — vacances" : "Talon de paie"}</div>
          <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 4 }}>{dateCourte(paie.periodeDebut)} au {dateLongue(paie.periodeFin)}</div>
          <div style={{ fontSize: 11, color: DOUX, marginTop: 3 }}>
            Versée le {dateLongue(paie.dateVersement)}
            {paie.modePaiement && <> · {paie.modePaiement === "VIREMENT" ? "virement" : "chèque"}{paie.referencePaiement ? ` n° ${paie.referencePaiement}` : ""}</>}
          </div>
        </div>
      </header>

      {/* L'employé et sa rémunération */}
      <section style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", padding: "16px 0" }}>
        <div style={{ minWidth: 0 }}>
          <div style={sur}>Employé</div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 3 }}>{e.nom}</div>
          <div style={{ fontSize: 11, color: DOUX, marginTop: 2 }}>{[e.numeroEmploye, e.assignation].filter(Boolean).join(" · ")}</div>
        </div>
        {remu.type === "HORAIRE" && <Remuneration titre="Taux horaire" valeur={taux(remu.taux)} />}
        {remu.type === "SALAIRE" && (
          <Remuneration titre="Salaire fixe" valeur={`${argent(remu.montantFixe)} par paie`} note={remu.salaireAnnuel ? `${argent(remu.salaireAnnuel)} par année` : null} />
        )}
        {remu.type === "VACANCES" && <Remuneration titre="Paie de vacances" valeur={paie.vacancesForfaitaire ? "En plus du salaire" : "Congé payé"} />}
      </section>

      {/* Trois chiffres : brut, retenues, net */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginBottom: 20 }}>
        <Chiffre titre={estVacances ? "Vacances versées" : "Salaire brut"} valeur={argent(paie.salaireBrut)} />
        <Chiffre titre="Retenues" valeur={`− ${argent(totalRetenues)}`} />
        <Chiffre titre="Net versé" valeur={argent(paie.salaireNet)} plein />
      </section>

      {/* Gains */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18 }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>Gains</th>
            <th style={th}>Quantité</th>
            <th style={th}>Taux</th>
            <th style={th}>Montant</th>
          </tr>
        </thead>
        <tbody>
          {remu.lignes.map((l) => (
            <tr key={l.libelle}>
              <td style={{ ...td, textAlign: "left" }}>{l.libelle}</td>
              <td style={td}>{l.quantite != null ? `${nombre(l.quantite)} h` : ""}</td>
              <td style={td}>{l.taux != null ? taux(l.taux) : ""}</td>
              <td style={td}>{argent(l.montant)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} style={{ ...td, textAlign: "left", fontWeight: 800, borderTop: `1.5px solid ${ENCRE}` }}>Total brut</td>
            <td style={{ ...td, fontWeight: 800, borderTop: `1.5px solid ${ENCRE}` }}>{argent(paie.salaireBrut)}</td>
          </tr>
        </tfoot>
      </table>

      {/* Retenues : cette paie et l'année */}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>Retenues</th>
            <th style={th}>Cette paie</th>
            <th style={th}>Cumulatif {anneeCourante}</th>
          </tr>
        </thead>
        <tbody>
          {retenues.map((r, i) => (
            <tr key={`${r.libelle}-${i}`}>
              <td style={{ ...td, textAlign: "left" }}>{r.libelle}</td>
              <td style={td}>{argent(r.montant)}</td>
              <td style={{ ...td, color: DOUX }}>{argent(r.cumul)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td style={{ ...td, textAlign: "left", fontWeight: 800, borderTop: `1.5px solid ${ENCRE}` }}>Total des retenues</td>
            <td style={{ ...td, fontWeight: 800, borderTop: `1.5px solid ${ENCRE}` }}>{argent(totalRetenues)}</td>
            <td style={{ ...td, fontWeight: 700, color: DOUX, borderTop: `1.5px solid ${ENCRE}` }}>{argent(Math.max(0, cumulatif.brut - cumulatif.net))}</td>
          </tr>
        </tfoot>
      </table>

      {/* Net à payer */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 18, padding: "12px 16px", borderRadius: 12, background: `color-mix(in srgb, ${MARQUE} 12%, #fff)`, border: `1.5px solid ${MARQUE}` }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>Net versé</span>
        <span style={{ fontSize: 20, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(paie.salaireNet)}</span>
      </div>

      {/* Cumulatifs de l'année et vacances */}
      <section style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", marginTop: 16, fontSize: 11, color: DOUX }}>
        <span>Brut {anneeCourante} : <b style={{ color: ENCRE }}>{argent(cumulatif.brut)}</b></span>
        <span>Net {anneeCourante} : <b style={{ color: ENCRE }}>{argent(cumulatif.net)}</b></span>
        {cumulatif.heures > 0 && <span>Heures {anneeCourante} : <b style={{ color: ENCRE }}>{nombre(cumulatif.heures)} h</b></span>}
        {!estVacances && paie.vacancesAccumulees > 0 && <span>Vacances accumulées cette paie : <b style={{ color: ENCRE }}>{argent(paie.vacancesAccumulees)}</b></span>}
      </section>

      <p style={{ fontSize: 9.5, color: "#9a958a", marginTop: 22, marginBottom: 0, textAlign: "center" }}>
        Conserve tes talons de paie : ils servent à vérifier tes relevés (T4, RL-1) et tes déclarations de revenus.
      </p>
    </article>
  );
}

function Remuneration({ titre, valeur, note }) {
  return (
    <div style={{ textAlign: "right", padding: "8px 14px", borderRadius: 12, background: `color-mix(in srgb, ${MARQUE} 10%, #fff)`, border: `1px solid color-mix(in srgb, ${MARQUE} 35%, #fff)` }}>
      <div style={{ ...sur, color: MARQUE }}>{titre}</div>
      <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>{valeur}</div>
      {note && <div style={{ fontSize: 10.5, color: DOUX, marginTop: 1 }}>{note}</div>}
    </div>
  );
}

function Chiffre({ titre, valeur, plein }) {
  return (
    <div style={{
      padding: "10px 14px", borderRadius: 12,
      background: plein ? `linear-gradient(120deg, color-mix(in srgb, ${MARQUE} 82%, #000), ${MARQUE})` : "#f7f5f0",
      color: plein ? "#fff" : ENCRE, border: plein ? "none" : `1px solid ${FILET}`,
    }}>
      <div style={{ ...sur, color: plein ? "rgba(255,255,255,0.85)" : DOUX }}>{titre}</div>
      <div style={{ fontSize: 18, fontWeight: 800, marginTop: 3, fontVariantNumeric: "tabular-nums" }}>{valeur}</div>
    </div>
  );
}
