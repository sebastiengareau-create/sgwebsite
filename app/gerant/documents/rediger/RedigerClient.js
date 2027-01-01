"use client";

// Une lettre pour un employé ou un client : à qui, le texte rempli avec sa
// fiche (modifiable, le modèle ne change pas) et, dessous, la lettre sur
// l'en-tête de l'entreprise. À imprimer ou à envoyer par courriel.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { image } from "@/lib/client";
import { DESTINATAIRES, passagesACompleter, remplirModele, sujetParDefaut } from "@/lib/documents";
import { COULEURS_DESTINATAIRES } from "@/lib/documentsVisuel";
import { correspondRecherche } from "@/lib/recherche";
import Etape from "../../../secretaire/nouveau/Etape";
import { Cote, Creation } from "../../../components/CadrePage";
import { Champ, Icone, envoyer, useAgir } from "../../../components/PiecesPage";
import { Avatar } from "../../../components/StyleSection";
import { ACompleter } from "../ui";

export default function RedigerClient({ modele, personnes, choisi, valeurs, entreprise, courrielConfigure }) {
  const router = useRouter();
  const [recherche, setRecherche] = useState("");
  const [changer, setChanger] = useState(!choisi);
  const [texte, setTexte] = useState(() => (valeurs ? remplirModele(modele.contenu, valeurs, modele.destinataire) : ""));
  const libelle = DESTINATAIRES[modele.destinataire].libelle.toLowerCase(), couleur = COULEURS_DESTINATAIRES[modele.destinataire], passages = passagesACompleter(texte);
  const terme = recherche.trim().toLowerCase(), trouves = terme ? personnes.filter((p) => correspondRecherche(terme, p.nom) || p.telephone?.includes(terme)).slice(0, 8) : [];
  const choisir = (id) => { setRecherche(""); router.replace(`/gerant/documents/rediger?modele=${modele.id}&pour=${id}`); };
  const papier = { id: "lettre", href: "#texte", entete: `Pour un ${libelle}`, nom: choisi?.nom || modele.nom, detail: choisi ? modele.nom : "À qui ?", tampon: !choisi ? null : passages.length ? "À compléter" : "Prête", couleur: passages.length ? "#9a6208" : "#24713c", texte: "La lettre" };

  return (
    <div className="doc-rediger">
      <Creation retour={["/gerant/documents", "Documents"]}
        bandeau={{ decor: "lettres", titre: modele.nom, phrase: choisi ? `Remplie avec la fiche de ${choisi.nom}. Relis-la, puis imprime-la ou envoie-la.` : `Choisis le ${libelle} : la lettre se remplit avec sa fiche.`, papiers: [papier] }}
        cote={<Envoi key={choisi?.id || "personne"} {...{ modele, choisi, texte, passages, courrielConfigure, couleur, libelle }} />}>
        <Etape icone="personne" titre="À qui" className="au-dessus">
          {choisi && <div className="choisi"><Avatar nom={choisi.nom} taille={42} /><div><b>{choisi.nom}</b><span>{choisi.courriel || "Aucun courriel à sa fiche"}</span></div><button type="button" className="bon-bouton" aria-expanded={changer} onClick={() => setChanger(!changer)}>{changer ? "Fermer" : "Changer"}</button></div>}
          {changer && (
            <div className="chercher" style={choisi && { marginTop: 10 }}>
              <Icone nom="loupe" taille={18} />
              <input type="search" className="champ" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={modele.destinataire === "CLIENT" ? "Nom ou téléphone" : "Nom"} aria-label={`Chercher un ${libelle}`} />
              {terme && (
                <div className="trouves">
                  {trouves.map((p) => <button key={p.id} type="button" onClick={() => choisir(p.id)}><Avatar nom={p.nom} taille={34} /><span><b>{p.nom}</b><small>{[p.telephone, p.actif === false && "inactif"].filter(Boolean).join(", ")}</small></span></button>)}
                  {!trouves.length && <p>Aucun {libelle} ne correspond.</p>}
                </div>
              )}
            </div>
          )}
        </Etape>
        {choisi && (
          <Etape icone="document" titre="Le texte" aide="cette lettre seulement">
            <textarea id="texte" className="champ doc-texte" rows={16} value={texte} onChange={(e) => setTexte(e.target.value)} aria-label="Texte de la lettre" />
            <ACompleter passages={passages} avant="avant de l'imprimer" />
            <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => setTexte(remplirModele(modele.contenu, valeurs, modele.destinataire))}><Icone nom="echange" taille={15} />Reprendre le texte du modèle</button></div>
          </Etape>
        )}
      </Creation>
      {choisi && (
        <div className="feuille-lettre">
          <header>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image("logo.png")} alt={entreprise.nomEntreprise} />
            <div><b>{entreprise.nomEntreprise}</b>{[entreprise.adresseLigne1, entreprise.adresseLigne2, [entreprise.telephone, entreprise.courriel].filter(Boolean).join(" · ")].filter(Boolean).map((l) => <span key={l}>{l}</span>)}</div>
          </header>
          <p>{texte}</p>
        </div>
      )}
    </div>
  );
}

// À droite : l'imprimer, ou l'envoyer au courriel de la fiche ou à une autre adresse
function Envoi({ modele, choisi, texte, passages, courrielConfigure, couleur, libelle }) {
  const { agir, occupe, message } = useAgir();
  const [v, setV] = useState({ a: choisi?.courriel || "", sujet: sujetParDefaut(texte, modele.nom) });
  const refuse = !courrielConfigure ? "L'envoi de courriels n'est pas configuré sur cette installation." : choisi?.desabonne && modele.destinataire === "CLIENT" ? "Ce client s'est désabonné de tes courriels : impression seulement." : "";
  const partir = () => (!passages.length || window.confirm(`Il reste à compléter : ${passages.join(", ")}\n\nEnvoyer quand même ?`)) && agir("envoi", () => envoyer("/api/documents/envoyer", "POST", { modeleId: modele.id, pourId: choisi.id, ...v, texte }), (d) => `Envoyée à ${d.a}.`);
  return (
    <Cote titre={choisi ? choisi.nom : `Choisis le ${libelle}`} sous={modele.nom} couleur={couleur}>
      <div className="corps">
        {!choisi ? <section><p>La lettre paraîtra remplie dès que tu auras choisi.</p></section> : refuse ? <section><p>{refuse}</p></section> : (
          <section className="doc-envoi">
            <h3>Par courriel</h3>
            <Champ label="À"><input type="email" className="champ" value={v.a} onChange={(e) => setV({ ...v, a: e.target.value })} placeholder="adresse@exemple.com" /></Champ>
            <Champ label="Sujet"><input className="champ" value={v.sujet} onChange={(e) => setV({ ...v, sujet: e.target.value })} /></Champ>
            {modele.destinataire === "CLIENT" && <p>Tes coordonnées et un lien de désabonnement s&apos;ajoutent au bas (loi anti-pourriel).</p>}
          </section>
        )}
      </div>
      {choisi && (
        <div className="pied">
          {message && <p className={message.alerte ? "refus" : "reussi"} role="status">{message.texte}</p>}
          {!refuse && <button type="button" className="principal" onClick={partir} disabled={!!occupe || !v.a.trim() || !v.sujet.trim() || !texte.trim()}><Icone nom="courriel" taille={18} />{occupe ? "Envoi…" : "Envoyer"}</button>}
          <div className="autres"><button type="button" onClick={() => window.print()}><Icone nom="imprimante" taille={16} />Imprimer ou enregistrer en PDF</button></div>
        </div>
      )}
    </Cote>
  );
}
