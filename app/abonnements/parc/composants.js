"use client";

// Les morceaux du parc des installations, communs à sa page et à la fiche du
// client : les lignes d'état d'une appli, les modifications en attente, le
// jeton de santé et « Vérifier ».

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SURVEILLANCES, adresseSante, brancheDe, etatConnexion, etatMigrations, etatPlantages, etatSauvegarde, etatVersion, ilYa, libelleModule } from "@/lib/parcCalculs";
import { pluriel } from "@/lib/bonsVisuel";
import { Icone, Refus, copier, envoyer } from "../ui";

export const COULEURS_NIVEAU = { danger: "#cf3f36", attention: "#c98a0c", info: "#3b74c9", ok: "#3f9d5a", neutre: "#7a8594" };
export const COURTS = { EN_LIGNE: "En ligne", HORS_LIGNE: "Hors ligne", BASE: "Base en panne", SANS_JETON: "Sans jeton", INATTENDU: "À vérifier", INCONNU: "Jamais vérifiée", A_CONFIGURER: "À configurer" };

const Ligne = ({ icone, niveau = "neutre", titre, sous, children }) => <li style={{ "--c": COULEURS_NIVEAU[niveau] }}><Icone nom={icone} taille={17} /><span><small>{titre}</small><b>{children}</b>{sous && <small>{sous}</small>}</span></li>;

// Les modifications de main pas encore appliquées, repliées sous leur nombre
export function Modifications({ version, lienGithub }) {
  const m = version.modifications;
  if (!m?.length) return null;
  return (
    <li className="repli"><details>
      <summary>{version.enAttente > 1 ? `Les ${version.enAttente} modifications en attente` : "La modification en attente"}</summary>
      <ol>{m.map((x) => <li key={x.sha}>{x.message}<small>{x.sha}{x.date && `, ${new Date(x.date).toLocaleDateString("fr-CA", { day: "numeric", month: "short" })}`}</small></li>)}</ol>
      {version.enAttente > m.length && <p>Et {version.enAttente - m.length} plus anciennes.</p>}
      {lienGithub && <a href={lienGithub} target="_blank" rel="noreferrer">Comparer sur GitHub</a>}
    </details></li>
  );
}

// Les pages qui plantent dans la version qui roule : la sorte d'erreur et combien de fois
const Plantages = ({ liste, quand }) => (
  <li className="repli"><details>
    <summary>Les pages touchées</summary>
    <ol>{liste.map((p) => <li key={p.empreinte}>{p.page}<small>{p.nb} fois, {ilYa(p.dernierLe, quand)}{p.origine === "navigateur" && ", dans le navigateur"}</small><small>{p.type}{p.message && ` : ${p.message}`}</small></li>)}</ol>
  </details></li>
);

export function LignesSante({ inst, maintenant, lienGithub }) {
  const quand = new Date(maintenant), d = inst.sante?.details;
  const c = etatConnexion(inst, quand), v = etatVersion(inst, quand), s = etatSauvegarde(inst, quand), m = etatMigrations(inst), p = etatPlantages(inst, quand);
  return (
    <ul className="abo-sante">
      <Ligne icone="globe" titre="Connexion" niveau={c.niveau} sous={[inst.sante?.le && `vérifiée ${ilYa(inst.sante.le, quand)}`, c.detail].filter(Boolean).join(", ")}>{c.label}</Ligne>
      {(v.code !== "INCONNUE" || v.commit || v.erreur) && <Ligne icone="etiquette" titre="Version" niveau={v.niveau} sous={[v.code !== "INCONNUE" && v.commit?.slice(0, 7), d?.version?.message && `« ${d.version.message} »`, v.erreur].filter(Boolean).join(", ")}>{v.label}</Ligne>}
      <Modifications version={v} lienGithub={lienGithub} />
      {s && <Ligne icone="boite" titre="Sauvegarde" niveau={s.niveau}>{s.label}</Ligne>}
      {m && <Ligne icone="livre" titre="Base de données" niveau={m.niveau}>{m.label}</Ligne>}
      {p && <Ligne icone="alerte" titre="Plantages" niveau={p.niveau}>{p.label}</Ligne>}
      {p?.liste.length > 0 && <Plantages liste={p.liste} quand={quand} />}
      {d && <Ligne icone="utilisateurs" titre="Utilisation" sous={d.modules?.length ? d.modules.map(libelleModule).join(", ") : null}>{d.utilisateurs != null ? `${pluriel(d.utilisateurs, "utilisateur")} ${d.utilisateurs > 1 ? "actifs" : "actif"}` : "–"}{d.profil && `, profil ${d.profil}`}</Ligne>}
    </ul>
  );
}

// Un geste : ce qui est en cours, le refus en clair, puis la page à jour
function useGeste() {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  return { enCours, erreur, faire: async (action) => {
    setErreur("");
    setEnCours(true);
    try { const r = await action(); router.refresh(); return r; } catch (e) { setErreur(e.message); return null; } finally { setEnCours(false); }
  } };
}

// Une installation (clientId) ou tout le parc
export function BoutonVerifier({ clientId, libelle = "Vérifier", className = "bon-bouton", taille = 15 }) {
  const { faire, enCours, erreur } = useGeste();
  return <><button type="button" className={className} disabled={enCours} onClick={() => faire(() => envoyer("/api/abonnements/parc/verifier", "POST", clientId ? { clientId } : {}))}><Icone nom="echange" taille={taille} />{enCours ? "Vérification…" : libelle}</button><Refus texte={erreur} /></>;
}

// Le jeton de santé : fait ici, copié dans la variable JETON_SANTE du projet
// Railway du client ; affiché sur demande seulement
export function JetonSante({ clientId, configure }) {
  const { faire, enCours, erreur } = useGeste();
  const [jeton, setJeton] = useState("");
  const [copie, setCopie] = useState(false);
  const url = `/api/abonnements/clients/${clientId}/installation/jeton`;
  const lire = async (methode) => { const r = await faire(() => envoyer(url, methode)); if (r?.jeton) setJeton(r.jeton); };
  const generer = () => (!configure || window.confirm("Remplacer le jeton ? L'ancien ne fonctionnera plus : il faudra mettre le nouveau dans la variable JETON_SANTE de son projet Railway.")) && lire("POST");
  const retirer = async () => { if (window.confirm("Retirer le jeton ? kontrolshop ne verra plus la version, la sauvegarde ni les modules de cette installation.") && await faire(() => envoyer(url, "DELETE"))) setJeton(""); };
  return (
    <div className="abo-encadre">
      <h3>Jeton de santé{configure ? "" : " : aucun"}</h3>
      {jeton && <><code>{jeton}</code><div className="bon-boutons"><button type="button" className="bon-bouton plein" onClick={async () => { if (await copier(jeton)) { setCopie(true); setTimeout(() => setCopie(false), 2000); } }}>{copie ? "Copié" : "Copier"}</button></div></>}
      <p>Dans Railway : le projet du client, son service, <b>Variables</b>, puis <code>JETON_SANTE</code> avec ce jeton. kontrolshop voit ensuite la version qui roule, la sauvegarde, la base et les modules.</p>
      <div className="bon-boutons">
        {configure && !jeton && <button type="button" className="bon-bouton" onClick={() => lire("GET")} disabled={enCours}><Icone nom="oeil" taille={15} />Afficher</button>}
        <button type="button" className="bon-bouton" onClick={generer} disabled={enCours}><Icone nom="cle" taille={15} />{configure ? "Nouveau jeton" : "Générer le jeton"}</button>
        {configure && <button type="button" className="bon-bouton danger" onClick={retirer} disabled={enCours}>Retirer</button>}
      </div>
      <Refus texte={erreur} />
    </div>
  );
}

// Son adresse, sa branche et la fréquence des vérifications
export const infosSuivi = (inst) => ({ adresse: adresseSante(inst), branche: brancheDe(inst), surveillance: SURVEILLANCES.find((s) => s.code === (inst.surveillance || "HEURE"))?.label });
