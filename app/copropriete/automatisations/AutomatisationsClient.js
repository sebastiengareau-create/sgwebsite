"use client";

// Copropriété → Automatisations : ce que l'appli fait toute seule une fois
// par jour (lib/coproprieteAuto.js), chacune activée à part, et le délai et
// la mention de l'avis de retard (aussi pour l'avis envoyé à la main).

import { useState } from "react";
import Link from "next/link";
import BandeauCopro from "@/app/copropriete/BandeauCopro";
import { TEINTES, BoutonContour } from "../../components/StyleSection";
import { Panneau, Interrupteur } from "../../immobilier/ui";
import { JOURS_RETARD_GRAVE } from "@/lib/coproprieteCalculs";
import { NavCopro, Retour, useApi, Erreur, champStyle } from "../ui";

const dateHeure = (d) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(d));
const lien = { color: "var(--accent)" };
const liste = { fontSize: 13, margin: "0 0 0 18px", padding: 0, lineHeight: 1.65, color: "var(--text)" };
const note = { fontSize: 12.5, color: "var(--text-muted)", margin: "10px 0 0" };
const boutonEnregistrer = { padding: "7px 12px", borderRadius: 10, fontSize: 13, fontWeight: 700 };
const s = (n) => (n > 1 ? "s" : "");

export default function AutomatisationsClient({ reglages, dernier, courriel, notifications, children }) {
  const { appeler, enCours, erreur } = useApi();
  const [jours, setJours] = useState(String(reglages.joursRappel));
  const [delai, setDelai] = useState(String(reglages.delaiPaiement));
  const [mention, setMention] = useState(reglages.mentionAvis);
  const [resultat, setResultat] = useState(dernier);
  const url = "/api/copropriete/automatisations";
  const basculer = (cle) => appeler(url, "POST", { [cle]: !reglages[cle] });
  const avisModifie = Number(delai) !== reglages.delaiPaiement || mention.trim() !== reglages.mentionAvis;

  async function verifier() {
    const data = await appeler(url, "POST", { verifier: true });
    if (data?.resultat) setResultat(data.resultat);
  }

  return (
    <div className="conteneur-page conteneur-formulaire">
      <Retour href="/copropriete">Tableau de bord</Retour>
      <BandeauCopro icone="⚙️" titre="Automatisations" sousTitre="Ce que l'appli fait toute seule pour le syndicat, une fois par jour : cotisations, avis de retard et avis aux gestionnaires." />
      <NavCopro actif="/copropriete/automatisations" />
      <Erreur texte={erreur} />

      <Panneau
        icone="calendrier" teinte={TEINTES.bleu} titre="Générer les cotisations le 1er du mois"
        sousTitre={reglages.cotisationsAuto ? "Actif" : "Inactif — les cotisations se génèrent à la main dans Charges → Cotisations"}
        droite={<Interrupteur actif={reglages.cotisationsAuto} libelle="Générer les cotisations toutes seules" onClick={() => basculer("cotisationsAuto")} disabled={enCours} />}
      >
        <ul style={liste}>
          <li>Le 1er de chaque mois, au matin, chaque unité reçoit sa cotisation selon le budget de son bâtiment et sa quote-part, avec les frais de ses stationnements et rangements.</li>
          <li>Une seule fois par mois : une cotisation que tu retires à la main n'est pas remise le lendemain.</li>
          <li>Un bâtiment sans budget pour le mois est sauté, puis repris tout seul le jour où son budget est adopté (<Link href="/copropriete/finances" style={lien}>Charges → Budget</Link>).</li>
        </ul>
      </Panneau>

      <Panneau
        icone="courriel" teinte={TEINTES.ambre} titre="Avis de retard aux copropriétaires"
        sousTitre={!courriel ? "L'envoi de courriel n'est pas configuré pour cette installation" : reglages.rappelRetard ? `Actif — ${reglages.joursRappel} jour${s(reglages.joursRappel)} après l'échéance` : "Inactif — l'avis s'envoie à la main"}
        droite={<Interrupteur actif={reglages.rappelRetard} libelle="Envoyer les avis de retard tout seuls" onClick={() => basculer("rappelRetard")} disabled={enCours || (!courriel && !reglages.rappelRetard)} />}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, marginBottom: 10 }}>
          <span>Envoyer l'avis</span>
          <input type="number" min={1} max={90} value={jours} onChange={(e) => setJours(e.target.value)} aria-label="Jours après l'échéance" style={{ ...champStyle, width: 70, marginBottom: 0 }} />
          <span>jours après l'échéance de la cotisation impayée</span>
          {Number(jours) !== reglages.joursRappel && (
            <button type="button" onClick={() => appeler(url, "POST", { joursRappel: jours })} disabled={enCours} className="bouton-3d" style={boutonEnregistrer}>{enCours ? "…" : "Enregistrer"}</button>
          )}
        </div>
        <ul style={liste}>
          <li>Les propriétaires de l'unité reçoivent par courriel l'avis de retard en PDF : les montants échus impayés, le total et le délai pour payer.</li>
          <li>Un seul avis par retard : rien de plus tant que la plus ancienne cotisation impayée reste la même. Un avis envoyé à la main compte aussi.</li>
          <li>Chaque avis est rangé dans les documents de l'unité, visible au portail du copropriétaire, comme preuve d'envoi.</li>
          <li>Une unité dont aucun propriétaire n'a de courriel n'est pas relancée : elle paraît dans le résumé ci-dessous.</li>
        </ul>

        <div style={{ borderTop: "1px solid var(--border)", marginTop: 14, paddingTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}>Contenu de l'avis — aussi pour l'avis envoyé à la main</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, marginBottom: 10 }}>
            <span>Payer d'ici</span>
            <input type="number" min={1} max={60} value={delai} onChange={(e) => setDelai(e.target.value)} aria-label="Délai de paiement en jours" style={{ ...champStyle, width: 70, marginBottom: 0 }} />
            <span>jours après l'avis</span>
          </div>
          <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 4 }} htmlFor="mention-avis">Mention ajoutée à l'avis (facultatif)</label>
          <textarea
            id="mention-avis" value={mention} onChange={(e) => setMention(e.target.value)} rows={3} maxLength={600}
            placeholder="Ex. : Selon le règlement de l'immeuble, des intérêts de 5 % par année courent sur les montants en retard."
            style={{ ...champStyle, resize: "vertical", marginBottom: 8 }}
          />
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {avisModifie && <button type="button" onClick={() => appeler(url, "POST", { delaiPaiement: delai, mentionAvis: mention })} disabled={enCours} className="bouton-3d" style={boutonEnregistrer}>{enCours ? "…" : "Enregistrer"}</button>}
            <span style={{ ...note, margin: 0 }}>L'avis se voit et s'envoie depuis <Link href="/copropriete/finances?onglet=SOLDES" style={lien}>Charges → Comptes à recevoir</Link> ou la fiche de l'unité.</span>
          </div>
        </div>
      </Panneau>

      <Panneau
        icone="cloche" teinte={TEINTES.vert} titre="M'aviser de ce qui demande une action"
        sousTitre={!notifications ? "Le module Notifications est désactivé (Administrateur → Modules)" : reglages.avisGestion ? "Actif — dans la cloche 🔔 et sur le téléphone" : "Inactif"}
        droite={<Interrupteur actif={reglages.avisGestion} libelle="Aviser les gestionnaires" onClick={() => basculer("avisGestion")} disabled={enCours} />}
      >
        <p style={{ fontSize: 13, margin: "0 0 6px" }}>Un avis par jour au plus, et chaque situation une seule fois :</p>
        <ul style={liste}>
          <li>une unité est en retard de plus de {JOURS_RETARD_GRAVE} jours ;</li>
          <li>aucun budget adopté ne couvre le mois pour un bâtiment ;</li>
          <li>un entretien préventif ou une inspection obligatoire est en retard ou arrive dans 14 jours ;</li>
          <li>et ce que les automatisations ont fait : cotisations générées, avis de retard envoyés.</li>
        </ul>
        <p style={note}>Qui le reçoit : <Link href="/notifications" style={lien}>Notifications → Qui reçoit quoi</Link> (gérant et niveau 4 au départ).</p>
      </Panneau>

      <Panneau
        icone="horloge" teinte={TEINTES.neutre} titre="Dernière vérification"
        sousTitre={resultat?.le ? `${dateHeure(resultat.le)}${resultat.forcer ? " (lancée à la main)" : ""}` : "Pas encore faite"}
      >
        {resultat?.lignes?.length > 0 ? (
          <ul style={liste}>{resultat.lignes.map((l) => <li key={l}>{l}</li>)}</ul>
        ) : (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>La vérification se fait toute seule chaque jour, entre 8 h et 18 h.</p>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
          <BoutonContour onClick={verifier} icone="echange">{enCours ? "Vérification…" : "Vérifier maintenant"}</BoutonContour>
          <span style={{ ...note, margin: 0, flex: "1 1 220px" }}>Fait tout de suite la vérification du jour ; rien n'est fait deux fois (cotisations, avis déjà faits restent faits).</span>
        </div>
      </Panneau>
      {children}
    </div>
  );
}
