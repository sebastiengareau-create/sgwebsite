"use client";

// À côté de la liste des rappels : le client choisi avec le courriel exact
// qu'il recevra (ou quoi lui dire au téléphone), la relecture de tout l'envoi,
// ou les réglages. Styles : .rap-* et .ntf-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { dateFacture } from "@/lib/facturesVisuel";
import { nombre } from "@/lib/format";
import { ETATS_RAPPEL, moisSansVisite, textePlusDe } from "@/lib/rappelsVisuel";
import { MESSAGES_TEXTO, numeroTexto } from "@/lib/textos";
import BoutonTexto from "../../../components/BoutonTexto";
import Panneau from "../../../components/PanneauApercu";
import { Icone } from "../../../components/StyleSection";
import { ImageVehicule } from "../VisuelClient";

const Refus = ({ message }) => (message?.alerte ? <p className="refus" role="alert">{message.texte}</p> : null);

function Courriel({ a, t }) {
  return (
    <div className="rap-courriel">
      <p><span>À</span>{a}</p>
      <p><span>Objet</span><b>{t.sujet}</b></p>
      <div>{t.texte}</div>
      <small>Suivi des coordonnées de l&apos;entreprise et du lien pour se désabonner.</small>
    </div>
  );
}

export function ApercuRappel({ c, ouvert, occupe, message, courriel, nomEntreprise, acces, maintenant, onEnvoyer, onJoint, onFermer }) {
  const e = ETATS_RAPPEL[c.etat], tel = c.telephone?.replace(/[^\d+]/g, "");
  const ecrit = c.etat === "PRET" && courriel;
  const prenom = c.nom.trim().split(/\s+/)[0];
  const texto = c.etat !== "DESABONNE" && numeroTexto(c.telephone);
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={c.nom} sous={`Aucune visite depuis ${textePlusDe(moisSansVisite(c, maintenant))}`} couleur={e.couleur} classe="rap-apercu"
      badge={c.etat === "PRET" && !courriel ? null : <span className={`facture-statut ${e.classe}`}><Icone nom={e.icone} taille={13} />{e.nom}</span>}>
      <div className="corps">
        {c.vehicules.map((v) => (
          <div key={v.id} className="rap-vehicule">
            <span className="im"><ImageVehicule v={v} /></span>
            <div>
              <b>{v.vehicule}</b>
              <small>{[v.plaque, v.kilometrage && `${nombre(v.kilometrage, 0)} km`].filter(Boolean).join(" · ")}</small>
              <p>Dernière visite le {dateFacture(v.derniereVisite, maintenant)}{acces.bons && <>, <Link href={`/bons/${v.bon.id}`}>bon {v.bon.numero}</Link></>}</p>
              {v.bon.travaux.length > 0 && <ul>{v.bon.travaux.map((t, i) => <li key={i}>{t}</li>)}</ul>}
              {v.aSurveiller.length > 0 && <ul className="points">{v.aSurveiller.map((p, i) => <li key={i}>{p.libelle}<small>à surveiller</small></li>)}</ul>}
            </div>
          </div>
        ))}
        {ecrit ? <Courriel a={c.courriel} t={c.courrielTexte} /> : (
          <section>
            <h3>{c.etat === "DESABONNE" ? "Il ne veut plus de courriels" : c.etat === "PRET" ? "Courriels pas configurés ici" : "Aucun courriel à son dossier"}</h3>
            <p>{c.etat === "DESABONNE" ? "Ni courriel ni texto de relance, donc. Un appel reste permis." : "Un appel ou un texto fait le même travail. Une fois joint, note-le : il sort de la liste jusqu'à sa prochaine visite."}</p>
          </section>
        )}
      </div>
      <div className="pied">
        <Refus message={message} />
        {ecrit ? <button type="button" className="principal" onClick={onEnvoyer} disabled={occupe}><Icone nom="courriel" taille={18} />{occupe ? "Envoi…" : `Envoyer à ${prenom}`}</button>
          : tel ? <a className="principal" href={`tel:${tel}`}><Icone nom="telephone" taille={18} />Appeler {prenom}</a>
            : <Link className="principal" href={`/secretaire/clients/${c.id}`}><Icone nom="crayon" taille={17} />Compléter sa fiche</Link>}
        <div className="autres">
          {ecrit && (tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>)}
          {texto && <BoutonTexto telephone={c.telephone} message={MESSAGES_TEXTO.rappelEntretien({ nom: c.nom, vehicule: c.vehicules[0].vehicule, nomEntreprise })} type="RAPPEL" clientId={c.id} libelle={<><Icone nom="bulle" taille={16} />Texto</>} />}
          <button type="button" onClick={onJoint} disabled={occupe} title="Rien n'est envoyé : il sort de la liste jusqu'à sa prochaine visite"><Icone nom="crochet" taille={16} />Déjà joint</button>
        </div>
        <div className="liens">
          <Link href={`/secretaire/clients/${c.id}`}>{c.etat === "SANS_COURRIEL" ? "Ajouter son courriel" : "Voir sa fiche"}</Link>
          {acces.calendrier && <Link href={`/secretaire/calendrier/nouveau?client=${c.id}`}>Donner un rendez-vous</Link>}
        </div>
      </div>
    </Panneau>
  );
}

// Tout l'envoi, un courriel à la fois, avant le dernier clic
export function EnvoiRappels({ liste, ouvert, occupe, message, maintenant, onRetirer, onEnvoyer, onFermer }) {
  const [rang, setRang] = useState(0);
  const i = Math.min(rang, liste.length - 1), c = liste[i], n = liste.length;
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={n > 1 ? `${n} rappels à envoyer` : "Un rappel à envoyer"} sous="Relis-les ici avant l'envoi" label="Envoi des rappels" classe="rap-apercu">
      {n > 1 && (
        <div className="rap-tour">
          <button type="button" onClick={() => setRang(i - 1)} disabled={i === 0} aria-label="Courriel précédent"><Icone nom="chevron" taille={18} /></button>
          <p aria-live="polite"><b>{c.nom}</b><span>{i + 1} sur {n}, {textePlusDe(moisSansVisite(c, maintenant))} sans visite</span></p>
          <button type="button" onClick={() => setRang(i + 1)} disabled={i === n - 1} aria-label="Courriel suivant"><Icone nom="chevron" taille={18} /></button>
        </div>
      )}
      <div className="corps"><Courriel a={c.courriel} t={c.courrielTexte} /></div>
      <div className="pied">
        <Refus message={message} />
        <button type="button" className="principal" onClick={onEnvoyer} disabled={occupe}><Icone nom="courriel" taille={18} />{occupe ? "Envoi…" : n > 1 ? `Envoyer les ${n} rappels` : "Envoyer le rappel"}</button>
        <button type="button" className="ntf-second" onClick={() => onRetirer(c.id)} disabled={occupe}>Ne pas l&apos;envoyer à {c.nom}</button>
      </div>
    </Panneau>
  );
}

export function ReglagesRappels({ reglages, prets, parJour, courriel, peutRegler, ouvert, occupe, message, onEnregistrer, onFermer }) {
  const [mois, setMois] = useState(String(reglages.mois));
  const [lien, setLien] = useState(reglages.lien);
  const [auto, setAuto] = useState(reglages.auto);
  const change = mois !== String(reglages.mois) || lien !== reglages.lien || auto !== reglages.auto;
  if (!peutRegler) {
    return (
      <Panneau ouvert={ouvert} onFermer={onFermer} titre="Réglages des rappels" sous="Un gérant peut les changer">
        <div className="corps"><section><h3>Délai</h3><p>Un client est à relancer après {reglages.mois} mois sans visite.</p></section><section><h3>Envoi</h3><p>{reglages.auto ? `Les courriels partent tout seuls, au plus ${parJour} clients par jour.` : "Les courriels partent seulement quand on les envoie d'ici."}</p></section></div>
      </Panneau>
    );
  }
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Réglages des rappels" sous="Pour toute l'équipe">
      <form className="ntf-form" onSubmit={(e) => { e.preventDefault(); onEnregistrer({ mois, lien, ...(auto !== reglages.auto && { auto }) }); }}>
        <div className="corps">
          <label>Relancer après combien de mois sans visite
            <input className="champ" type="number" inputMode="numeric" min={1} max={36} value={mois} onChange={(e) => setMois(e.target.value)} required />
          </label>
          <label>Lien pour prendre rendez-vous en ligne <i>(facultatif)</i>
            <input className="champ" type="url" placeholder="https://…" value={lien} onChange={(e) => setLien(e.target.value)} />
          </label>
          <small>Ajouté au courriel, avec le téléphone de l&apos;entreprise.</small>
          <label className="rap-auto"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} disabled={!auto && !courriel} /><span>Envoyer les rappels tout seuls<small>{courriel || auto ? `Chaque jour, de 9 h à 17 h, au plus ${parJour} clients.` : "Les courriels ne sont pas configurés sur cette installation."}</small></span></label>
          {auto && !reglages.auto && prets > 0 && <p className="ntf-mot"><Icone nom="courriel" taille={15} /><span>{prets > 1 ? `Les ${pluriel(prets, "rappel")} prêts partiront` : "Le rappel prêt partira"} sans que personne les relise, dès la prochaine heure ouvrable.</span></p>}
        </div>
        <div className="pied">
          <Refus message={message} />
          <button type="submit" className="principal" disabled={occupe || !change}>{occupe ? "Un instant…" : "Enregistrer"}</button>
        </div>
      </form>
    </Panneau>
  );
}
