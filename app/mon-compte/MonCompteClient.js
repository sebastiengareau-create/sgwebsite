"use client";

// Mon compte : les clés d'accès (passkeys) de la personne connectée — se
// connecter par Face ID, empreinte ou NIP de l'appareil, sans mot de passe — et
// sa signature.

import { useEffect, useState } from "react";
import { startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../components/CarteBarres";
import { Page } from "../components/CadrePage";
import MaSignature from "../components/MaSignature";
import { Champ, Icone, Link, Message, Section, dateCourte, dateHeure, envoyer, useAgir } from "../components/PiecesPage";

const VERT = "#2f8f4f", AMBRE = "#b7791f", BLEU = "#2563a8", GRIS = "#7a828e", URL_CLES = "/api/moi/cles-acces";

function nomAppareil() {
  const a = navigator.userAgent || "";
  if (/iPhone/i.test(a)) return "iPhone";
  if (/iPad/i.test(a)) return "iPad";
  if (/Android/i.test(a)) return /Mobile/i.test(a) ? "Téléphone Android" : "Tablette Android";
  if (/Macintosh|Mac OS X/i.test(a)) return "Mac";
  if (/Windows/i.test(a)) return "Ordinateur Windows";
  if (/CrOS/i.test(a)) return "Chromebook";
  if (/Linux/i.test(a)) return "Ordinateur Linux";
  return "Cet appareil";
}

const derniere = (cles) => cles.map((c) => c.utiliseeLe).filter(Boolean).sort().at(-1);

export default function MonCompteClient({ moi, cles, maSignature }) {
  const utilisee = derniere(cles), prenom = moi.nom.split(" ")[0];
  const papiers = [
    { id: "moi", genre: "casier", href: "#cles", entete: moi.role, nom: prenom, detail: moi.courriel ? "Compte actif" : "", note: "", pied: [cles.length ? pluriel(cles.length, "clé") : "Aucune clé", ""], texte: `${moi.nom}, ${moi.role}` },
  ];
  return (
    <Page bandeau={{ decor: "employes", titre: "Mon compte", phrase: moi.developpeur ? "L'accès développeur se connecte avec son mot de passe." : cles.length ? `${prenom}, tu peux te connecter sans mot de passe avec ${pluriel(cles.length, "clé")} d'accès.` : `${prenom}, crée une clé d'accès sur cet appareil pour te connecter sans mot de passe.`, papiers }}
      boutons={moi.fiche && <Link className="bouton-bandeau second" href={moi.fiche}><Icone nom="personne" taille={17} /><span>Ma fiche</span></Link>}
      cartes={<>
        <CarteBarres icone="personne" teinte={BLEU} titre="Ton compte" valeur={moi.nom} note={moi.role} barres={[]} />
        <CarteBarres icone="courriel" teinte={moi.courriel ? BLEU : GRIS} titre="Courriel" valeur={moi.courriel ? "Inscrit" : "Aucun"} note={moi.courriel || "pour te connecter"} barres={[]} />
        <CarteBarres icone="cle" teinte={cles.length ? VERT : AMBRE} titre="Clés d'accès" valeur={cles.length || "Aucune"} note={utilisee ? `dernière fois le ${dateCourte(utilisee)}` : cles.length ? "pas encore utilisée" : "connexion au mot de passe"} href="#cles" barres={[]} />
        <CarteBarres icone="crayon" teinte={maSignature ? VERT : GRIS} titre="Ta signature" valeur={maSignature ? "Enregistrée" : "À dessiner"} note={maSignature?.le ? `le ${dateCourte(maSignature.le)}` : "pour signer d'un clic"} href="#ma-signature" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div><Cles cles={cles} developpeur={moi.developpeur} /></div>
        <div>
          <Section id="ma-signature" icone="crayon" titre="Ma signature" sous="Dessinée une fois, elle signe ensuite d'un clic tes baux, lettres et ententes. Elle est à toi seul.">
            <MaSignature signature={maSignature} nomDefaut={moi.nom} />
          </Section>
        </div>
      </div>
    </Page>
  );
}

function Cles({ cles, developpeur }) {
  const [possible, setPossible] = useState(true);
  const [domaine, setDomaine] = useState("");
  const [nom, setNom] = useState("");
  const [edition, setEdition] = useState(null);
  const { agir, occupe, message } = useAgir();
  useEffect(() => { setPossible(browserSupportsWebAuthn()); setDomaine(window.location.hostname); setNom(nomAppareil()); }, []);
  const ailleurs = cles.some((c) => domaine && c.rpId !== domaine);

  const creer = () => agir("creer", async () => {
    const { options } = await envoyer(URL_CLES, "POST", { etape: "options" });
    let reponse;
    try {
      reponse = await startRegistration({ optionsJSON: options });
    } catch (e) {
      if (e?.name === "NotAllowedError" || e?.name === "AbortError") return null; // annulé
      throw new Error(e?.name === "InvalidStateError" || e?.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" ? "Cet appareil a déjà une clé d'accès pour ton compte." : "L'appareil n'a pas pu créer la clé. Vérifie qu'un verrouillage (Face ID, empreinte ou NIP) est activé.");
    }
    const d = await envoyer(URL_CLES, "POST", { etape: "enregistrer", reponse, nom });
    // La page de connexion la proposera d'elle-même sur cet appareil (LoginForm.js)
    try { localStorage.setItem("cle-acces-utilisee", "1"); } catch {}
    return d;
  }, (d) => d && `Clé « ${d.cle.nom} » créée. À ta prochaine connexion, choisis « Se connecter avec une clé d'accès ».`);
  const supprimer = (c) => window.confirm(`Supprimer la clé « ${c.nom} » ? Cet appareil ne pourra plus te connecter sans mot de passe.`) && agir(c.id, () => envoyer(`${URL_CLES}?id=${encodeURIComponent(c.id)}`, "DELETE"), "Clé supprimée.");
  const renommer = async (e) => { e.preventDefault(); if (await agir(edition.id, () => envoyer(URL_CLES, "PATCH", edition), "Clé renommée.")) setEdition(null); };

  if (developpeur) return <Section id="cles" icone="cle" titre="Clés d'accès"><p>L&apos;accès développeur n&apos;a pas de clé : il se connecte avec son mot de passe.</p></Section>;
  return (
    <Section id="cles" icone="cle" titre="Clés d'accès" sous="Ton visage, ton empreinte ou le NIP de l'appareil remplace le mot de passe. Rien à retenir, et ton mot de passe reste valide.">
      <Message m={message} />
      <ul className="cles-acces">
        {cles.map((c) => (
          <li key={c.id}>
            {edition?.id === c.id ? (
              <form className="par-adresse" onSubmit={renommer}><input className="champ" autoFocus maxLength={60} value={edition.nom} aria-label="Nom de la clé" onChange={(e) => setEdition({ id: c.id, nom: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEdition(null)} /><button type="submit" className="bon-bouton plein" disabled={!!occupe || !edition.nom.trim()}>Enregistrer</button></form>
            ) : (<>
              <i><Icone nom="cle" taille={18} /></i>
              <div><b>{c.nom}</b>{c.synchronisee && <em className="abo-etat" style={{ "--c": VERT }}>Sur tous tes appareils</em>}<small>{c.utiliseeLe ? `Dernière connexion le ${dateHeure(c.utiliseeLe)}` : `Créée le ${dateCourte(c.creeLe)}, pas encore utilisée`}{domaine && c.rpId !== domaine && `, pour ${c.rpId}`}</small></div>
              <span><button type="button" className="bon-bouton" aria-label={`Renommer ${c.nom}`} title="Renommer" onClick={() => setEdition({ id: c.id, nom: c.nom })}><Icone nom="crayon" taille={16} /></button><button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => supprimer(c)}>Supprimer</button></span>
            </>)}
          </li>
        ))}
      </ul>
      {ailleurs && <p className="doux">Une clé ne sert qu&apos;à l&apos;adresse où elle a été créée. Crées-en une ici pour {domaine}.</p>}
      {possible ? (
        <div className="abo-encadre">
          <Champ label="Nom de cet appareil"><input className="champ" value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} /></Champ>
          <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={creer}><Icone nom="cle" taille={16} />{occupe === "creer" ? "Un instant…" : "Créer une clé sur cet appareil"}</button></div>
        </div>
      ) : <p>Ce navigateur ne connaît pas les clés d&apos;accès. Ouvre cette page dans Safari, Chrome ou Edge à jour.</p>}
      <details><summary>Sur tes autres appareils</summary><p className="doux apres">Sur iPhone, iPad et Mac, la clé suit tes appareils Apple par le trousseau iCloud. Sur Android, par le Gestionnaire de mots de passe de Google. Ailleurs, ouvre cette page et crées-en une, ou choisis « Utiliser un téléphone » à la connexion et lis le code QR. Sur une tablette partagée, garde ton mot de passe.</p></details>
    </Section>
  );
}
