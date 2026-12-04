"use client";

// Dépenses engagées pour des clients des abonnements : le formulaire (une
// facture d'un fournisseur, répartie entre des clients) et la liste, communs
// à la page Dépenses et à la fiche d'un client.

import { useState } from "react";
import { useRouter } from "next/navigation";
import ChampArgent from "../../components/ChampArgent";
import { Pastille } from "../../components/StyleSection";
import { MODES_PAIEMENT } from "@/lib/modesPaiement";
import {
  CATEGORIES_DEPENSE_ABO, trouver, argent, arrondi, lireMontant, coutDepense, completerParts, jourISO, ajouterMois, aujourdhuiQuebec,
} from "@/lib/abonnementsCalculs";
import { champStyle, boutonPrincipal, Champ, Erreur, useApi, BoutonTexte, Vide, dateCourte, lien, Link } from "../ui";

const montantTexte = (n) => (n || n === 0 ? Number(n).toFixed(2) : "");

// Dépense enregistrée (ou modèle à dupliquer) → valeurs du formulaire
function valeursDe(d, { clientId, dupliquer } = {}) {
  if (!d) {
    return {
      date: aujourdhuiQuebec(), categorie: "HEBERGEMENT", description: "", fournisseurId: "", payeA: "", reference: "",
      montant: "", tpsPayee: "", tvqPayee: "", note: "", parts: clientId ? [{ clientId, montant: "" }] : [], payee: false, modePaiement: "CARTE_CREDIT",
    };
  }
  const seul = d.parts.length === 1 && arrondi(d.parts[0].montant) === coutDepense(d);
  return {
    date: dupliquer ? ajouterMois(jourISO(d.date), 1) : jourISO(d.date),
    categorie: d.categorie, description: d.description, fournisseurId: d.fournisseurId || "", payeA: d.fournisseurId ? "" : d.payeA || "",
    reference: dupliquer ? "" : d.reference || "", montant: montantTexte(d.montant),
    tpsPayee: d.tpsPayee ? montantTexte(d.tpsPayee) : "", tvqPayee: d.tvqPayee ? montantTexte(d.tvqPayee) : "", note: dupliquer ? "" : d.note || "",
    // Une seule part qui prend tout : laissée vide, elle suit le montant
    parts: d.parts.map((p) => ({ clientId: p.clientId, montant: seul ? "" : montantTexte(p.montant) })),
    payee: false, modePaiement: "CARTE_CREDIT",
  };
}

// Parts du formulaire → parts à envoyer (montants laissés vides : leur part
// égale du reste, comme au serveur)
function partsFinales(cout, parts) {
  return completerParts(Number.isNaN(cout) ? 0 : cout, parts).map((p) => ({ clientId: p.clientId, montant: String(p.montant) }));
}

// clients : [{ id, nom, actif }] ; fournisseurs : [{ id, nom }] ;
// depense : à corriger (ou modèle, avec dupliquer) ; clientId : client choisi d'avance
export function FormulaireDepense({ depense, dupliquer = false, clients, fournisseurs, taxes, lienActif, clientId, onFini, onAnnuler }) {
  const corriger = depense && !dupliquer;
  const [v, setV] = useState(() => valeursDe(depense, { clientId, dupliquer }));
  const [autreFournisseur, setAutreFournisseur] = useState(() => Boolean(depense && !depense.fournisseurId && depense.payeA));
  const { appeler, enCours, erreur } = useApi();
  const maj = (champ, x) => setV((a) => ({ ...a, [champ]: x }));
  const majPart = (i, champ, x) => setV((a) => ({ ...a, parts: a.parts.map((p, j) => (j === i ? { ...p, [champ]: x } : p)) }));

  const cout = coutDepense({ montant: lireMontant(v.montant) || 0, tpsPayee: lireMontant(v.tpsPayee) || 0, tvqPayee: lireMontant(v.tvqPayee) || 0 });
  const finales = partsFinales(cout, v.parts);
  // Montant calculé de chaque ligne (pour les parts laissées vides)
  let k = 0;
  const calcule = v.parts.map((p) => (p.clientId ? finales[k++]?.montant : null));
  const attribue = arrondi(finales.reduce((s, p) => s + (lireMontant(p.montant) || 0), 0));
  const generaux = arrondi(cout - attribue);
  const actifs = clients.filter((c) => c.actif);
  const categorie = trouver(CATEGORIES_DEPENSE_ABO, v.categorie);

  function tousLesActifs() {
    setV((a) => ({ ...a, parts: actifs.map((c) => ({ clientId: c.id, montant: "" })) }));
  }

  async function envoyer() {
    const corps = {
      ...v, parts: finales,
      fournisseurId: autreFournisseur ? "" : v.fournisseurId, payeA: autreFournisseur ? v.payeA : "",
      ...(corriger ? { payee: undefined, modePaiement: undefined } : {}),
    };
    const data = await appeler(corriger ? `/api/abonnements/depenses/${depense.id}` : "/api/abonnements/depenses", corriger ? "PATCH" : "POST", corps);
    if (data) onFini?.(data);
  }

  return (
    <div className="carte" style={{ marginBottom: 14, border: "2px solid var(--marque, var(--accent))" }}>
      <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>{corriger ? "Corriger la dépense" : dupliquer ? "Dépense du mois suivant" : "Nouvelle dépense"}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 12px" }}>
        <Champ label="Date de la facture">
          <input type="date" max="9999-12-31" value={v.date} onChange={(e) => maj("date", e.target.value)} style={champStyle} />
        </Champ>
        <Champ label="Catégorie">
          <select value={v.categorie} onChange={(e) => maj("categorie", e.target.value)} style={champStyle}>
            {CATEGORIES_DEPENSE_ABO.map((c) => <option key={c.code} value={c.code}>{c.icone} {c.label}{c.aide ? ` (${c.aide})` : ""}</option>)}
          </select>
        </Champ>
        <div style={{ gridColumn: "1 / -1" }}>
          <Champ label="Description">
            <input value={v.description} onChange={(e) => maj("description", e.target.value)} placeholder={categorie?.code === "HEBERGEMENT" ? "Hébergement Railway — novembre" : "Ce qui a été acheté"} style={champStyle} />
          </Champ>
        </div>
        <Champ label="Fournisseur">
          {autreFournisseur ? (
            <input value={v.payeA} onChange={(e) => maj("payeA", e.target.value)} placeholder="Nom du fournisseur" style={champStyle} autoFocus />
          ) : (
            <select value={v.fournisseurId} onChange={(e) => (e.target.value === "__autre" ? setAutreFournisseur(true) : maj("fournisseurId", e.target.value))} style={champStyle}>
              <option value="">— Choisir —</option>
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
              <option value="__autre">+ Nouveau fournisseur…</option>
            </select>
          )}
          {autreFournisseur && (
            <div style={{ marginTop: -6, marginBottom: 8, fontSize: 12 }}>
              Sa fiche sera créée dans Fournisseurs (ou retrouvée s'il existe déjà). <BoutonTexte onClick={() => setAutreFournisseur(false)}>Choisir dans la liste</BoutonTexte>
            </div>
          )}
        </Champ>
        <Champ label="N° de la facture (facultatif)">
          <input value={v.reference} onChange={(e) => maj("reference", e.target.value)} style={champStyle} />
        </Champ>
        <Champ label={taxes ? "Total de la facture (taxes comprises)" : "Total de la facture"}>
          <ChampArgent value={v.montant} onChange={(e) => maj("montant", e.target.value)} placeholder="0,00 $" style={champStyle} />
        </Champ>
        {taxes && (
          <>
            <Champ label="TPS payée (récupérable)">
              <ChampArgent value={v.tpsPayee} onChange={(e) => maj("tpsPayee", e.target.value)} placeholder="0,00 $" style={champStyle} />
            </Champ>
            <Champ label="TVQ payée (récupérable)">
              <ChampArgent value={v.tvqPayee} onChange={(e) => maj("tvqPayee", e.target.value)} placeholder="0,00 $" style={champStyle} />
            </Champ>
          </>
        )}
      </div>

      {/* Répartition entre les clients */}
      <div style={{ background: "var(--surface-2, var(--bg))", border: "1px solid var(--border)", borderRadius: 12, padding: 12, margin: "4px 0 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>Pour quels clients ?</div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {actifs.length > 1 && <BoutonTexte onClick={tousLesActifs}>Tous les clients actifs ({actifs.length})</BoutonTexte>}
            <BoutonTexte onClick={() => maj("parts", [...v.parts, { clientId: "", montant: "" }])}>+ Un client</BoutonTexte>
          </div>
        </div>
        {v.parts.length === 0 ? (
          <Vide>Aucun client : la dépense reste aux frais généraux (le grand livre la compte quand même).</Vide>
        ) : (
          <div style={{ display: "grid", gap: 6 }}>
            {v.parts.map((p, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px 28px", gap: 6, alignItems: "center" }}>
                <select value={p.clientId} onChange={(e) => majPart(i, "clientId", e.target.value)} style={{ ...champStyle, marginBottom: 0 }} aria-label="Client">
                  <option value="">— Client —</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.actif ? "" : " (sans abonnement actif)"}</option>)}
                </select>
                <ChampArgent value={p.montant} onChange={(e) => majPart(i, "montant", e.target.value)} placeholder={calcule[i] && cout > 0 ? argent(lireMontant(calcule[i])) : "Le reste"} style={{ ...champStyle, marginBottom: 0 }} aria-label="Sa part" />
                <button type="button" onClick={() => maj("parts", v.parts.filter((_, j) => j !== i))} title="Retirer" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", fontSize: 16 }}>✕</button>
              </div>
            ))}
          </div>
        )}
        <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>
          Une part laissée vide partage également ce qui reste.
          {cout > 0 && <> Attribué : <strong>{argent(attribue)}</strong>{generaux > 0.004 && <> · Frais généraux : <strong>{argent(generaux)}</strong></>}{generaux < -0.004 && <strong style={{ color: "var(--danger)" }}> · Les parts dépassent le coût de {argent(-generaux)}</strong>}</>}
          {taxes && cout > 0 && <> · Coût réparti : le total moins la TPS et la TVQ récupérables</>}
        </div>
      </div>

      <Champ label="Note (facultatif)">
        <textarea value={v.note} onChange={(e) => maj("note", e.target.value)} rows={2} style={{ ...champStyle, resize: "vertical" }} />
      </Champ>

      {!corriger && lienActif && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={v.payee} onChange={(e) => maj("payee", e.target.checked)} />
            Déjà payée
          </label>
          {v.payee && (
            <select value={v.modePaiement} onChange={(e) => maj("modePaiement", e.target.value)} style={{ ...champStyle, marginBottom: 0, width: "auto" }} aria-label="Mode de paiement">
              {MODES_PAIEMENT.map((m) => <option key={m.valeur} value={m.valeur}>{m.label}</option>)}
            </select>
          )}
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{v.payee ? "Inscrite payée aux comptes à payer." : "Sinon, elle attend aux comptes à payer."}</span>
        </div>
      )}

      <Erreur texte={erreur} />
      <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "…" : corriger ? "Enregistrer" : "Ajouter la dépense"}</button>
      {onAnnuler && <div style={{ textAlign: "center", marginTop: 8 }}><BoutonTexte onClick={onAnnuler} couleur="var(--text-muted)">Annuler</BoutonTexte></div>}
    </div>
  );
}

const STATUTS_FACTURE = {
  IMPAYEE: { label: "À payer", couleur: "#d08a12" },
  PAYEE: { label: "Payée", couleur: "#2f855a" },
};

// Liste des dépenses ; pourClient : la fiche de ce client (sa part en avant)
export function ListeDepenses({ depenses, clients, fournisseurs, taxes, lienActif, pourClient, vide = "Aucune dépense." }) {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(null); // { id, dupliquer }
  const [message, setMessage] = useState("");
  const { appeler, erreur } = useApi();

  const fini = (data, texte) => {
    setOuverte(null);
    setMessage(data?.avertissement || texte);
    router.refresh();
  };

  async function supprimer(d) {
    const payee = d.statutFacture === "PAYEE";
    if (!window.confirm(payee
      ? `Supprimer « ${d.description} » ? Sa facture est déjà payée : elle restera aux comptes à payer, détachée des abonnements.`
      : `Supprimer « ${d.description} » ?${d.statutFacture ? " Sa facture sera retirée des comptes à payer." : ""}`)) return;
    const data = await appeler(`/api/abonnements/depenses/${d.id}`, "DELETE");
    if (data) fini(data, "Dépense supprimée.");
  }

  if (depenses.length === 0) return <Vide>{vide}</Vide>;
  return (
    <div>
      {message && <p style={{ color: message.startsWith("Enregistré, mais") ? "var(--danger)" : "var(--success)", fontSize: 13, fontWeight: 700, margin: "0 0 8px" }}>{message}</p>}
      <Erreur texte={erreur} />
      <div style={{ display: "grid", gap: 8 }}>
        {depenses.map((d) => {
          if (ouverte?.id === d.id) {
            return (
              <FormulaireDepense
                key={d.id} depense={d} dupliquer={ouverte.dupliquer} clients={clients} fournisseurs={fournisseurs} taxes={taxes} lienActif={lienActif}
                onFini={(data) => fini(data, ouverte.dupliquer ? "Dépense ajoutée." : "Dépense corrigée.")} onAnnuler={() => setOuverte(null)}
              />
            );
          }
          return <CarteDepense key={d.id} d={d} pourClient={pourClient} onCorriger={() => setOuverte({ id: d.id })} onDupliquer={() => setOuverte({ id: d.id, dupliquer: true })} onSupprimer={() => supprimer(d)} />;
        })}
      </div>
    </div>
  );
}

function CarteDepense({ d, pourClient, onCorriger, onDupliquer, onSupprimer }) {
  const cat = trouver(CATEGORIES_DEPENSE_ABO, d.categorie);
  const cout = coutDepense(d);
  const attribue = arrondi(d.parts.reduce((s, p) => s + p.montant, 0));
  const generaux = arrondi(cout - attribue);
  const sa = pourClient ? d.parts.find((p) => p.clientId === pourClient) : null;
  const statut = STATUTS_FACTURE[d.statutFacture];
  const partage = d.parts.length > 1 || generaux > 0.004;
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "13px 16px 11px 20px" }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: cat?.couleur || "var(--border)" }} />
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{cat?.icone} {d.description}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
            {dateCourte(jourISO(d.date))} · {d.fournisseur ? <Link href={`/gerant/fournisseurs/${d.fournisseur.id}`} style={{ color: "inherit" }}>{d.fournisseur.nom}</Link> : d.payeA || "—"}
            {d.reference && ` · facture ${d.reference}`}
          </div>
          <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <Pastille couleur={cat?.couleur || "#718096"} fond={`${cat?.couleur || "#718096"}22`}>{cat?.label || d.categorie}</Pastille>
            {statut && <Pastille couleur={statut.couleur} fond={`${statut.couleur}22`}>{statut.label}</Pastille>}
            {!pourClient && d.parts.map((p) => (
              <span key={p.clientId} style={{ fontSize: 12 }}>
                <Link href={`/abonnements/clients/${p.clientId}`} style={lien}>{p.client.nom}</Link>{partage && <span style={{ color: "var(--text-muted)" }}> {argent(p.montant)}</span>}
              </span>
            ))}
            {!pourClient && generaux > 0.004 && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Frais généraux {argent(generaux)}</span>}
            {pourClient && partage && <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Facture de {argent(d.montant)} partagée{d.parts.length > 1 ? ` entre ${d.parts.length} clients` : ""}</span>}
          </div>
          {d.note && <div style={{ fontSize: 12.5, marginTop: 6, color: "var(--text-muted)" }}>{d.note}</div>}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{argent(sa ? sa.montant : d.montant)}</div>
          {sa && partage && <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>sa part</div>}
          {!sa && (d.tpsPayee > 0 || d.tvqPayee > 0) && <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>coût {argent(cout)}</div>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 8, flexWrap: "wrap" }}>
        <BoutonTexte onClick={onCorriger}>Corriger</BoutonTexte>
        <BoutonTexte onClick={onDupliquer}>Refaire le mois suivant</BoutonTexte>
        <BoutonTexte onClick={onSupprimer} couleur="var(--danger)">Supprimer</BoutonTexte>
      </div>
    </div>
  );
}

// Bouton « + Dépense » et son formulaire
export function NouvelleDepense({ clients, fournisseurs, taxes, lienActif, clientId, ouvertDepart = false, libelle = "+ Nouvelle dépense" }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(ouvertDepart);
  const [message, setMessage] = useState("");
  return (
    <>
      {message && <p style={{ color: message.startsWith("Enregistré, mais") ? "var(--danger)" : "var(--success)", fontSize: 13, fontWeight: 700, margin: "0 0 8px" }}>{message}</p>}
      {ouvert ? (
        <FormulaireDepense
          clients={clients} fournisseurs={fournisseurs} taxes={taxes} lienActif={lienActif} clientId={clientId}
          onFini={(data) => { setOuvert(false); setMessage(data.avertissement || "Dépense ajoutée."); router.refresh(); }}
          onAnnuler={() => setOuvert(false)}
        />
      ) : (
        <button type="button" onClick={() => { setOuvert(true); setMessage(""); }} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 14px", marginBottom: 12 }}>{libelle}</button>
      )}
    </>
  );
}
