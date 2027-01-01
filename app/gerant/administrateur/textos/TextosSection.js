"use client";

// Administrateur → Textos (module Textos automatiques, lib/textosAuto.js) : ce
// qui part tout seul, un essai, les derniers textos. atelier : les envois du
// garage ; sinon memos (Immobilier, Copropriété) et abonnements ; conversations :
// le lien vers la page Textos.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { quandCourt } from "@/lib/notificationsVisuel";
import { numeroLisible } from "@/lib/textos";
import { LIBELLES_TYPES, STATUTS_TEXTO } from "@/lib/textosVisuel";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Page, Rang, RienIci, Tuiles } from "../../../components/CadrePage";
import { Case, Champ, Icone, Link, Section, copier, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import { LIENS_ADMIN } from "../menu";

const VERT = "#2f8f4f", ROUGE = "#c0392b", BLEU = "#2563a8", GRIS = "#7a828e", AMBRE = "#b7791f";
const COULEURS = { ENVOYE: GRIS, LIVRE: VERT, ECHEC: ROUGE, RECU: BLEU };
const HEURES = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

const CHOIX = [
  { cle: "envoiDirect", titre: "Envoyer depuis l'appli", detail: "Les boutons Texto (soumission, inspection, facture, rappels) envoient du numéro de l'atelier, sans ouvrir Messages." },
  { cle: "vehiculePret", titre: "Véhicule prêt", detail: "Part tout seul quand le bon est facturé, une fois par bon. Avec le lien de paiement s'il reste un solde et que le paiement en ligne est actif." },
  { cle: "rappelRdv", titre: "Rappel de rendez-vous", detail: "La veille de chaque rendez-vous confirmé." },
  { cle: "reponses", titre: "Réponses des clients", detail: "Elles arrivent dans la page Textos, avec un avis à l'atelier. Sinon, le client reçoit une réponse automatique avec le numéro de l'atelier." },
];

// Sans atelier (Immobilier, Copropriété) : seul l'envoi depuis l'appli
// compte — les textos des mémos et de « Écrire à tous »
const CHOIX_MEMOS = [
  { cle: "envoiDirect", titre: "Envoyer depuis l'appli", detail: "Les textos des mémos et de « Écrire à tous » partent du numéro de l'entreprise, sans ouvrir Messages." },
];

// Sans atelier, avec les Abonnements : les réponses aux textos de facture
// (ce qui part tout seul se règle dans Abonnements → Réglages)
const CHOIX_ABONNEMENTS = [
  { cle: "reponses", titre: "Réponses des clients", detail: "Elles arrivent dans la page Textos, avec un avis dans la cloche. Sinon, le client reçoit une réponse automatique avec ton numéro. Les textos de facture se règlent dans Abonnements, Réglages." },
];

export default function TextosSection({ numeroEnvoi, adresseEntrant, reglagesInit, journal, mois, nbRefus, atelier = true, memos = !atelier, abonnements = false, conversations = true }) {
  const choix = atelier ? CHOIX : [...(memos ? CHOIX_MEMOS : []), ...(abonnements ? CHOIX_ABONNEMENTS : [])];
  const [reglages, setReglages] = useState(reglagesInit);
  const [vue, setVue] = useState("tous");
  const [essai, setEssai] = useState("");
  const { agir, occupe, message, setMessage } = useAgir();
  const de = (v) => journal.filter((t) => v === "tous" || (v === "recus" ? t.direction === "ENTRANT" : t.statut === "ECHEC")), liste = de(vue), actifs = choix.filter((c) => reglages[c.cle]);

  async function regler(x) {
    const avant = reglages, suivants = { ...reglages, ...x };
    setReglages(suivants);
    const d = await agir("reglages", () => envoyer("/api/administrateur/textos", "PUT", suivants), "Enregistré.");
    setReglages(d ? d.reglages : avant);
  }
  const essayer = (e) => { e.preventDefault(); agir("essai", () => envoyer("/api/administrateur/textos/essai", "POST", { telephone: essai }), (d) => `Texto d'essai envoyé au ${numeroLisible(d.texto.telephone)}.`); };

  const nom = (t) => t.clientNom || numeroLisible(t.telephone);
  const papiers = journal.slice(0, 4).map((t) => ({ id: t.id, href: "#journal", genre: `telephone ${t.direction === "SORTANT" ? "envoye" : "recu"}${t.statut === "ECHEC" ? " echec" : ""}`, nom: nom(t), detail: t.corps, entete: quandCourt(t.creeLe), numero: t.statut === "ECHEC" ? "!" : null, texte: `${nom(t)} : ${t.corps}` }));
  return (
    <Page message={message} menu={<Tuiles nom="Administrateur" actif="/gerant/administrateur/textos" liens={LIENS_ADMIN} />}
      boutons={conversations && <Link className="bouton-bandeau" href="/textos"><Icone nom="bulle" taille={17} /><span>Les conversations</span></Link>}
      bandeau={{ decor: "textos", titre: "Textos automatiques", phrase: `${actifs.length ? `${actifs.length} sur ${choix.length} envois en marche` : "Rien ne part encore tout seul"}${numeroEnvoi ? `, du ${numeroLisible(numeroEnvoi)}` : ""}.`, papiers }}
      cartes={<>
        <CarteBarres icone="courriel" teinte={VERT} titre="Envoyés ce mois-ci" valeur={mois.envoyes} note={`${pluriel(mois.segments, "facturé")} par Twilio, environ`} barres={[]} />
        <CarteBarres icone="telephone" teinte={BLEU} titre="Reçus ce mois-ci" valeur={mois.recus} note="réponses des clients" actif={vue === "recus"} onClick={() => setVue(vue === "recus" ? "tous" : "recus")} barres={[]} />
        <CarteBarres icone="alerte" teinte={mois.echecs ? ROUGE : GRIS} titre="Non livrés" valeur={mois.echecs} note={mois.echecs ? "à joindre autrement" : "tout est parti"} actif={vue === "echecs"} onClick={() => setVue(vue === "echecs" ? "tous" : "echecs")} barres={[]} />
        <CarteBarres icone="bloque" teinte={nbRefus ? AMBRE : GRIS} titre="Ont répondu ARRET" valeur={nbRefus} note="ne reçoivent plus rien" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="envois" icone="reglages" titre="Ce qui part, et ce qui arrive">
            {choix.map((c) => (
              <div key={c.cle} className="adm-envoi">
                <Case coche={!!reglages[c.cle]} disabled={!!occupe} onChange={(x) => regler({ [c.cle]: x })} aide={c.detail}>{c.titre}</Case>
                {c.cle === "rappelRdv" && reglages.rappelRdv && <label className="adm-heure">La veille, dès <select className="champ" value={reglages.heureRappel} disabled={!!occupe} onChange={(e) => regler({ heureRappel: Number(e.target.value) })}>{HEURES.map((h) => <option key={h} value={h}>{h} h</option>)}</select></label>}
              </div>
            ))}
          </Section>
          <Section icone="telephone" titre="Un essai">
            <form onSubmit={essayer}><Champ label="Envoyer un texto d'essai au"><span className="par-adresse"><input className="champ" type="tel" value={essai} onChange={(e) => setEssai(e.target.value)} placeholder="514 555-1234" /><button type="submit" className="bon-bouton plein" disabled={!!occupe || !essai.trim()}>{occupe === "essai" ? "Un instant…" : "Envoyer"}</button></span></Champ></form>
          </Section>
          <Section icone="echange" titre="Recevoir les réponses" sous="Dans Twilio (Phone Numbers, le numéro, Messaging), « A message comes in » pointe vers cette adresse, en HTTP POST.">
            <div className="par-adresse"><input className="champ" readOnly value={adresseEntrant} aria-label="Adresse des réponses" onFocus={(e) => e.target.select()} /><button type="button" className="bon-bouton" onClick={async () => (await copier(adresseEntrant)) && setMessage({ texte: "Adresse copiée." })}>Copier</button></div>
          </Section>
        </div>
        <div id="journal">
          <Liste nom="Derniers textos" vue={vue} onVue={setVue} vues={[["tous", "Derniers", journal.length], ["recus", "Reçus", de("recus").length], ["echecs", "Non livrés", de("echecs").length]]}>
            {liste.map((t) => <Rang key={t.id} icone={t.direction === "ENTRANT" ? "bulle" : "courriel"} couleur={COULEURS[t.statut] || GRIS} titre={nom(t)} sous={t.erreur || t.corps} etat={(STATUTS_TEXTO[t.statut] || STATUTS_TEXTO.ENVOYE).libelle} etatSous={[LIBELLES_TYPES[t.type] || t.type, t.employeNom || (t.direction === "SORTANT" && "tout seul")].filter(Boolean).join(", ")} montantSous={dateHeure(t.creeLe)} />)}
            {!liste.length && <RienIci icone="bulle">Aucun texto ici.</RienIci>}
          </Liste>
        </div>
      </div>
    </Page>
  );
}
