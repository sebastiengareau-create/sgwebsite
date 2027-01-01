"use client";

// Les documents des abonnements : l'envoi de PDF de la bibliothèque aux clients,
// et la liste de ce qui a été envoyé à un client, avec la preuve que chaque PDF
// a été produit.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TYPES_ENVOI, empreinteCourte, tailleLisible, trouver } from "@/lib/abonnementsCalculs";
import { Champ, Icone, Link, Refus, dateHeure, envoyer } from "../ui";

const MAX = 30 * 1024 * 1024; // par courriel
const ICONES = { FACTURE: "document", RAPPEL: "horloge", ENTENTE: "crayon", ENTENTE_SIGNEE: "crochet", BIENVENUE: "personne", DOCUMENT: "livre", RECU: "monnaie", TEXTO: "bulle", PRELEVEMENT: "banque" };

// Un seul client (clientFixe) : on choisit les documents ; un document
// (documentFixe) : on choisit les clients
export function EnvoiDocuments({ documents, clients = [], clientFixe = null, documentFixe = null, courriel, onFini }) {
  const router = useRouter();
  const [docs, setDocs] = useState(documentFixe ? [documentFixe] : []);
  const [choisis, setChoisis] = useState(clientFixe ? [clientFixe.id] : []);
  const [a, setA] = useState("");
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [resultat, setResultat] = useState(null);
  const basculer = (liste, mettre, id) => mettre(liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id]);
  const actifs = clients.filter((c) => c.actif), total = documents.filter((d) => docs.includes(d.id)).reduce((t, d) => t + d.taille, 0);

  if (!courriel) return <p>L&apos;envoi de courriel n&apos;est pas configuré pour cette installation.</p>;
  if (!documents.length) return <p>La bibliothèque est vide. <Link href="/abonnements/documents">Ajoute un PDF</Link> d&apos;abord.</p>;

  async function partir() {
    setErreur("");
    setResultat(null);
    setEnCours(true);
    try {
      const d = await envoyer("/api/abonnements/documents/envoyer", "POST", { documentIds: docs, clientIds: choisis, message, a: clientFixe ? a : "" });
      setResultat(d);
      router.refresh();
      if (!d.echecs?.length) onFini?.(d);
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="abo-envoi">
      {!documentFixe && (
        <Champ label="Documents à joindre" groupe><div className="choix">
          {documents.map((d) => <label key={d.id}><input type="checkbox" checked={docs.includes(d.id)} onChange={() => basculer(docs, setDocs, d.id)} /><span>{d.titre}<small>{[tailleLisible(d.taille), d.description].filter(Boolean).join(", ")}</small></span></label>)}
        </div></Champ>
      )}
      {!clientFixe && (
        <Champ label={choisis.length ? `À qui ? ${choisis.length} choisi${choisis.length > 1 ? "s" : ""}` : "À qui ?"} groupe>
          <div className="bon-boutons">
            {actifs.length > 0 && <button type="button" className="bon-bouton" onClick={() => setChoisis(actifs.map((c) => c.id))}>Tous les clients actifs ({actifs.length})</button>}
            {choisis.length > 0 && <button type="button" className="bon-bouton" onClick={() => setChoisis([])}>Aucun</button>}
          </div>
          {clients.length ? <div className="choix clients">{clients.map((c) => <label key={c.id}><input type="checkbox" checked={choisis.includes(c.id)} onChange={() => basculer(choisis, setChoisis, c.id)} /><span>{c.nom}{!c.actif && <small>sans abonnement actif</small>}</span></label>)}</div> : <p>Aucun client encore.</p>}
        </Champ>
      )}
      {clientFixe && <Champ label="Envoyer à"><input className="champ" type="email" value={a} onChange={(e) => setA(e.target.value)} placeholder={clientFixe.courrielDefaut || "courriel@exemple.com"} /></Champ>}
      <Champ label="Message (facultatif, ajouté au courriel)"><textarea className="champ" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} placeholder="Voici la marche à suivre pour tirer le maximum du logiciel." /></Champ>
      {total > MAX && <Refus texte={`Ces documents font ${tailleLisible(total)} ensemble : 30 Mo au plus par courriel.`} />}
      <Refus texte={erreur} />
      {resultat?.envoyes.length > 0 && <p className="fait"><Icone nom="crochet" taille={16} />Envoyé à {resultat.envoyes.map((x) => `${x.nom} (${x.a})`).join(", ")}</p>}
      {resultat?.echecs.map((x) => <Refus key={x.clientId} texte={`${x.nom} : ${x.erreur}`} />)}
      <div className="bon-boutons"><button type="button" className="bon-bouton plein grand" onClick={partir} disabled={enCours || !docs.length || !choisis.length || total > MAX}><Icone nom="courriel" taille={16} />{enCours ? "Envoi…" : `Envoyer${docs.length > 1 ? ` les ${docs.length} documents` : ""}${!clientFixe && choisis.length > 1 ? ` à ${choisis.length} clients` : ""}`}</button></div>
    </div>
  );
}

// La preuve, en mots : un PDF produit par le système, sa taille et son empreinte
function preuve(x) {
  if (x.statut === "ECHEC") return `Non envoyé : ${x.erreur || "refusé par le service de courriel"}`;
  if (x.preuve?.empreinte) return `PDF produit par le système${x.preuve.taille ? `, ${tailleLisible(x.preuve.taille)}` : ""}, empreinte ${empreinteCourte(x.preuve.empreinte)}`;
  if (x.ancien) return x.url ? "Envoyé avant le journal des documents : le PDF s'ouvre tel qu'il est aujourd'hui" : "Envoyé avant le journal des documents : aucune copie du PDF";
  return null;
}

// Les documents envoyés à un client, le plus récent d'abord
export function DocumentsEnvoyes({ items }) {
  const [type, setType] = useState("");
  const [tout, setTout] = useState(false);
  if (!items.length) return <p className="doux">Rien n&apos;a encore été envoyé à ce client.</p>;
  const types = TYPES_ENVOI.filter((t) => items.some((x) => x.type === t.code)), liste = type ? items.filter((x) => x.type === type) : items;
  return (
    <div className="abo-envoyes">
      {types.length > 1 && <div className="puces-abo">{[{ code: "", label: "Tous" }, ...types].map((t) => <button key={t.code} type="button" aria-pressed={type === t.code} onClick={() => setType(t.code)}>{t.label} <b>{t.code ? items.filter((x) => x.type === t.code).length : items.length}</b></button>)}</div>}
      <ul>
        {(tout ? liste : liste.slice(0, 8)).map((x) => (
          <li key={x.cle} className={x.statut === "ECHEC" ? "echec" : undefined}>
            <i><Icone nom={x.statut === "ECHEC" ? "alerte" : ICONES[x.type] || "document"} taille={17} /></i>
            <span><b>{x.titre}</b><small>{[trouver(TYPES_ENVOI, x.type)?.label, `le ${dateHeure(x.date)}`, x.a && `à ${x.a}`, x.envoyePar && `par ${x.envoyePar}`].filter(Boolean).join(", ")}</small>{preuve(x) && <small className="preuve" title={x.preuve?.nomFichier}>{preuve(x)}</small>}</span>
            {x.url && <a className="bon-bouton" href={x.url} target="_blank" rel="noreferrer"><Icone nom="document" taille={15} />PDF</a>}
          </li>
        ))}
      </ul>
      {liste.length > 8 && !tout && <button type="button" className="bon-bouton" onClick={() => setTout(true)}>Voir tout ({liste.length})</button>}
    </div>
  );
}
