"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import { FREQUENCES, periodeAFacturer, debutPeriodeCourante, lignesPeriode, argent, libellePeriode, jourValide, MOIS_AVANCE_MAX } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, ChampsFormulaire, valeursDe, champsAdresse, Champ, champStyle, Erreur, EditeurLignes, BoutonTexte, boutonPrincipal, lireLignes, dateCourte } from "../ui";

const CHAMPS_CLIENT = [
  { nom: "nom", label: "Nom de l'entreprise ou du client", pleineLargeur: true, groupe: "Nouveau client" },
  { nom: "courriel", label: "Courriel", typeHtml: "email" },
  { nom: "telephone", label: "Téléphone", typeHtml: "tel" },
  ...champsAdresse(),
];

export default function NouvelAbonnementClient({ clients, reglages, aujourdhui, clientId: initialClient }) {
  const router = useRouter();
  const [nouveau, setNouveau] = useState(clients.length === 0);
  const [clientId, setClientId] = useState(initialClient);
  const [client, setClient] = useState(() => valeursDe(null, CHAMPS_CLIENT));
  const [v, setV] = useState({
    titre: "Forfait mensuel", contactNom: "", contactCourriel: "", contactTelephone: "", frequence: "MENSUEL", jourFacturation: String(reglages.jourFacturation),
    dateDebut: aujourdhui, proratiser: true, delaiPaiement: String(reglages.delaiPaiement), note: "", notesInternes: "", dejaEnService: false, prochaineFacturation: "",
    nouveauContrat: false, moisAvance: "3",
  });
  const [lignes, setLignes] = useState([{ description: "", quantite: "1", prixUnitaire: "" }]);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const maj = (nom, valeur) => setV((x) => ({ ...x, [nom]: valeur }));
  const majClient = (nom, valeur) => setClient((x) => ({ ...x, [nom]: valeur }));

  // Aperçu de la première facture
  const avance = v.nouveauContrat && v.frequence === "MENSUEL" && !v.dejaEnService;
  const abo = { frequence: v.frequence, jourFacturation: Number(v.jourFacturation), proratiser: v.proratiser, dateDebut: v.dateDebut, moisAvance: avance ? Number(v.moisAvance) : 0 };
  const passe = jourValide(v.dateDebut) && v.dateDebut < aujourdhui;
  const premiere = v.dejaEnService && jourValide(v.prochaineFacturation) ? v.prochaineFacturation : jourValide(v.dateDebut) ? v.dateDebut : null;
  let apercu = null;
  if (premiere) {
    const p = periodeAFacturer(premiere, abo);
    const l = lignesPeriode(lireLignes(lignes), p);
    apercu = { periode: libellePeriode(p.debut, p.fin), montant: l.reduce((s, x) => s + x.montant, 0), partielle: p.facteur < 0.99999, prochaine: p.prochaine, mois: p.mois || 0 };
  }

  function basculerDejaEnService(oui) {
    setV((x) => ({ ...x, dejaEnService: oui, prochaineFacturation: oui ? debutPeriodeCourante({ ...abo }, aujourdhui) : "" }));
  }

  async function enregistrer() {
    setErreur("");
    setEnCours(true);
    const corps = {
      ...(nouveau ? { nouveauClient: client } : { clientId }),
      titre: v.titre, contactNom: v.contactNom, contactCourriel: v.contactCourriel, contactTelephone: v.contactTelephone, frequence: v.frequence, jourFacturation: Number(v.jourFacturation),
      dateDebut: v.dateDebut, proratiser: v.proratiser, delaiPaiement: Number(v.delaiPaiement), note: v.note, notesInternes: v.notesInternes,
      moisAvance: avance ? Number(v.moisAvance) : 0, lignes, ...(v.dejaEnService && v.prochaineFacturation ? { prochaineFacturation: v.prochaineFacturation } : {}),
    };
    const res = await fetch("/api/abonnements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Erreur.");
    router.push(`/abonnements/${data.id}`);
    router.refresh();
  }

  const jours = Array.from({ length: 28 }, (_, i) => i + 1);
  return (
    <div className="conteneur-page conteneur-formulaire">
      <BandeauSection icone="🔁" titre="Nouvel abonnement" sousTitre="Le client, son forfait ligne par ligne et quand le facturer." />
      <NavAbo actif="/abonnements" />

      <Section titre="Client">
        {clients.length > 0 && (
          <div style={{ display: "flex", gap: 14, marginBottom: 10, fontSize: 13.5 }}>
            <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="radio" checked={!nouveau} onChange={() => setNouveau(false)} /> Client existant</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}><input type="radio" checked={nouveau} onChange={() => setNouveau(true)} /> Nouveau client</label>
          </div>
        )}
        {nouveau ? (
          <ChampsFormulaire champs={CHAMPS_CLIENT} valeurs={client} maj={majClient} />
        ) : (
          <Champ label="Client">
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} style={champStyle}>
              <option value="">— Choisir —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.courriel ? ` (${c.courriel})` : ""}</option>)}
            </select>
          </Champ>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
          <Champ label="Personne-ressource (signe l'entente)"><input value={v.contactNom} onChange={(e) => maj("contactNom", e.target.value)} style={champStyle} /></Champ>
          <Champ label="Courriel de facturation (sinon celui du client)"><input type="email" value={v.contactCourriel} onChange={(e) => maj("contactCourriel", e.target.value)} style={champStyle} /></Champ>
          <Champ label="Cellulaire pour les textos (sinon celui du client)"><input type="tel" inputMode="tel" value={v.contactTelephone} onChange={(e) => maj("contactTelephone", e.target.value)} placeholder="514 555-1234" style={champStyle} /></Champ>
        </div>
      </Section>

      <Section titre="Forfait" sousTitre="Une ligne par élément : forfait de base, options, utilisateurs supplémentaires… Montants avant taxes, par période.">
        <Champ label="Titre de l'abonnement"><input value={v.titre} onChange={(e) => maj("titre", e.target.value)} placeholder="Forfait kontrolshop — gestion de garage" style={champStyle} /></Champ>
        <EditeurLignes lignes={lignes} onChange={setLignes} suffixe={v.frequence === "ANNUEL" ? "par année" : "par mois"} />
      </Section>

      <Section titre="Facturation">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
          <Champ label="Fréquence">
            <select value={v.frequence} onChange={(e) => maj("frequence", e.target.value)} style={champStyle}>
              {FREQUENCES.map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
            </select>
          </Champ>
          {v.frequence === "MENSUEL" && (
            <Champ label="Jour de facturation">
              <select value={v.jourFacturation} onChange={(e) => maj("jourFacturation", e.target.value)} style={champStyle}>
                {jours.map((j) => <option key={j} value={j}>{j === 1 ? "Le 1er du mois" : `Le ${j} du mois`}</option>)}
              </select>
            </Champ>
          )}
          <Champ label="Début du service"><input type="date" value={v.dateDebut} onChange={(e) => maj("dateDebut", e.target.value)} style={champStyle} /></Champ>
          <Champ label="Délai de paiement (jours)"><input inputMode="numeric" value={v.delaiPaiement} onChange={(e) => maj("delaiPaiement", e.target.value)} style={champStyle} /></Champ>
        </div>
        {v.frequence === "MENSUEL" && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 8, cursor: "pointer" }}>
            <input type="checkbox" checked={v.proratiser} onChange={(e) => maj("proratiser", e.target.checked)} />
            Première période au prorata des jours si le service commence un autre jour que le jour de facturation
          </label>
        )}
        {passe && (
          <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, marginBottom: 8 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" checked={v.dejaEnService} onChange={(e) => basculerDejaEnService(e.target.checked)} />
              Client déjà en service : les périodes passées ont été facturées ailleurs
            </label>
            {v.dejaEnService && (
              <Champ label="Première période à facturer ici, à partir du">
                <input type="date" value={v.prochaineFacturation} min={v.dateDebut} onChange={(e) => maj("prochaineFacturation", e.target.value)} style={{ ...champStyle, marginTop: 8 }} />
              </Champ>
            )}
            {!v.dejaEnService && <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 0" }}>Sinon, chaque période depuis le début du service sera facturée.</p>}
          </div>
        )}
        {v.frequence === "MENSUEL" && !v.dejaEnService && (
          <ChoixNouveauContrat v={v} maj={maj} />
        )}
        {apercu && apercu.montant > 0 && (
          <p style={{ fontSize: 13, margin: "4px 0 0" }}>
            Première facture : <strong>{argent(apercu.montant)}</strong> pour le {apercu.periode}{apercu.mois ? ` (${apercu.mois} mois payés d'avance)` : apercu.partielle ? " (au prorata)" : ""}, puis la suivante le {dateCourte(apercu.prochaine)}{apercu.mois ? `, au ${apercu.mois + 1}e mois` : ""}.
            {reglages.taxes ? " Taxes en sus." : " Sans taxes (petit fournisseur — Réglages)."}
          </p>
        )}
      </Section>

      <Section titre="Notes">
        <Champ label="Note imprimée sur chaque facture (facultatif)"><textarea value={v.note} onChange={(e) => maj("note", e.target.value)} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
        <Champ label="Notes internes (jamais montrées au client)"><textarea value={v.notesInternes} onChange={(e) => maj("notesInternes", e.target.value)} rows={2} style={{ ...champStyle, resize: "vertical" }} /></Champ>
      </Section>

      <Erreur texte={erreur} />
      <button type="button" onClick={enregistrer} disabled={enCours} className="bouton-3d" style={boutonPrincipal}>{enCours ? "…" : "Créer l'abonnement"}</button>
      <div style={{ textAlign: "center", marginTop: 10 }}><BoutonTexte onClick={() => router.back()} couleur="var(--text-muted)">Annuler</BoutonTexte></div>
    </div>
  );
}

// Nouveau contrat : les N premiers mois payés d'avance sur la première
// facture, pour défrayer les coûts de création (mentionné dans l'entente)
export function ChoixNouveauContrat({ v, maj, desactive = false }) {
  return (
    <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, marginBottom: 8 }}>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: desactive ? "default" : "pointer", flexWrap: "wrap" }}>
        <input type="checkbox" checked={v.nouveauContrat} disabled={desactive} onChange={(e) => maj("nouveauContrat", e.target.checked)} />
        Nouveau contrat : les
        <select value={v.moisAvance} disabled={desactive || !v.nouveauContrat} onChange={(e) => maj("moisAvance", e.target.value)} style={{ ...champStyle, width: "auto", marginBottom: 0, padding: "4px 8px" }}>
          {Array.from({ length: MOIS_AVANCE_MAX - 1 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        premiers mois payés d&apos;avance
      </label>
      <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 0" }}>
        Pour défrayer les coûts de création : la première facture couvre ces mois, puis la facturation reprend au mois suivant. L&apos;entente à signer le mentionne.
      </p>
    </div>
  );
}
