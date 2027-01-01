"use client";

// Sauvegarde : tout télécharger dans un fichier, la recevoir chaque jour par
// courriel, ou remettre les données d'un fichier (lib/sauvegarde.js,
// lib/planificateurSauvegarde.js).

import { useRef, useState } from "react";
import { nombre } from "@/lib/format";
import CarteBarres from "../../../components/CarteBarres";
import { Page, Tuiles } from "../../../components/CadrePage";
import { Champ, Icone, Message, Section, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";

const VERT = "#2f8f4f", ROUGE = "#c0392b", BLEU = "#2563a8", GRIS = "#7a828e", AMBRE = "#b7791f";
const URL_AUTO = "/api/administrateur/sauvegarde-auto";

// Le fichier choisi : .json, ou .json.gz (celui reçu par courriel, compressé)
async function lireFichier(fichier) {
  const debut = new Uint8Array(await fichier.slice(0, 2).arrayBuffer());
  return debut[0] === 0x1f && debut[1] === 0x8b ? new Response(fichier.stream().pipeThrough(new DecompressionStream("gzip"))).text() : fichier.text();
}

// dernierInit : { le, ok, message }, le dernier envoi automatique
export default function SauvegardeClient({ courrielInit, dernierInit, liens }) {
  const [enregistre, setEnregistre] = useState(courrielInit.trim());
  const [courriel, setCourriel] = useState(courrielInit);
  const [dernier, setDernier] = useState(dernierInit);
  const { agir, occupe, message } = useAgir();

  const telecharger = () => agir("copie", async () => {
    const res = await fetch("/api/sauvegarde/exporter").catch(() => null);
    if (!res?.ok) throw new Error("Le fichier n'a pas pu être préparé. Réessaie, de préférence sur un ordinateur.");
    const blob = await res.blob(), url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = `sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    // Libéré plus tard : Safari (iPhone) annule le téléchargement si le lien disparaît tout de suite
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { taille: blob.size / 1048576 };
  }, (d) => `Sauvegarde téléchargée (${nombre(d.taille, 1)} Mo).`);

  async function regler() {
    const d = await agir("courriel", () => envoyer(URL_AUTO, "PATCH", { courriel }), (x) => (x.courriel ? `La sauvegarde du jour ira à ${x.courriel}.` : "Plus de sauvegarde automatique."));
    if (d) { setCourriel(d.courriel); setEnregistre(d.courriel); }
  }
  async function envoyerMaintenant() {
    const d = await agir("envoi", async () => { const x = await envoyer(URL_AUTO, "POST"); if (x.ok === false) { setDernier(x); throw new Error(x.message); } return x; }, "Sauvegarde envoyée par courriel.");
    if (d) setDernier(d);
  }

  const manque = !enregistre, rate = dernier && !dernier.ok;
  const tablette = (id, nom, detail, tampon, oui) => ({ id, genre: "tablette", href: `#${id}`, nom, detail, tampon, couleur: oui ? "#1f7a3d" : "#a05f00", texte: `${nom} : ${detail}` });
  const papiers = [
    tablette("auto", "Chaque jour", enregistre || "aucun courriel", manque ? "Inactive" : rate ? "Non envoyée" : "Active", !manque && !rate),
    tablette("copie", "Ta copie", "tout, avec les photos", "Un fichier", true),
  ];
  return (
    <Page message={message} menu={<Tuiles nom="Configuration" actif="/gerant/administrateur/sauvegarde" liens={liens} />}
      boutons={<button type="button" className="bouton-bandeau" disabled={!!occupe} onClick={telecharger}><Icone nom="boite" taille={17} /><span>{occupe === "copie" ? "Préparation…" : "Télécharger"}</span></button>}
      bandeau={{ decor: "reglages", titre: "Sauvegarde", papiers, phrase: rate ? "La dernière sauvegarde automatique n'est pas partie : télécharge une copie et vérifie le courriel." : manque ? "Aucune sauvegarde automatique : inscris un courriel pour en recevoir une chaque jour." : `Une copie de tes données part chaque jour à ${enregistre}.` }}
      cartes={<>
        <CarteBarres icone="horloge" teinte={manque ? AMBRE : VERT} titre="Chaque jour" valeur={manque ? "Inactive" : "Active"} note={enregistre || "aucun courriel inscrit"} href="#auto" barres={[]} />
        <CarteBarres icone={rate ? "alerte" : "crochet"} teinte={!dernier ? GRIS : rate ? ROUGE : VERT} titre="Dernier envoi" valeur={!dernier ? "Aucun" : rate ? "Échoué" : "Réussi"} note={dernier ? dateHeure(dernier.le) : "par courriel"} href="#auto" barres={[]} />
        <CarteBarres icone="boite" teinte={BLEU} titre="Ta copie" valeur="Un fichier" note="tout, photos comprises" href="#copie" barres={[]} />
        <CarteBarres icone="echange" teinte={GRIS} titre="Restaurer" valeur="D'un fichier" note="remplace toutes les données" href="#restaurer" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="auto" icone="horloge" titre="Chaque jour, par courriel" sous="Toutes les données, sauf les photos des bons, trop lourdes pour un courriel. Vide : aucune sauvegarde automatique.">
            <Champ label="Envoyer à"><span className="par-adresse"><input className="champ" type="email" value={courriel} onChange={(e) => setCourriel(e.target.value)} placeholder="courriel@exemple.com" /><button type="button" className="bon-bouton plein" disabled={!!occupe || courriel.trim() === enregistre} onClick={regler}>{occupe === "courriel" ? "Un instant…" : "Enregistrer"}</button></span></Champ>
            {enregistre && dernier && <p className="abo-avis" style={{ "--c": rate ? ROUGE : VERT }}><Icone nom={rate ? "alerte" : "crochet"} taille={17} /><span>{dateHeure(dernier.le)} : {dernier.message}</span></p>}
            {enregistre && <div className="bon-boutons"><button type="button" className="bon-bouton" disabled={!!occupe} onClick={envoyerMaintenant}>{occupe === "envoi" ? "Envoi, environ une minute…" : "Envoyer maintenant"}</button></div>}
          </Section>
          <Section id="copie" icone="boite" titre="Ta copie complète" sous="Clients, bons, factures, comptabilité et photos dans un fichier, à garder où tu veux. À faire avant tout gros changement.">
            <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={telecharger}>{occupe === "copie" ? "Préparation, quelques minutes…" : "Télécharger la sauvegarde"}</button></div>
          </Section>
        </div>
        <div><Restaurer /></div>
      </div>
    </Page>
  );
}

// Remplacer toutes les données par celles d'un fichier : un mot à écrire, puis
// deux confirmations
function Restaurer() {
  const [fichier, setFichier] = useState(null);
  const [mot, setMot] = useState("");
  const champ = useRef(null);
  const { agir, occupe, message } = useAgir();
  async function restaurer() {
    if (!window.confirm("Dernière confirmation : toutes les données actuelles seront effacées et remplacées par celles du fichier. Continuer ?")) return;
    if (!window.confirm("Vraiment sûr ? Il n'y a pas de retour en arrière après ça.")) return;
    const d = await agir("restaurer", async () => {
      const donnees = await lireFichier(fichier).then(JSON.parse).catch(() => { throw new Error("Ce fichier n'est pas une sauvegarde, ou il est abîmé."); });
      return envoyer("/api/sauvegarde/importer", "POST", { donnees, confirmation: "RESTAURER" });
    }, "Les données du fichier sont en place.");
    if (d) { setFichier(null); setMot(""); if (champ.current) champ.current.value = ""; }
  }
  return (
    <Section id="restaurer" icone="alerte" titre="Restaurer un fichier" sous="Efface toutes les données actuelles et met celles du fichier à la place. Seulement après une perte, ou pour déménager vers une nouvelle installation.">
      <Message m={message} />
      <Champ label="Fichier de sauvegarde"><input ref={champ} className="champ" type="file" accept=".json,.gz,application/json,application/gzip" onChange={(e) => setFichier(e.target.files?.[0] || null)} /></Champ>
      {fichier && <Champ label="Écris RESTAURER pour confirmer"><input className="champ" value={mot} onChange={(e) => setMot(e.target.value)} placeholder="RESTAURER" /></Champ>}
      <div className="bon-boutons"><button type="button" className="bon-bouton adm-danger" disabled={!fichier || mot !== "RESTAURER" || !!occupe} onClick={restaurer}>{occupe ? "Restauration…" : "Restaurer ce fichier"}</button></div>
    </Section>
  );
}
