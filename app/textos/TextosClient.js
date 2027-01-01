"use client";

// Textos : les téléphones du bandeau, les chiffres de la semaine, les
// conversations et celle qui est ouverte à côté (Conversation.js). Calculs et
// textes : lib/textosVisuel.js.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { quandCourt } from "@/lib/notificationsVisuel";
import { numeroLisible } from "@/lib/textos";
import { COULEURS_TEXTOS as C, ETATS_CONVERSATION, VUES_TEXTOS, conversationsPressantes, etatConversation, nomConversation, noteEnvoyes, phraseTextos } from "@/lib/textosVisuel";
import BandeauPhoto from "../components/BandeauPhoto";
import { ChampRecherche } from "../components/BarreListe";
import CarteBarres from "../components/CarteBarres";
import { Avatar, Icone } from "../components/StyleSection";
import { Conversation, NouveauTexto } from "./Conversation";

const adresse = (numero, recherche) => `/textos?${new URLSearchParams({ ...(numero && { numero }), ...(recherche && { q: recherche }) })}`;

// fil : la conversation ouverte, ou null ; semaine : semaineTextos ; dossiers :
// où mène un client (garage ou Abonnements) ; heure : du serveur
export default function TextosClient({ conversations, fil, recherche, nonLus, semaine, dossiers, heure }) {
  const router = useRouter();
  const maintenant = new Date(heure);
  const [vue, setVue] = useState("TOUTES");
  const [nouveau, setNouveau] = useState(false);
  const [texte, setTexte] = useState(recherche);
  const grille = useRef(null);
  const numero = fil?.numero;

  // Nouvelles réponses : la page se met à jour toute seule, à l'écran seulement
  useEffect(() => {
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30000);
    return () => clearInterval(minuterie);
  }, [router]);

  // La recherche se fait au serveur : toutes les conversations
  useEffect(() => {
    if (texte.trim() === recherche) return;
    const minuterie = setTimeout(() => router.replace(adresse(numero, texte.trim()), { scroll: false }), 300);
    return () => clearTimeout(minuterie);
  }, [texte]); // eslint-disable-line react-hooks/exhaustive-deps

  const debutListe = () => requestAnimationFrame(() => grille.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  function changerVue(v, defiler = false) {
    setVue(v);
    if (defiler) debutListe();
  }
  function ecrire() {
    setNouveau(true);
    if (getComputedStyle(grille.current).gridTemplateColumns.includes(" ")) debutListe();
  }
  const ouvrir = (n) => { setNouveau(false); router.push(adresse(n, recherche), { scroll: false }); };
  function fermer() {
    if (nouveau) return setNouveau(false);
    document.getElementById(`fil-${numero}`)?.focus({ preventScroll: true });
    router.push(adresse(null, recherche), { scroll: false });
  }

  const de = (v) => (v === "TOUTES" ? conversations : conversations.filter((c) => etatConversation(c) === v));
  const montrees = de(vue), echecs = de("ECHEC"), aLire = de("A_LIRE");
  const aCote = nouveau || !!fil;
  const papiers = conversationsPressantes(conversations).slice(0, 4).map((c) => {
    const e = etatConversation(c);
    return {
      id: c.telephone, href: adresse(c.telephone, recherche), genre: `telephone ${c.dernier.direction === "SORTANT" ? "envoye" : "recu"}${e === "A_LIRE" ? " lire" : ""}${e === "ECHEC" ? " echec" : ""}`,
      nom: nomConversation(c), detail: c.dernier.corps, entete: quandCourt(c.dernier.creeLe, maintenant), numero: c.nonLus > 0 ? c.nonLus : e === "ECHEC" ? "!" : null,
      texte: `${nomConversation(c)} : ${c.dernier.corps}`, onClick: () => setNouveau(false),
    };
  });

  return (
    <>
      <div className="conteneur-page-large txt-tete" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauPhoto decor="textos" titre="Textos" phrase={phraseTextos(conversations, { nonLus, maintenant })} papiers={papiers}>
          <div className="rangee">
            {aLire.length > 0 && <button type="button" className="bouton-bandeau" onClick={() => { changerVue("A_LIRE"); ouvrir(aLire[0].telephone); }}><Icone nom="bulle" taille={17} />Lire et répondre</button>}
            <button type="button" className={`bouton-bandeau${aLire.length ? " second" : ""}`} onClick={ecrire}><Icone nom="plus" taille={17} />Nouveau texto</button>
          </div>
        </BandeauPhoto>
      </div>
      <div className="conteneur-page-large txt" style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        <div className="factures-cartes"><div className="grille">
          <CarteBarres icone="bulle" teinte={C.AMBRE} titre="À lire" valeur={nonLus} note={aLire.length ? `de ${pluriel(aLire.length, "client")}` : "tout est lu"} actif={vue === "A_LIRE"} onClick={() => changerVue(vue === "A_LIRE" ? "TOUTES" : "A_LIRE", true)}
            barres={aLire.slice(0, 6).map((c) => ({ cle: c.telephone, total: c.nonLus, couleur: C.AMBRE, titre: `${nomConversation(c)} : ${c.nonLus}` }))} />
          <CarteBarres icone="telephone" teinte={C.BLEU} titre="Reçus en 7 jours" valeur={semaine.recus.total} note={semaine.recus.jours.at(-1).total ? `${semaine.recus.jours.at(-1).total} aujourd'hui` : "aucun aujourd'hui"} barres={semaine.recus.jours.map((j) => ({ ...j, couleur: C.BLEU }))} />
          <CarteBarres icone="courriel" teinte={C.VERT} titre="Envoyés en 7 jours" valeur={semaine.envoyes.total} note={noteEnvoyes(semaine.envoyes)} barres={semaine.envoyes.jours.map((j) => ({ ...j, couleur: C.VERT }))} />
          <CarteBarres icone="alerte" teinte={echecs.length ? C.ROUGE : C.GRIS} titre="Non livrés" valeur={echecs.length} note={echecs.length ? "à joindre autrement" : "tout est parti"} actif={vue === "ECHEC"} onClick={() => changerVue(vue === "ECHEC" ? "TOUTES" : "ECHEC", true)}
            barres={[{ cle: "echec", total: echecs.length, couleur: C.ROUGE, titre: "Non livrés" }, { cle: "bons", total: conversations.length - echecs.length, couleur: C.GRIS, titre: "Les autres" }]} />
        </div></div>

        <div ref={grille} className={`factures-grille bons-grille${aCote ? "" : " sans-apercu"}`} style={{ scrollMarginTop: 64 }}>
          <section className="factures-liste bons-liste" aria-label="Conversations">
            <div className="barre-liste">
              <div className="vues-bons" role="group" aria-label="Affichage">
                {Object.entries(VUES_TEXTOS).map(([v, { nom }]) => <button key={v} type="button" aria-pressed={vue === v} onClick={() => changerVue(v)}>{nom}<span>{de(v).length}</span></button>)}
              </div>
              <ChampRecherche valeur={texte} onChange={setTexte} placeholder="Client ou numéro…" label="Chercher une conversation" />
            </div>
            {montrees.map((c) => {
              const e = etatConversation(c), choisie = numero === c.telephone && !nouveau;
              return (
                <Link key={c.telephone} id={`fil-${c.telephone}`} className="txt-rang" href={adresse(c.telephone, recherche)} scroll={false} onClick={() => setNouveau(false)} aria-current={choisie || undefined} data-lire={c.nonLus > 0 || undefined}>
                  <Avatar nom={nomConversation(c)} taille={40} />
                  <span className="quoi"><b>{nomConversation(c)}</b><small>{c.dernier.direction === "SORTANT" && "Nous : "}{c.dernier.corps}</small></span>
                  <span className="numero">{c.clientNom && numeroLisible(c.telephone)}</span>
                  <span className="quand">{quandCourt(c.dernier.creeLe, maintenant)}{c.nonLus > 0 ? <b aria-label={`${c.nonLus} à lire`}>{c.nonLus}</b> : <small style={{ "--c": ETATS_CONVERSATION[e].couleur }}>{ETATS_CONVERSATION[e].nom}</small>}</span>
                </Link>
              );
            })}
            {!montrees.length && (
              <div className="vide">
                <span style={{ background: "color-mix(in srgb, var(--success) 16%, transparent)" }}><Icone nom={recherche ? "loupe" : "bulle"} taille={26} couleur="var(--success)" /></span>
                <p>{recherche ? `Aucune conversation avec « ${recherche} ».` : VUES_TEXTOS[vue].vide}</p>
              </div>
            )}
          </section>
          {nouveau ? <NouveauTexto ouvert onFermer={fermer} onEnvoye={ouvrir} /> : fil && <Conversation key={fil.numero} fil={fil} dossiers={dossiers} maintenant={maintenant} ouvert onFermer={fermer} />}
        </div>
      </div>
    </>
  );
}
