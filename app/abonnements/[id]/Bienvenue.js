"use client";

// Les accès du client à son appli et la lettre de bienvenue : envoyée quand
// l'entente revient signée, si c'est coché, ou tout de suite. Le mot de passe
// n'est jamais réaffiché ; il est effacé dès que la lettre est partie.

import { useState } from "react";
import { MODELE_BIENVENUE, texteBienvenue } from "@/lib/ententeAbonnement";
import { C } from "@/lib/abonnementsVisuel";
import { Case, Champ, Icone, Link, Message, Section, dateHeure, envoyer, useAgir } from "../ui";

export default function Bienvenue({ a, acces, modele, entreprise, courriel }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [v, setV] = useState({ adresse: acces.adresse, utilisateur: acces.utilisateur, motDePasse: "" });
  const [voir, setVoir] = useState(false);
  const [apercu, setApercu] = useState(false);
  const signee = a.ententes.some((e) => e.statut === "SIGNEE"), a_ = a.contactCourriel || a.client.courriel, pret = v.adresse && v.utilisateur && (v.motDePasse || acces.motDePasseInscrit);
  const maj = (cle, x) => { setMessage(null); setV({ ...v, [cle]: x }); };
  const geste = (cle, plus, suite) => agir(cle, () => envoyer(`/api/abonnements/${a.id}/bienvenue`, "POST", { adresse: v.adresse, utilisateur: v.utilisateur, ...(v.motDePasse ? { motDePasse: v.motDePasse } : {}), ...plus }), suite);
  const vider = (d) => d && setV((x) => ({ ...x, motDePasse: "" }));
  const partir = async () => { if (window.confirm(`Envoyer la lettre de bienvenue avec ses accès à ${a_} ?`)) vider(await geste("envoyer", { envoyer: true }, (d) => `Lettre de bienvenue envoyée à ${d.a}. Le mot de passe n'est plus gardé.`)); };
  const lettre = texteBienvenue(modele || MODELE_BIENVENUE, { entreprise, client: a.client, abonnement: a, acces: v, motDePasse: v.motDePasse || (acces.motDePasseInscrit ? "••••••••" : "") });
  return (
    <Section id="bienvenue" icone="cle" titre="Ses accès et la lettre de bienvenue" droite={<em className="abo-etat" style={{ "--c": acces.envoyeeLe ? C.VERT : C.GRIS }}>{acces.envoyeeLe ? "Envoyée" : "Pas envoyée"}</em>}>
      <Message m={message} />
      <p className="doux">{acces.envoyeeLe ? `Envoyée le ${dateHeure(acces.envoyeeLe)} à ${acces.envoyeeA}${acces.envoyeePar ? `, par ${acces.envoyeePar}` : ""}.` : <>Un mot de remerciement avec l&apos;adresse de son appli, son nom d&apos;utilisateur et son mot de passe. Le texte type est dans les <Link href="/abonnements/reglages#bienvenue">Réglages</Link>.</>}</p>
      <div className="abo-champs">
        <Champ label="Adresse de son appli" large><input className="champ" value={v.adresse} onChange={(e) => maj("adresse", e.target.value)} placeholder="https://client.up.railway.app" inputMode="url" autoComplete="off" /></Champ>
        <Champ label="Nom d'utilisateur"><input className="champ" value={v.utilisateur} onChange={(e) => maj("utilisateur", e.target.value)} autoComplete="off" autoCapitalize="none" /></Champ>
        <Champ label={acces.motDePasseInscrit ? "Mot de passe (inscrit)" : "Mot de passe"} groupe><div className="avec-bouton"><input className="champ" aria-label="Mot de passe" type={voir ? "text" : "password"} value={v.motDePasse} onChange={(e) => maj("motDePasse", e.target.value)} placeholder={acces.motDePasseInscrit ? "À retaper pour le changer" : acces.envoyeeLe ? "Effacé après l'envoi" : ""} autoComplete="new-password" autoCapitalize="none" /><button type="button" className="bon-bouton" onClick={() => setVoir(!voir)} aria-label={voir ? "Cacher le mot de passe" : "Afficher le mot de passe"}><Icone nom={voir ? "oeilBarre" : "oeil"} taille={17} /></button></div></Champ>
      </div>
      <Case coche={acces.envoiAuto} disabled={!!occupe || !!acces.envoyeeLe} onChange={(envoiAuto) => geste("auto", { envoiAuto }, envoiAuto ? "La lettre partira quand l'entente reviendra signée." : "Envoi automatique retiré.")}
        aide={acces.envoyeeLe ? "Déjà envoyée." : signee ? "L'entente est déjà signée : envoie la lettre maintenant." : !pret ? "Inscris d'abord l'adresse, le nom d'utilisateur et le mot de passe, sinon elle ne pourra pas partir." : `Elle partira toute seule à ${a_ || "(aucun courriel)"}, juste après la signature.`}>L&apos;envoyer quand l&apos;entente revient signée</Case>
      <div className="bon-boutons">
        <button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={async () => vider(await geste("acces", {}, "Accès enregistrés."))}>{occupe === "acces" ? "Un instant…" : "Enregistrer les accès"}</button>
        {courriel && a_ && <button type="button" className="bon-bouton" disabled={!!occupe || !pret} onClick={partir}><Icone nom="courriel" taille={15} />{occupe === "envoyer" ? "Envoi…" : acces.envoyeeLe ? "Renvoyer la lettre" : "Envoyer la lettre"}</button>}
        <button type="button" className="bon-bouton" aria-expanded={apercu} onClick={() => setApercu(!apercu)}><Icone nom="oeil" taille={15} />{apercu ? "Cacher la lettre" : "Voir la lettre"}</button>
      </div>
      {!courriel ? <p className="doux">L&apos;envoi de courriel n&apos;est pas configuré pour cette installation.</p> : !a_ && <p className="doux">Aucun courriel pour ce client : ajoute celui de facturation ou celui de sa fiche.</p>}
      {apercu && <div className="abo-encadre"><p>À {a_ || "(aucun courriel)"}</p><h3>{lettre.sujet}</h3><div className="abo-lettre">{lettre.corps}</div></div>}
      <p className="doux">Le mot de passe est gardé chiffré, jamais réaffiché, et effacé dès que la lettre est partie.</p>
    </Section>
  );
}
