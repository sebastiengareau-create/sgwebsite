"use client";

// Classer une transaction de la banque autrement que ce que l'appli propose :
// l'ajouter (dépense ou écriture), un transfert entre deux comptes, ou les
// écritures à relier. Pour la page Transactions bancaires et l'aperçu de la
// Comptabilité (app/gerant/comptabilite/ApercuBanque.js).

import { useEffect, useState } from "react";
import { argent } from "@/lib/format";

export const formaterMontant = (m) => `${m < 0 ? "−" : "+"}${argent(Math.abs(m))}`;
const normaliser = (texte) => String(texte || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const labelStyle = { fontSize: 11, color: "var(--text-muted)", display: "block", marginBottom: 4 };

// Fournisseur dont le nom apparaît dans la description de la banque
// (« PETRO-CANADA 12345 MONTREAL » → Petro-Canada) — le plus long l'emporte
function devinerFournisseur(description, fournisseurs) {
  const texte = ` ${normaliser(description)} `;
  let meilleur = null;
  for (const f of fournisseurs) {
    const nom = normaliser(f.nom);
    if (nom.length >= 3 && texte.includes(` ${nom} `) && (!meilleur || nom.length > normaliser(meilleur.nom).length)) meilleur = f;
  }
  return meilleur;
}

// Accepter la proposition : ce qui s'envoie à
// /api/comptabilite/transactions-bancaires/[id]
export const accepterSuggestion = (s) => (s.type === "LIGNE" ? { action: "associer", ligneIds: [s.ligneId] } : s.type === "DEPENSE" ? { action: "payer-depense", depenseId: s.depenseId } : s.type === "FACTURE" ? { action: "payer-facture", factureId: s.factureId } : { action: "regle", regleId: s.regleId });

export function BoutonAction({ actif, children, ...props }) {
  return (
    <button {...props} style={{
      padding: "9px 4px", borderRadius: 10, fontSize: 12.5, fontWeight: 700, cursor: "pointer", color: "var(--text)", lineHeight: 1.2,
      background: actif ? "rgba(232,163,61,0.16)" : "var(--bg)", border: actif ? "1.5px solid var(--accent)" : "1px solid var(--border)",
    }}>
      {children}
    </button>
  );
}

// « Ajouter » : une sortie devient une dépense fournisseur (payée par ce
// compte), ou toute transaction une écriture vers un autre compte. Un
// classement appris remplit d'office les mêmes choix que la dernière fois.
export function PanneauAjouter({ t, fournisseurs, categories, comptesGl, dernierPosteParFournisseur, tpsTaux, tvqTaux, enCours, onEnvoyer }) {
  const appris = t.suggestion?.type === "REGLE" ? t.suggestion : null;
  const devine = t.montant < 0 && !appris ? devinerFournisseur(t.description, fournisseurs) : null;
  const [mode, setMode] = useState(appris ? (appris.action === "DEPENSE" ? "depense" : "ecriture") : t.montant < 0 ? "depense" : "ecriture");
  const [fournisseurId, setFournisseurId] = useState(appris?.fournisseurId || devine?.id || "");
  const [nouveauNom, setNouveauNom] = useState(t.description.split(" — ")[0].replace(/\s+#?\d[\d\s-]*$/, "").trim());
  const [categorieDepenseId, setCategorieDepenseId] = useState(appris?.categorieDepenseId || (devine && dernierPosteParFournisseur[devine.id]) || "");
  const [taxesIncluses, setTaxesIncluses] = useState(appris ? appris.taxesIncluses : true);
  const [compteNumero, setCompteNumero] = useState(appris?.compteNumero || "");
  const [description, setDescription] = useState(t.description);

  function choisirFournisseur(id) {
    setFournisseurId(id);
    if (dernierPosteParFournisseur[id]) setCategorieDepenseId(dernierPosteParFournisseur[id]);
  }

  const pret = mode === "depense"
    ? categorieDepenseId && (fournisseurId === "__nouveau" ? nouveauNom.trim() : fournisseurId)
    : compteNumero;

  function enregistrer() {
    if (mode === "depense") {
      onEnvoyer({
        action: "depense",
        fournisseurId: fournisseurId === "__nouveau" ? null : fournisseurId,
        nouveauFournisseur: fournisseurId === "__nouveau" ? nouveauNom : null,
        categorieDepenseId, description, taxesIncluses,
      });
    } else {
      onEnvoyer({ action: "ecriture", compteNumero, description });
    }
  }

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 8 }}>
      {t.montant < 0 && (
        <div style={{ display: "flex", gap: 6 }}>
          <BoutonAction actif={mode === "depense"} onClick={() => setMode("depense")}>Dépense fournisseur</BoutonAction>
          <BoutonAction actif={mode === "ecriture"} onClick={() => setMode("ecriture")}>Autre compte</BoutonAction>
        </div>
      )}

      {mode === "depense" ? (
        <>
          <div>
            <label style={labelStyle}>Fournisseur</label>
            <select value={fournisseurId} onChange={(e) => choisirFournisseur(e.target.value)} className="champ">
              <option value="">— Choisir —</option>
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
              <option value="__nouveau">+ Nouveau fournisseur…</option>
            </select>
          </div>
          {fournisseurId === "__nouveau" && (
            <input value={nouveauNom} onChange={(e) => setNouveauNom(e.target.value)} placeholder="Nom du fournisseur" className="champ" />
          )}
          <div>
            <label style={labelStyle}>Poste de dépense</label>
            <select value={categorieDepenseId} onChange={(e) => setCategorieDepenseId(e.target.value)} className="champ">
              <option value="">— Choisir —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
            </select>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
            <input type="checkbox" checked={taxesIncluses} onChange={(e) => setTaxesIncluses(e.target.checked)} />
            TPS ({tpsTaux} %) et TVQ ({tvqTaux} %) incluses dans le montant — récupérables
          </label>
          <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>
            La banque ne dit pas si un achat est taxé, ni s'il s'agit d'inventaire : vérifie avant d'ajouter. Une réception de pièces
            en inventaire se saisit plutôt dans les comptes à payer, puis s'associe ici.
          </p>
        </>
      ) : (
        <div>
          <label style={labelStyle}>{t.montant > 0 ? "D'où vient l'argent ?" : "Où va l'argent ?"}</label>
          <select value={compteNumero} onChange={(e) => setCompteNumero(e.target.value)} className="champ">
            <option value="">— Choisir un compte —</option>
            {comptesGl.map((c) => <option key={c.numero} value={c.numero}>{c.numero} · {c.nom}</option>)}
          </select>
        </div>
      )}

      <div>
        <label style={labelStyle}>Description</label>
        <input value={description} onChange={(e) => setDescription(e.target.value)} className="champ" />
      </div>
      <button onClick={enregistrer} disabled={!pret || enCours} className="bouton-3d" style={{ padding: 9, borderRadius: 8, fontSize: 12.5, fontWeight: 700 }}>
        {enCours ? "Enregistrement…" : mode === "depense" ? `Ajouter la dépense de ${argent(Math.abs(t.montant))}` : "Ajouter l'écriture"}
      </button>
    </div>
  );
}

export function PanneauTransfert({ t, autresComptes, enCours, onEnvoyer }) {
  const [compteTresorerieId, setCompteTresorerieId] = useState("");
  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 8 }}>
      <div>
        <label style={labelStyle}>{t.montant > 0 ? "Transfert reçu de" : "Transfert vers"}</label>
        <select value={compteTresorerieId} onChange={(e) => setCompteTresorerieId(e.target.value)} className="champ">
          <option value="">— Choisir le compte —</option>
          {autresComptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
        </select>
      </div>
      <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>
        Si l&apos;autre compte a aussi ses transactions importées, la contrepartie y sera proposée d&apos;office.
      </p>
      <button onClick={() => onEnvoyer({ action: "transfert", compteTresorerieId })} disabled={!compteTresorerieId || enCours} className="bouton-3d" style={{ padding: 9, borderRadius: 8, fontSize: 12.5, fontWeight: 700 }}>
        {enCours ? "Enregistrement…" : "Enregistrer le transfert"}
      </button>
    </div>
  );
}

// « Trouver » : lignes du compte autour de la date — plusieurs peuvent être
// cochées quand un dépôt regroupe plusieurs encaissements
export function PanneauTrouver({ t, enCours, onEnvoyer }) {
  const [candidats, setCandidats] = useState(null);
  const [erreur, setErreur] = useState("");
  const [choisies, setChoisies] = useState([]);

  useEffect(() => {
    fetch(`/api/comptabilite/transactions-bancaires/${t.id}/candidats`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.erreur || "Recherche impossible.");
        setCandidats(data);
      })
      .catch((e) => setErreur(e.message));
  }, [t.id]);

  const total = (candidats || []).filter((c) => choisies.includes(c.id)).reduce((s, c) => s + c.montant, 0);
  const concorde = choisies.length > 0 && Math.abs(total - t.montant) < 0.005;

  function basculer(id) {
    setChoisies((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
      {erreur && <p style={{ color: "var(--danger)", fontSize: 12 }}>{erreur}</p>}
      {!candidats && !erreur && <p style={{ color: "var(--text-muted)", fontSize: 12 }}>Recherche…</p>}
      {candidats && candidats.length === 0 && (
        <p style={{ color: "var(--text-muted)", fontSize: 12 }}>Aucune écriture libre sur ce compte autour du {t.date}. Utilise « Ajouter ».</p>
      )}
      {candidats && candidats.length > 0 && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 280, overflowY: "auto" }}>
            {candidats.map((c) => (
              <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, padding: "6px 4px", borderBottom: "1px solid var(--border)", cursor: "pointer" }}>
                <input type="checkbox" checked={choisies.includes(c.id)} onChange={() => basculer(c.id)} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", overflowWrap: "anywhere" }}>{c.description}</span>
                  <span style={{ fontSize: 10.5, color: "var(--text-muted)" }}>{c.date} · {c.numero}</span>
                </span>
                <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formaterMontant(c.montant)}</span>
              </label>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, margin: "8px 0", fontWeight: 700, color: concorde ? "var(--success)" : "var(--text-muted)" }}>
            <span>Sélection : {formaterMontant(total)}</span>
            <span>Transaction : {formaterMontant(t.montant)}</span>
          </div>
          <button onClick={() => onEnvoyer({ action: "associer", ligneIds: choisies })} disabled={!concorde || enCours} className="bouton-3d" style={{ width: "100%", padding: 9, borderRadius: 8, fontSize: 12.5, fontWeight: 700 }}>
            {enCours ? "Association…" : "Associer la sélection"}
          </button>
        </>
      )}
    </div>
  );
}
