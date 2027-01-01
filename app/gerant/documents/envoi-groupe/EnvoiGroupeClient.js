"use client";

// Une lettre envoyée à plusieurs clients par courriel : à qui, le texte (ajusté
// pour cet envoi seulement) et, à côté, la lettre telle qu'un client la recevra.
// Chacun reçoit la sienne, remplie avec sa fiche.

import { useState } from "react";
import { passagesACompleter, remplirModele, sujetParDefaut, valeursClient } from "@/lib/documents";
import { pluriel } from "@/lib/documentsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import Etape from "../../../secretaire/nouveau/Etape";
import { ChampRecherche } from "../../../components/BarreListe";
import { Cote, Creation } from "../../../components/CadrePage";
import { Champ, Icone, Link, envoyer } from "../../../components/PiecesPage";
import { ACompleter } from "../ui";

const RE_COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/, VERT = "#2f9e57";

export default function EnvoiGroupeClient({ modele, clients, communes, courrielConfigure }) {
  const admissibles = clients.filter((c) => !c.promotionsRefuseesLe && RE_COURRIEL.test(c.courriel?.trim() || ""));
  const desabonnes = clients.filter((c) => c.promotionsRefuseesLe).length, sansCourriel = clients.length - admissibles.length - desabonnes;
  const [sujet, setSujet] = useState(() => sujetParDefaut(modele.contenu, modele.nom));
  const [contenu, setContenu] = useState(modele.contenu);
  const [choisis, setChoisis] = useState(() => new Set(admissibles.map((c) => c.id)));
  const [recherche, setRecherche] = useState("");
  const [apercuId, setApercuId] = useState(null);
  const [etat, setEtat] = useState({ enCours: false, fait: null, erreur: "" });

  const passages = [...new Set(passagesACompleter(`${sujet}\n${contenu}`))], terme = recherche.trim().toLowerCase();
  const visibles = terme ? admissibles.filter((c) => correspondRecherche(terme, c.nom, c.courriel, c.ville)) : admissibles;
  const client = admissibles.find((c) => c.id === apercuId) || admissibles.find((c) => choisis.has(c.id)) || admissibles[0];
  const remplir = (texte) => remplirModele(texte, { ...communes, ...valeursClient(client) }, "CLIENT", { effacerVides: true });
  const cocher = (ids, oui) => setChoisis((s) => { const n = new Set(s); for (const id of ids) { if (oui) n.add(id); else n.delete(id); } return n; });
  const ecartes = [sansCourriel && `${pluriel(sansCourriel, "client")} sans courriel`, desabonnes && `${pluriel(desabonnes, "désabonné")}`].filter(Boolean).join(" et ");

  // Une fois l'envoi fait, le bouton reste désactivé : un deuxième clic
  // renverrait tout à tous
  async function partir() {
    if (!window.confirm(`Envoyer « ${sujet} » par courriel à ${pluriel(choisis.size, "client")} ?`)) return;
    setEtat({ enCours: true, fait: null, erreur: "" });
    try {
      setEtat({ enCours: false, fait: await envoyer("/api/documents/envoi-groupe", "POST", { modeleId: modele.id, sujet, contenu, clientIds: [...choisis] }), erreur: "" });
    } catch (e) {
      setEtat({ enCours: false, fait: null, erreur: e.message });
    }
  }
  const bloque = etat.enCours || !!etat.fait || !courrielConfigure || !choisis.size || passages.length > 0 || !sujet.trim() || !contenu.trim();
  const echecs = etat.fait?.echecs || [];
  const message = etat.fait ? { texte: `${etat.fait.envoyes ? pluriel(etat.fait.envoyes, "courriel") : "Aucun courriel"} envoyé${etat.fait.envoyes > 1 ? "s" : ""}.${echecs.length ? ` Pas rendu à ${echecs.map((e) => e.a).join(", ")} : ${echecs[0].erreur}` : ""}`, alerte: echecs.length > 0 } : null;

  return (
    <Creation retour={["/gerant/documents", "Documents"]} message={message}
      bandeau={{ decor: "lettres", titre: modele.nom, phrase: `${pluriel(choisis.size, "client")} ${choisis.size > 1 ? "recevront" : "recevra"} cette lettre, chacun avec son nom et sa fiche.${ecartes ? ` Écartés : ${ecartes}.` : ""}`, papiers: admissibles.filter((c) => choisis.has(c.id)).slice(0, 3).map((c) => ({ id: c.id, href: "#apercu", entete: "Pour", nom: c.nom, detail: modele.nom, note: c.courriel, tampon: etat.fait ? "Partie" : "Prête", couleur: VERT, onClick: () => setApercuId(c.id), texte: `La lettre de ${c.nom}` })) }}
      cote={(
        <Cote titre={client ? `Pour ${client.nom}` : "La lettre"} sous={client?.courriel} couleur={VERT}>
          <div className="corps" id="apercu">
            {client ? <section><div className="doc-lettre"><b>{remplir(sujet)}</b>{"\n\n"}{remplir(contenu)}</div></section> : <section><p>Aucun client n&apos;a de courriel à sa fiche.</p></section>}
            <section><p>Tes coordonnées et un lien de désabonnement s&apos;ajoutent au bas de chaque courriel (loi anti-pourriel).</p></section>
          </div>
          <div className="pied">
            {etat.erreur && <p className="refus" role="alert">{etat.erreur}</p>}
            {!courrielConfigure && <p className="refus">L&apos;envoi de courriels n&apos;est pas configuré sur cette installation.</p>}
            {passages.length > 0 && <p className="refus">Il reste à écrire : {passages.join(", ")}</p>}
            <button type="button" className="principal" onClick={partir} disabled={bloque}><Icone nom={etat.fait ? "crochet" : "courriel"} taille={18} />{etat.enCours ? "Envoi en cours…" : etat.fait ? "Envoi terminé" : `Envoyer à ${pluriel(choisis.size, "client")}`}</button>
            {etat.fait && <div className="liens"><Link href="/gerant/documents/historique">Voir les courriels envoyés</Link></div>}
          </div>
        </Cote>
      )}>
      <Etape icone="utilisateurs" titre="À qui" aide={`${choisis.size} sur ${admissibles.length}`}>
        <div className="doc-choix">
          <ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Nom, courriel ou ville…" label="Chercher un client" />
          <button type="button" className="bon-bouton" onClick={() => cocher(visibles.map((c) => c.id), true)}>Tout cocher</button>
          <button type="button" className="bon-bouton" onClick={() => cocher(visibles.map((c) => c.id), false)}>Tout décocher</button>
        </div>
        <ul className="doc-clients">
          {visibles.map((c) => <li key={c.id} aria-current={client?.id === c.id || undefined}><label><input type="checkbox" checked={choisis.has(c.id)} onChange={(e) => cocher([c.id], e.target.checked)} /><span><b>{c.nom}</b><small>{c.courriel}</small></span></label><button type="button" onClick={() => setApercuId(c.id)} aria-label={`Voir la lettre de ${c.nom}`} title="Voir sa lettre"><Icone nom="oeil" taille={17} /></button></li>)}
          {!visibles.length && <li className="rien">{terme ? `Rien ne correspond à « ${recherche.trim()} ».` : "Aucun client avec un courriel."}</li>}
        </ul>
      </Etape>
      <Etape icone="courriel" titre="La lettre" aide="pour cet envoi seulement">
        <div className="abo-champs">
          <Champ label="Sujet du courriel" large><input className="champ" value={sujet} onChange={(e) => setSujet(e.target.value)} /></Champ>
          <Champ label="Texte" large><textarea className="champ" rows={14} value={contenu} onChange={(e) => setContenu(e.target.value)} /></Champ>
        </div>
        <ACompleter passages={passages} avant="avant l'envoi" />
      </Etape>
    </Creation>
  );
}
