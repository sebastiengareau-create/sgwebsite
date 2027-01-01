"use client";

// Ce que les Paramètres relient à l'extérieur : Outlook ou Google Agenda, les
// sites où chercher une pièce, PartsTech et QuickBooks. Chacun s'enregistre à
// sa place.

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { NB_MAX_SITES } from "@/lib/recherchePieces";
import { Champ, Icone, Message, Section, copier, envoyer, useAgir } from "../../components/PiecesPage";

export function Calendriers({ adresse }) {
  const [url, setUrl] = useState(adresse);
  const { agir, occupe, message, setMessage } = useAgir();
  async function refaire() {
    if (!window.confirm("Changer l'adresse ? L'ancienne cesse de fonctionner : il faudra remettre la nouvelle dans Outlook ou Google Agenda.")) return;
    const d = await agir("flux", () => envoyer("/api/calendrier/flux/regenerer", "POST"), "Nouvelle adresse prête à copier.");
    if (d?.cle) setUrl(`${url.split("?")[0]}?cle=${d.cle}`);
  }
  return (
    <Section id="calendriers" icone="calendrier" titre="Outlook et Google Agenda" sous="Ajoute cette adresse une seule fois, comme calendrier abonné : tes rendez-vous y suivent tout seuls, environ une fois par heure.">
      <Message m={message} />
      <div className="abo-champ"><div className="par-adresse"><input className="champ" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Adresse du calendrier" /><button type="button" className="bon-bouton plein" onClick={async () => (await copier(url)) && setMessage({ texte: "Adresse copiée." })}>Copier</button></div></div>
      <details><summary>Où la coller</summary><p className="doux apres">Dans Outlook.com : Calendrier, Ajouter un calendrier, S&apos;abonner à partir du web. Dans Google Agenda : Autres agendas, À partir de l&apos;URL. Dans Outlook pour Windows : Fichier, Paramètres du compte, Calendriers Internet, Nouveau.</p></details>
      <div className="bon-boutons"><button type="button" className="bon-bouton" disabled={!!occupe} onClick={refaire}>{occupe ? "Un instant…" : "Changer l'adresse"}</button></div>
    </Section>
  );
}

// Les sites offerts dans « Rechercher des pièces » (bons, commandes en brouillon)
export function SitesPieces({ depart }) {
  const [sites, setSites] = useState(depart);
  const { agir, occupe, message } = useAgir();
  const changer = (i, x) => setSites((avant) => avant.map((s, j) => (j === i ? { ...s, ...x } : s)));
  const change = JSON.stringify(sites) !== JSON.stringify(depart);
  async function enregistrer() {
    const d = await agir("sites", () => envoyer("/api/parametres/sites-pieces", "PUT", { sites }), "Sites enregistrés.");
    if (d?.sites) setSites(d.sites);
  }
  return (
    <Section id="sites" icone="loupe" titre="Sites de pièces" sous="Les fournisseurs offerts quand on cherche une pièce depuis un bon ou une commande.">
      <Message m={message} />
      <div className="par-sites">
        {sites.map((s, i) => <div key={i}><input className="champ" value={s.nom} maxLength={40} placeholder="Nom" aria-label="Nom du site" onChange={(e) => changer(i, { nom: e.target.value })} /><input className="champ" value={s.url} placeholder="https://www.exemple.ca/recherche?q={piece}" aria-label={`Adresse de ${s.nom || "ce site"}`} onChange={(e) => changer(i, { url: e.target.value })} /><button type="button" className="bon-bouton" title="Retirer" aria-label={`Retirer ${s.nom || "ce site"}`} onClick={() => setSites(sites.filter((_, j) => j !== i))}><Icone nom="poubelle" taille={16} /></button></div>)}
        {!sites.length && <p className="doux">Aucun site : la recherche se fait sur tout le web, avec Google.</p>}
      </div>
      <details><summary>Trouver l&apos;adresse d&apos;un site</summary><p className="doux apres">Cherche « test » sur le site et colle ici l&apos;adresse de la page de résultats : « test » y sera remplacé par la pièce. Tu peux aussi placer toi-même {"{piece}"}, {"{q}"} (la pièce et le véhicule), {"{annee}"}, {"{marque}"}, {"{modele}"} ou {"{niv}"}. Une adresse sans accolades s&apos;ouvre telle quelle, la pièce déjà copiée. Avec seulement le domaine, comme exemple.ca, la recherche passe par Google.</p></details>
      <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe || !change} onClick={enregistrer}>{occupe ? "Un instant…" : "Enregistrer les sites"}</button>{sites.length < NB_MAX_SITES && <button type="button" className="bon-bouton" onClick={() => setSites([...sites, { nom: "", url: "" }])}><Icone nom="plus" taille={16} />Ajouter un site</button>}</div>
    </Section>
  );
}

// Compte PartsTech du garage : « Chercher dans PartsTech » des commandes de
// pièces en brouillon. Voir lib/partstech.js.
export function PartsTech({ depart }) {
  const [config, setConfig] = useState(depart);
  const [utilisateur, setUtilisateur] = useState(depart.utilisateur);
  const [cle, setCle] = useState("");
  const { agir, occupe, message } = useAgir();
  async function geste(nom, adresse, methode, corps, suite) {
    const d = await agir(nom, () => envoyer(adresse, methode, corps), suite);
    if (d?.utilisateur !== undefined) { setConfig(d); setUtilisateur(d.utilisateur); setCle(""); }
  }
  return (
    <Section id="partstech" icone="panier" titre="PartsTech" sous="Compare les prix et le stock de tes fournisseurs depuis une commande à envoyer : le panier revient dans la commande.">
      <Message m={message} />
      {!config.partenaire && <p className="abo-avis" style={{ "--c": "#c0392b" }}><Icone nom="alerte" taille={17} /><span>Cette installation n&apos;a pas encore ses identifiants de partenaire (PARTSTECH_PARTNER_ID et PARTSTECH_PARTNER_KEY) : la recherche n&apos;est pas offerte.</span></p>}
      <div className="abo-champs">
        <Champ label="Utilisateur PartsTech"><input className="champ" value={utilisateur} onChange={(e) => setUtilisateur(e.target.value)} autoComplete="off" /></Champ>
        <Champ label="Clé API"><input className="champ" type="password" autoComplete="new-password" value={cle} onChange={(e) => setCle(e.target.value)} placeholder={config.cleEnregistree ? "Enregistrée" : ""} /></Champ>
      </div>
      <p className="doux apres">Les deux sont dans ton compte PartsTech : Account, puis API. La clé n&apos;est pas ton mot de passe.</p>
      <div className="bon-boutons">
        <button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={() => geste("garder", "/api/parametres/partstech", "PUT", { utilisateur, cle }, "Enregistré.")}>{occupe === "garder" ? "Un instant…" : "Enregistrer"}</button>
        {config.actif && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => geste("essai", "/api/parametres/partstech/tester", "POST", undefined, "La connexion à PartsTech fonctionne.")}>{occupe === "essai" ? "Essai…" : "Essayer la connexion"}</button>}
        {(config.utilisateur || config.cleEnregistree) && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => window.confirm("Retirer le compte PartsTech de l'appli ?") && geste("retirer", "/api/parametres/partstech", "PUT", { effacer: true }, "Compte retiré.")}>Retirer</button>}
      </div>
    </Section>
  );
}

export function QuickBooks({ connecte }) {
  const q = useSearchParams(), { agir, occupe, message } = useAgir();
  const retour = q.get("qb_erreur") ? { texte: `La connexion n'a pas marché : ${q.get("qb_erreur")}`, alerte: true } : q.get("qb_connecte") ? { texte: "QuickBooks est connecté." } : null;
  return (
    <Section id="quickbooks" icone="echange" titre="QuickBooks" sous={connecte ? "Connecté." : "Pas encore connecté. Une fois relié, l'inventaire et les clients peuvent se synchroniser."}>
      <Message m={message || retour} />
      <div className="bon-boutons">{connecte
        ? <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => window.confirm("Déconnecter QuickBooks ? Il faudra refaire l'autorisation pour reconnecter.") && agir("qb", () => envoyer("/api/quickbooks/deconnecter", "POST"), "QuickBooks est déconnecté.")}>{occupe ? "Un instant…" : "Déconnecter"}</button>
        : <a className="bon-bouton plein" href="/api/quickbooks/connect">Connecter QuickBooks</a>}</div>
    </Section>
  );
}
