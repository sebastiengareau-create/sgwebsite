"use client";

// À côté de la liste : l'avis choisi (ce qu'il dit, quand, pourquoi on l'a reçu,
// et le bouton qui mène où ça se règle), le message à l'équipe, ou une
// notification cédulée. Styles : .facture-apercu et .ntf-apercu, globals.css.

import Link from "next/link";
import { TYPES_NOTIFICATIONS } from "@/lib/typesNotifications";
import { actionAvis, estUrgent, lignesAvis, pourquoi, quandLong, texteAvis, titreAvis, visuelAvis } from "@/lib/notificationsVisuel";
import { depuis } from "../components/Cloche";
import { Icone } from "../components/StyleSection";
import { usePanneauApercu } from "../components/usePanneauApercu";

export function Panneau({ ouvert, onFermer, titre, sous, label, couleur, badge, children }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu ntf-apercu${ouvert ? " ouvert" : ""}`} aria-label={label || titre} style={{ "--c": couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{titre}</h2>{sous && <span>{sous}</span>}</div>
          {badge}
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        {children}
      </aside>
    </>
  );
}

// n : l'avis ; reglages : { coupees, rolesDe(type), changer(type), voirRegles } au
// niveau 4, sinon null
export default function ApercuAvis({ n, ouvert, maintenant, reglages, onLue, onRemettre, onFermer }) {
  const v = visuelAvis(n.type), type = TYPES_NOTIFICATIONS[n.type], lignes = lignesAvis(n), action = actionAvis(n.url);
  const enPhrase = ["MESSAGE", "RAPPEL_CEDULE", "MEMO_RAPPEL"].includes(n.type) || lignes.length < 2;
  const coupe = reglages?.coupees.includes(n.type);
  const ouvrir = (e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey)) onFermer(); onLue(n); };
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={titreAvis(n)} sous={v.label} couleur={v.couleur}
      badge={estUrgent(n) ? <span className="facture-statut retard"><Icone nom="alerte" taille={13} />Urgent</span> : !n.lue && <span className="facture-statut attente">Pas lu</span>}>
      <div className="corps">
        <div className="ntf-contenu">
          <span className="ic"><Icone nom={v.icone} taille={24} couleur="#fff" /></span>
          {!lignes.length ? <p className="sans">Rien d&apos;autre dans cet avis.</p>
            : enPhrase ? <p>{texteAvis(n)}</p>
              : <ul>{lignes.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
        <p className="ntf-quand"><Icone nom="horloge" taille={15} />Reçu {quandLong(n.creeLe, maintenant)}<span suppressHydrationWarning>{depuis(n.creeLe).startsWith("il y a") && `, ${depuis(n.creeLe)}`}</span></p>
        {type && (
          <section>
            <h3>Pourquoi je le reçois</h3>
            <p>{pourquoi(n.type, reglages?.rolesDe(n.type))}</p>
            {reglages && (type.obligatoire ? <p>Ce genre d&apos;avis ne se coupe pas.</p> : (
              <p className="ntf-liens">
                <button type="button" onClick={() => reglages.changer(n.type)}>{coupe ? "Recommencer à le recevoir" : "Ne plus recevoir ce genre d'avis"}</button>
                <button type="button" onClick={reglages.voirRegles}>Qui reçoit quoi</button>
              </p>
            ))}
            {coupe && <p className="coupe"><Icone nom="bloque" taille={15} />Coupé : tu n&apos;en recevras plus.</p>}
          </section>
        )}
      </div>
      <div className="pied">
        {action && <Link href={n.url} className="principal" onClick={ouvrir}>{action}<Icone nom="chevron" taille={17} /></Link>}
        {n.lue
          ? <button type="button" className={action ? "ntf-second" : "principal"} onClick={() => onRemettre(n)}><Icone nom="cloche" taille={16} />Garder à lire</button>
          : <button type="button" className={action ? "ntf-second" : "principal"} onClick={() => onLue(n)}><Icone nom="crochet" taille={16} />Marquer lu</button>}
      </div>
    </Panneau>
  );
}
