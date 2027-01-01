"use client";

// La lettre d'entente d'un abonnement : la préparer (texte modifiable), la signer
// de notre côté, l'envoyer au client, suivre sa réponse. La copie signée reste au
// dossier. Serveur : lib/abonnements.js.

import { useState } from "react";
import { jourISO } from "@/lib/abonnementsCalculs";
import { C } from "@/lib/abonnementsVisuel";
import CaseSignature from "../../components/CaseSignature";
import { Case, Champ, Icone, Link, Message, Section, copier, dateCourte, dateHeure, envoyer, useAgir } from "../ui";

const STATUTS = { BROUILLON: ["En préparation", C.AMBRE], ENVOYEE: ["Attend la signature", C.BLEU], SIGNEE: ["Signée", C.VERT], REFUSEE: ["Refusée", C.ROUGE], ANNULEE: ["Annulée", C.GRIS] };

export default function Entente({ a, courriel, signataire }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [ouvert, setOuvert] = useState(null); // "signer", "texte" ou "envoi"
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState({ nom: "", courriel: "", message: "" });
  const [lien, setLien] = useState("");
  const e = a.ententes.find((x) => ["BROUILLON", "ENVOYEE", "SIGNEE"].includes(x.statut)) || null, anciennes = a.ententes.filter((x) => x !== e);
  const geste = (action, corps, suite) => agir(action, () => envoyer(`/api/abonnements/ententes/${e.id}`, "POST", { action, ...corps }), suite);

  const preparer = async (contenu) => { if (await agir("preparer", () => envoyer(`/api/abonnements/${a.id}/entente`, "POST", contenu ? { contenu } : {}), contenu ? "Texte de l'entente enregistré." : "Entente préparée d'après la fiche : relis-la, puis envoie-la pour signature.")) setOuvert(null); };
  async function partir(ev) {
    ev.preventDefault();
    const d = await geste("envoyer", envoi, (x) => (x.envoye ? `Lien de signature envoyé à ${x.a}.` : "Lien de signature créé : copie-le pour l'envoyer au client."));
    if (d) { setOuvert(null); setLien(d.lien); }
  }
  const ouvrirEnvoi = () => { setMessage(null); setEnvoi({ nom: e.signataireNom || "", courriel: e.courriel || "", message: "" }); setOuvert("envoi"); };
  const copierLien = async () => { if (await copier(e.lien)) setMessage({ texte: "Lien copié." }); };
  const [nom, couleur] = e ? STATUTS[e.statut] : ["Aucune", C.GRIS];
  const bouton = (action, icone, libelle, onClick, classe = "") => <button key={action} type="button" className={`bon-bouton ${classe}`} disabled={!!occupe} onClick={onClick}><Icone nom={icone} taille={15} />{occupe === action ? "Un instant…" : libelle}</button>;
  const pdf = (id, libelle, version = "") => <a className="bon-bouton" href={`/api/abonnements/ententes/${id}/pdf${version}`} target="_blank" rel="noreferrer"><Icone nom="document" taille={15} />{libelle}</a>;

  return (
    <Section id="entente" icone="crayon" titre="Lettre d'entente" droite={<em className="abo-etat" style={{ "--c": couleur }}>{nom}</em>}>
      <Message m={message} />
      {!e ? (
        <><p className="doux">Le client la signe en ligne, au doigt ou à la souris. Le texte type se règle dans les <Link href="/abonnements/reglages#entente">Réglages</Link>.</p><div className="bon-boutons">{bouton("preparer", "plus", "Préparer l'entente", () => preparer(), "plein grand")}</div></>
      ) : (
        <>
          <ul className="abo-suivi">
            <li><b>Préparée</b><span>{dateHeure(e.creeLe)}</span></li>
            {e.fournisseurSigneLe ? <li><b>Signée de notre côté</b><span>{e.fournisseurNom}, {dateHeure(e.fournisseurSigneLe)}{e.statut === "BROUILLON" && <> (<button type="button" disabled={!!occupe} onClick={() => window.confirm("Retirer ta signature de l'entente ?") && geste("retirerSignature", {}, "Signature retirée.")}>retirer</button>)</>}</span></li> : e.statut === "BROUILLON" && <li className="attend"><b>Ta signature</b><span>Signe avant l&apos;envoi pour qu&apos;elle paraisse dans la case « Le fournisseur »</span></li>}
            {e.demandeLe && <li><b>Envoyée</b><span>{e.signataireNom}{e.courriel && `, ${e.courriel}`}, {dateHeure(e.demandeLe)}</span></li>}
            {e.vuLe && e.statut === "ENVOYEE" && <li><b>Ouverte par le client</b><span>{dateHeure(e.vuLe)}</span></li>}
            {e.reponduLe && e.statut === "SIGNEE" && <li><b>Signée par le client</b><span>{e.nomInscrit}, {dateHeure(e.reponduLe)}</span></li>}
          </ul>
          <div className="bon-boutons">
            {e.statut === "BROUILLON" && (
              <>
                {!e.fournisseurSigneLe && bouton("signer", "crayon", "Signer l'entente", () => { setMessage(null); setOuvert("signer"); }, "plein")}
                {bouton("envoyer", "courriel", "Envoyer pour signature", ouvrirEnvoi, e.fournisseurSigneLe ? "plein" : "")}
                {pdf(e.id, "PDF")}
                {bouton("texte", "liste", "Modifier le texte", () => { setMessage(null); setTexte(e.contenu); setOuvert("texte"); })}
                {bouton("preparer", "echange", "Refaire d'après la fiche", () => preparer())}
              </>
            )}
            {e.statut === "ENVOYEE" && (
              <>
                {courriel && e.courriel && bouton("envoyer", "courriel", "Renvoyer", ouvrirEnvoi, "plein")}
                {e.lien && bouton("copier", "document", "Copier le lien", copierLien)}
                {pdf(e.id, "PDF")}
                {bouton("annuler", "bloque", "Annuler la demande", () => window.confirm("Annuler la demande de signature ? Le lien ne fonctionnera plus.") && geste("annuler", {}, "Demande annulée."), "danger")}
              </>
            )}
            {e.statut === "SIGNEE" && <>{pdf(e.id, "Copie signée")}{pdf(e.id, "Version présentée", "?version=originale")}{bouton("preparer", "plus", "Nouvelle entente", () => window.confirm("Préparer une nouvelle entente (forfait changé) ? Celle-ci reste au dossier.") && preparer())}</>}
          </div>
          {lien && <p className="doux">Lien : <a href={lien} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>{lien}</a></p>}
          {e.statut === "SIGNEE" && e.empreinteSignee && <details><summary>Empreinte de la copie signée</summary><code>{e.empreinteSignee}</code></details>}
        </>
      )}
      {ouvert === "signer" && e?.statut === "BROUILLON" && !e.fournisseurSigneLe && <Signer id={e.id} signataire={signataire} onFini={(ok) => { setOuvert(null); if (ok) setMessage({ texte: "Entente signée de ton côté. Envoie-la maintenant au client." }); }} />}
      {ouvert === "texte" && e && (
        <div className="abo-encadre">
          <h3>Le texte de l&apos;entente</h3>
          {e.fournisseurSigneLe && <p>Changer le texte retire ta signature : il faudra signer de nouveau.</p>}
          <Champ label="Texte"><textarea className="champ" rows={18} value={texte} onChange={(ev) => setTexte(ev.target.value)} /></Champ>
          <div className="bon-boutons"><button type="button" className="bon-bouton plein grand" disabled={!!occupe} onClick={() => preparer(texte)}>{occupe ? "Un instant…" : "Enregistrer le texte"}</button><button type="button" className="bon-bouton grand" onClick={() => setOuvert(null)}>Annuler</button></div>
        </div>
      )}
      {ouvert === "envoi" && e && (
        <form className="abo-encadre" onSubmit={partir}>
          <h3>Envoyer pour signature</h3>
          <div className="abo-champs">
            <Champ label="Qui signe pour le client"><input className="champ" value={envoi.nom} onChange={(ev) => setEnvoi({ ...envoi, nom: ev.target.value })} /></Champ>
            <Champ label="Courriel"><input className="champ" type="email" value={envoi.courriel} onChange={(ev) => setEnvoi({ ...envoi, courriel: ev.target.value })} /></Champ>
            <Champ label="Message (facultatif)" large><textarea className="champ" rows={2} value={envoi.message} onChange={(ev) => setEnvoi({ ...envoi, message: ev.target.value })} /></Champ>
          </div>
          {!courriel && <p>L&apos;envoi de courriel n&apos;est pas configuré : le lien sera créé, à copier et à envoyer toi-même.</p>}
          <div className="bon-boutons"><button type="submit" className="bon-bouton plein grand" disabled={!!occupe}>{occupe ? "Un instant…" : courriel && envoi.courriel ? "Envoyer le lien" : "Créer le lien"}</button><button type="button" className="bon-bouton grand" onClick={() => setOuvert(null)}>Annuler</button></div>
        </form>
      )}
      {anciennes.length > 0 && <details><summary>Ententes précédentes ({anciennes.length})</summary><ul>{anciennes.map((x) => <li key={x.id}><a href={`/api/abonnements/ententes/${x.id}/pdf`} target="_blank" rel="noreferrer">{dateCourte(jourISO(x.creeLe))}</a> : {STATUTS[x.statut][0].toLowerCase()}{x.note && `, ${x.note}`}</li>)}</ul></details>}
    </Section>
  );
}

// Signature enregistrée d'un clic (la même que dans Mon compte), ou tracée ici
function Signer({ id, signataire, onFini }) {
  const { agir, occupe, message } = useAgir();
  const ma = signataire?.maSignature || null;
  const [avecMa, setAvecMa] = useState(!!ma);
  const [nom, setNom] = useState(signataire?.nomDefaut || "");
  const [image, setImage] = useState(null);
  const [retenir, setRetenir] = useState(!ma);
  const [consentement, setConsentement] = useState(false);
  const signer = async () => { if (await agir("signer", () => envoyer(`/api/abonnements/ententes/${id}`, "POST", { action: "signer", nom, consentement, ...(avecMa ? { maSignature: true } : { signature: image, retenir }) }))) onFini(true); };
  return (
    <div className="abo-encadre">
      <h3>Ta signature</h3>
      <Champ label="Qui signe pour l'entreprise"><input className="champ" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} /></Champ>
      {ma && <div className="bascule-abo" role="group" aria-label="Signature">{[[true, "Ma signature enregistrée"], [false, "Signer à la main"]].map(([oui, libelle]) => <button key={libelle} type="button" aria-pressed={avecMa === oui} onClick={() => setAvecMa(oui)}>{libelle}</button>)}</div>}
      {avecMa && ma
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="abo-signature" src={ma.image} alt="Ma signature" />
        : <><div className="abo-signature"><CaseSignature onChange={setImage} /></div><Case coche={retenir} onChange={setRetenir} aide={<>{ma ? "Remplace celle enregistrée. " : ""}Elle se gère dans <Link href="/mon-compte#ma-signature">Mon compte</Link>.</>}>La retenir pour signer d&apos;un clic la prochaine fois</Case></>}
      <Case coche={consentement} onChange={setConsentement}>J&apos;ai lu l&apos;entente et je consens à la signer électroniquement pour l&apos;entreprise</Case>
      <Message m={message?.alerte ? message : null} />
      <div className="bon-boutons"><button type="button" className="bon-bouton plein grand" onClick={signer} disabled={!!occupe || !consentement || (!avecMa && !image)}><Icone nom="crayon" taille={16} />{occupe ? "Un instant…" : "Signer"}</button><button type="button" className="bon-bouton grand" onClick={() => onFini(false)}>Annuler</button></div>
    </div>
  );
}
