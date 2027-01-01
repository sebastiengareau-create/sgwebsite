"use client";

// Réinitialisation : repartir à zéro, avec ou sans les Paramètres et les
// employés. Une phrase à écrire, puis deux confirmations.

import { useState } from "react";
import { Page, Tuiles } from "../../../components/CadrePage";
import { Champ, Icone, Link, Message, Section, envoyer, useAgir } from "../../../components/PiecesPage";
import { LIENS_ADMIN } from "../menu";

const CHOIX = [
  { id: "donnees", icone: "document", titre: "Effacer les données", phrase: "EFFACER DONNEES", tout: false, part: "Bons, factures, clients, paie, comptabilité, fournisseurs, dépenses, immobilisations.", reste: "Les Paramètres et les comptes des employés." },
  { id: "tout", icone: "poubelle", titre: "Tout effacer", phrase: "EFFACER TOUT", tout: true, part: "Tout, y compris les Paramètres et les employés, comme une nouvelle installation.", reste: "Ton compte développeur, qui n'est pas lié à un employé." },
];

export default function ReinitialisationClient() {
  return (
    <Page menu={<Tuiles nom="Administrateur" actif="/gerant/administrateur/reinitialisation" liens={LIENS_ADMIN} />}
      boutons={<Link className="bouton-bandeau" href="/gerant/administrateur/sauvegarde"><Icone nom="boite" taille={17} /><span>Sauvegarder d&apos;abord</span></Link>}
      bandeau={{ decor: "reglages", titre: "Réinitialisation", phrase: "Efface des données réelles, sans retour possible. Télécharge une sauvegarde avant.", papiers: CHOIX.map((c) => ({ id: c.id, genre: "tablette", href: `#${c.id}`, nom: c.titre, detail: c.tout ? "Paramètres compris" : "Paramètres gardés", tampon: "Sans retour", couleur: "#b3261e", texte: c.titre })) }}>
      <div className="abo-colonnes adm-egales">{CHOIX.map((c) => <div key={c.id}><Effacer c={c} /></div>)}</div>
    </Page>
  );
}

function Effacer({ c }) {
  const [phrase, setPhrase] = useState("");
  const { agir, occupe, message } = useAgir();
  async function effacer() {
    if (!window.confirm("Dernière confirmation : cette action efface des données réelles et est irréversible. Continuer ?")) return;
    if (!window.confirm("Vraiment sûr ? Il n'y a pas de retour en arrière après ça.")) return;
    if (await agir("effacer", () => envoyer("/api/administrateur/reinitialisation", "POST", { confirmation: phrase, inclureConfiguration: c.tout }), "C'est effacé.")) setPhrase("");
  }
  return (
    <Section id={c.id} icone={c.icone} titre={c.titre}>
      <Message m={message} />
      <dl><div><dt>Disparaît</dt><dd>{c.part}</dd></div><div><dt>Reste</dt><dd>{c.reste}</dd></div></dl>
      <Champ label={`Écris ${c.phrase} pour confirmer`}><input className="champ" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder={c.phrase} /></Champ>
      <div className="bon-boutons"><button type="button" className="bon-bouton adm-danger" disabled={phrase !== c.phrase || !!occupe} onClick={effacer}>{occupe ? "Un instant…" : c.titre}</button></div>
    </Section>
  );
}
