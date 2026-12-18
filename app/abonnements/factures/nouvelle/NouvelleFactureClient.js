"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../../components/BandeauSection";
import { NavAbo, Section, Champ, champStyle, Erreur, EditeurLignes, BoutonTexte, boutonPrincipal, Link, lien } from "../../ui";

export default function NouvelleFactureClient({ clients, abonnements, reglages, aujourdhui, clientId: initial, abonnementId: aboInitial, courriel }) {
  const router = useRouter();
  const [clientId, setClientId] = useState(initial);
  const [abonnementId, setAbonnementId] = useState(aboInitial);
  const [lignes, setLignes] = useState([{ description: "", quantite: "1", prixUnitaire: "" }]);
  const [v, setV] = useState({ dateEmission: aujourdhui, delaiPaiement: String(reglages.delaiPaiement), note: "" });
  const client = clients.find((c) => c.id === clientId);
  const abos = abonnements.filter((a) => a.clientId === clientId);
  const [envoyer, setEnvoyer] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function creer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch("/api/abonnements/factures", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, abonnementId: abos.some((a) => a.id === abonnementId) ? abonnementId : null, lignes, ...v, delaiPaiement: Number(v.delaiPaiement), envoyer }),
    });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Erreur.");
    router.push(`/abonnements/factures/${data.id}`);
    router.refresh();
  }

  return (
    <div className="conteneur-page conteneur-formulaire">
      <BandeauSection icone="🧾" titre="Facture ponctuelle" sousTitre="Frais d'installation, formation, heures de travail… en plus des abonnements." />
      <NavAbo actif="/abonnements/factures" />
      <Section titre="Client">
        {clients.length === 0 ? (
          <p style={{ fontSize: 13.5 }}>Aucun client encore. <Link href="/abonnements/clients" style={lien}>Ajoutez un client</Link> d&apos;abord.</p>
        ) : (
          <>
            <Champ label="Client">
              <select value={clientId} onChange={(e) => { setClientId(e.target.value); setAbonnementId(""); }} style={champStyle}>
                <option value="">— Choisir —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </Champ>
            {abos.length > 0 && (
              <Champ label="Rattachée à un abonnement (facultatif)">
                <select value={abonnementId} onChange={(e) => setAbonnementId(e.target.value)} style={champStyle}>
                  <option value="">— Aucun —</option>
                  {abos.map((a) => <option key={a.id} value={a.id}>{a.titre}</option>)}
                </select>
              </Champ>
            )}
          </>
        )}
      </Section>
      <Section titre="Lignes" sousTitre={reglages.taxes ? "Montants avant taxes : la TPS et la TVQ s'ajoutent." : "Sans taxes (petit fournisseur — Réglages)."}>
        <EditeurLignes lignes={lignes} onChange={setLignes} />
      </Section>
      <Section titre="Facture">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
          <Champ label="Date de la facture"><input type="date" value={v.dateEmission} onChange={(e) => setV({ ...v, dateEmission: e.target.value })} style={champStyle} /></Champ>
          <Champ label="Délai de paiement (jours)"><input inputMode="numeric" value={v.delaiPaiement} onChange={(e) => setV({ ...v, delaiPaiement: e.target.value })} style={champStyle} /></Champ>
        </div>
        <Champ label="Note imprimée sur la facture (facultatif)"><textarea value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
        {courriel && client && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={envoyer} onChange={(e) => setEnvoyer(e.target.checked)} /> L&apos;envoyer par courriel au client{client.courriel ? ` (${client.courriel})` : ""}
          </label>
        )}
      </Section>
      <Erreur texte={erreur} />
      <button type="button" onClick={creer} disabled={enCours || !clientId} className="bouton-3d" style={boutonPrincipal}>{enCours ? "…" : "Créer la facture"}</button>
      <div style={{ textAlign: "center", marginTop: 10 }}><BoutonTexte onClick={() => router.back()} couleur="var(--text-muted)">Annuler</BoutonTexte></div>
    </div>
  );
}
