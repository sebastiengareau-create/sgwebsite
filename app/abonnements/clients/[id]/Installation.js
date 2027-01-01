"use client";

// Où roule l'appli du client : son projet Railway, ses adresses, le logiciel et
// la base (jamais de mot de passe). Avec le parc des installations : la branche
// suivie, la fréquence, puis l'état de son appli.

import { useState } from "react";
import { SURVEILLANCES } from "@/lib/parcCalculs";
import { BoutonVerifier, JetonSante, LignesSante, infosSuivi } from "../../parc/composants";
import { Champ, Details, Icone, Link, Refus, Section, adresseWeb, envoyer } from "../../ui";

const CHAMPS = [
  ["projetRailway", "Projet Railway", "Son nom, ou son lien https://railway.com/project/…"], ["adresseRailway", "Adresse Railway", "https://….up.railway.app"], ["adresseRailway2", "Adresse Railway 2", "https://….up.railway.app"],
  ["logiciel", "Logiciel", "kontrolshop Immobilier, service Railway"], ["baseDonnees", "Base de données", "Postgres, nom de la base (sans mot de passe)"],
];

export default function Installation({ client, parc, maintenant, onFait }) {
  const inst = client.installationAbo || {}, suivi = parc ? infosSuivi(inst) : null, vide = !CHAMPS.some(([c]) => inst[c]);
  const [v, setV] = useState(null);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const ouvrir = () => { setErreur(""); setV({ ...Object.fromEntries(CHAMPS.map(([c]) => [c, inst[c] || ""])), ...(parc ? { branche: inst.branche || "", surveillance: inst.surveillance || "HEURE" } : {}) }); };
  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    try {
      await envoyer(`/api/abonnements/clients/${client.id}/installation`, "PATCH", v);
      setV(null);
      onFait("Installation enregistrée.");
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }
  return (
    <Section id="installation" icone="globe" titre="Son appli" droite={!v && <button type="button" className="bon-bouton" onClick={ouvrir} aria-label="Modifier : son appli" title="Modifier"><Icone nom="crayon" taille={15} />{vide && "Inscrire"}</button>}>
      <div className={parc && !v ? "abo-deux" : undefined}>
      <div>
      {v ? (
        <form onSubmit={enregistrer}>
          <div className="abo-champs">
            {CHAMPS.map(([cle, nom, exemple], i) => <Champ key={cle} label={nom} large><input className="champ" autoFocus={!i} value={v[cle]} onChange={(e) => setV({ ...v, [cle]: e.target.value })} placeholder={exemple} /></Champ>)}
            {parc && <Champ label="Branche Git" large><input className="champ" value={v.branche} onChange={(e) => setV({ ...v, branche: e.target.value })} placeholder="client/…, vide : celle que son appli dit rouler" /></Champ>}
            {parc && <Champ label="Vérifier son appli" large><select className="champ" value={v.surveillance} onChange={(e) => setV({ ...v, surveillance: e.target.value })}>{SURVEILLANCES.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}</select></Champ>}
          </div>
          <Refus texte={erreur} />
          <div className="bon-boutons"><button type="submit" className="bon-bouton plein grand" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button><button type="button" className="bon-bouton grand" onClick={() => setV(null)}>Annuler</button></div>
        </form>
      ) : vide ? <p className="doux">Pas encore inscrite : l&apos;adresse de son appli, son projet Railway et sa base de données.</p> : (
        <Details paires={[...CHAMPS.map(([cle, nom]) => [nom, inst[cle] && adresseWeb(inst[cle])]), ...(parc ? [["Branche Git", suivi.branche], ["Vérifiée", suivi.surveillance]] : [])]} />
      )}
      {parc && !v && <JetonSante clientId={client.id} configure={Boolean(inst.jetonConfigure)} />}
      </div>
      {parc && !v && (
        <div>
          {suivi.adresse ? <><LignesSante inst={inst} maintenant={maintenant} lienGithub={inst.lienGithub} /><div className="bon-boutons"><BoutonVerifier clientId={client.id} /><Link className="bon-bouton" href="/abonnements/parc">Tout le parc</Link></div></> : <p className="doux">Inscris son adresse Railway : kontrolshop vérifiera son appli chaque heure.</p>}
        </div>
      )}
      </div>
    </Section>
  );
}
