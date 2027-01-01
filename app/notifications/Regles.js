"use client";

// Gestion des avis : qui a activé les notifications sur un appareil, et (niveau
// 4) quels rôles reçoivent chaque genre d'avis, avec ses propres choix

import { FAMILLES, estTelephone, nomAppareil, visuelAvis } from "@/lib/notificationsVisuel";
import { TYPES_NOTIFICATIONS } from "@/lib/typesNotifications";
import { dateCourteQuebec } from "@/lib/regroupementDates";
import { Icone } from "../components/StyleSection";
import { Portrait, Puce } from "./pieces";

// onEcrire(id) : sans, la personne n'envoie pas de message. Un appareil où les
// notifications ont été coupées dans ses réglages ne disparaît qu'au prochain
// envoi qui échoue.
export function EquipeAppareils({ equipe, roles, moi, onEcrire }) {
  const sans = equipe.filter((e) => !e.appareils.length), avec = equipe.filter((e) => e.appareils.length);
  const nomRole = (cle) => roles.find((r) => r.cle === cle)?.nom || "";
  const rang = (e) => (
    <div key={e.id} className="ntf-membre">
      <Portrait e={e} />
      <span><b>{e.nom}{e.id === moi && " (toi)"}</b><small>{nomRole(e.role)}</small></span>
      <span className="appareils">{e.appareils.length
        ? e.appareils.map((a) => <span key={a.id} title={`Activé le ${dateCourteQuebec(a.creeLe)}`}><Icone nom={estTelephone(a.appareil) ? "telephone" : "crochet"} taille={14} />{nomAppareil(a.appareil)}<small>depuis le {dateCourteQuebec(a.creeLe)}</small></span>)
        : <small>À la cloche de l&apos;appli seulement</small>}</span>
      {onEcrire && e.id !== moi && <button type="button" onClick={() => onEcrire(e.id)}><Icone nom="courriel" taille={15} />Lui écrire</button>}
    </div>
  );
  return (
    <>
      {sans.length > 0 && <><p className="mois"><i className="rond" style={{ "--c": "#d08a12" }} />Pas encore activées<span>{sans.length}</span></p>{sans.map(rang)}<p className="note">Chacun les active lui-même : il ouvre Notifications dans l&apos;appli, sur son appareil, puis touche « Activer ».</p></>}
      {avec.length > 0 && <><p className="mois"><i className="rond" style={{ "--c": "#2f9e57" }} />Activées<span>{avec.length}</span></p>{avec.map(rang)}</>}
    </>
  );
}

// types : ceux offerts ici ; moi : { role }, ou null (développeur) ; coupees :
// les genres que je ne veux plus
export function QuiRecoitQuoi({ types, roles, rolesParType, coupees, moi, onRole, onMoi }) {
  return Object.entries(FAMILLES).map(([cle, f]) => {
    const deFamille = types.filter((t) => visuelAvis(t).famille === cle);
    if (!deFamille.length) return null;
    return (
      <section key={cle} className="ntf-famille" aria-label={f.nom}>
        <p className="mois"><i className="rond" style={{ "--c": f.couleur }} />{f.nom}</p>
        {deFamille.map((type) => {
          const t = TYPES_NOTIFICATIONS[type], coches = rolesParType[type] || [];
          const pourMoi = moi && (t.concerne || coches.includes(moi.role));
          return (
            <div key={type} className="ntf-regle">
              <span className="ic" style={{ "--c": f.couleur }}><Icone nom={visuelAvis(type).icone} taille={18} couleur="#fff" /></span>
              <div>
                <b>{t.label}</b>
                <small>{t.description}</small>
                {t.concerne && <small className="toujours"><Icone nom="personne" taille={14} /><span>Toujours : {t.concerne.charAt(0).toLowerCase() + t.concerne.slice(1)}</span></small>}
                {t.parRole && <div className="ntf-puces" role="group" aria-label={`Rôles qui reçoivent : ${t.label}`}>{roles.map((r) => <Puce key={r.cle} coche actif={coches.includes(r.cle)} onClick={() => onRole(type, r.cle)}>{r.nom}</Puce>)}</div>}
              </div>
              {moi && (t.obligatoire ? <em>Toujours reçu</em> : pourMoi
                ? <label><input type="checkbox" checked={!coupees.includes(type)} onChange={() => onMoi(type)} />Pour moi</label>
                : <em>Pas pour ton rôle</em>)}
            </div>
          );
        })}
      </section>
    );
  });
}
