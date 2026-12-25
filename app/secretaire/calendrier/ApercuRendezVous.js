"use client";

// Aperçu d'un rendez-vous à côté du calendrier (par-dessus la page au téléphone
// et à la tablette) : le véhicule attendu, l'heure et qui s'en occupe, les
// travaux demandés ou où en est son bon, trois places libres où le déplacer, le
// rappel. Un seul gros bouton, d'après la situation : ouvrir le bon, ou appeler
// le client en retard.
// Styles : .facture-apercu, .bon-apercu, .cli-apercu et .cal-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { heuresFaites, jourBon } from "@/lib/bonsVisuel";
import {
  ETATS_RDV as ETATS, chargeEmploye, dateLocaleDepot, enHeures, estArrive, jourProche, libelleDuree, libelleHeure, libelleRoleCourt, minutesRetard, momentPasse, motifCourt, rdvDeplacable, remarqueMotif,
} from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { nomVehicule } from "@/lib/clientsVisuel";
import { etatFacture } from "@/lib/facturesVisuel";
import { argent } from "@/lib/format";
import { cleJourQuebec } from "@/lib/regroupementDates";
import { MESSAGES_TEXTO, numeroTexto, quandRendezVous } from "@/lib/textos";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import BoutonTexto from "../../components/BoutonTexto";
import FichiersRendezVous from "../../components/FichiersRendezVous";
import { Icone } from "../../components/StyleSection";
import { useDetailApercu, usePanneauApercu } from "../../components/usePanneauApercu";
import { ClicheVehicule, CreditPhoto } from "../FicheVehicule";
import { usePhotoModele } from "../usePhotoModele";
import { Avatar } from "./VuesCalendrier";

const ETAPES = { FAIT: "fait", VIF: "en cours", COMMENCE: "commencé", FAIRE: "à faire" }; // etapesTravaux
const DUREES = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480];

// « 16 oct. », « 12 mai 2025 » si ce n'est pas cette année
function momentVisite(date, aujourdhui) {
  const an = cleJourQuebec(date).slice(0, 4);
  return `${jourBon(date)}${an === aujourdhui.slice(0, 4) ? "" : ` ${an}`}`;
}

// r : le rendez-vous, tel que chargé avec la page ; etat : etatRdv ; initial,
// version : useDetailApercu ; acces : { clients } ; charges : les rendez-vous du
// même jour ; places() : trois places libres ; onChanger({ jour, heure,
// employeId, duree, motif }) et onAgir(méthode, corps, avis) → réussi ou non ;
// message : { texte, alerte }
export default function ApercuRendezVous({ r, etat, initial, version, ouvert, onFermer, ...reste }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail, erreur, reessayer } = useDetailApercu(r.id, `/api/rendezvous/${r.id}`, initial, version);
  const { libelle, icone, classe, couleur } = ETATS[etat];
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu cal-apercu${ouvert ? " ouvert" : ""}`} aria-label={r.nom} style={{ "--c": couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{r.nom}</h2><span title={detail?.adresse || undefined}>{detail?.ville || detail?.adresse || "\u00a0"}</span></div>
          <span className={`facture-statut ${classe}`}><Icone nom={icone} taille={13} />{libelle}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer le rendez-vous">✕</button>
        </header>
        <Contenu key={r.id} {...{ r, etat, d: detail, erreur, reessayer, ...reste }} />
      </aside>
    </>
  );
}

function Contenu({ r, etat, d, erreur, reessayer, acces, nomEntreprise, equipe, employes, charges, regles, maintenant, message, rappelAuto, places, onChanger, onAgir }) {
  const router = useRouter();
  const [modifier, setModifier] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState(null);
  const aujourdhui = cleJourQuebec(maintenant), arrive = estArrive(etat), tard = etat === "RETARD", annule = etat === "ANNULE";
  const deplacable = rdvDeplacable(r), prenom = r.nom.trim().split(/\s+/)[0], tel = r.tel?.replace(/[^\d+]/g, "");
  const assigne = equipe.some((m) => m.id === r.employeId) ? r.employeId : null;

  if (modifier) return <Modifier r={r} employes={employes} onChanger={onChanger} onFermer={() => setModifier(false)} />;

  async function occuper(action) {
    setRefus(null);
    setEnCours(true);
    const reussi = await action();
    setEnCours(false);
    return reussi;
  }
  // Son bon : au nom du client et du véhicule reconnus (rendez-vous pris en ligne)
  async function ouvrirBon(confirmerBonNonFacture = false) {
    setRefus(null);
    setEnCours(true);
    const res = await fetch(`/api/rendezvous/${r.id}/convertir`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmerBonNonFacture, clientId: d.clientId, vehiculeId: d.vehiculeId }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) || {};
    if (res?.ok) return router.push(`/bons/${data.bonId}`);
    setEnCours(false);
    if (!data.bonNonFacture) return setRefus(data.erreur || "Pas de réponse du serveur. Réessaie.");
    if (window.confirm(`${data.erreur}\n\n${QUESTION_BON_NON_FACTURE}`)) return ouvrirBon(true);
  }
  const annuler = () => window.confirm(`Annuler le rendez-vous de ${r.nom} ?`) && occuper(() => onAgir("PATCH", { statut: "ANNULE" }, "Rendez-vous annulé. Sa place est libre."));
  const supprimer = () => window.confirm(`Supprimer pour de bon le rendez-vous de ${r.nom} ?`) && occuper(() => onAgir("DELETE"));

  // Le message de « Écrire », d'après la situation
  const rappel = etat === "PLANIFIE", nomVeh = nomVehicule(r.vehicule);
  const texto = rappel ? MESSAGES_TEXTO.rappelRendezVous({ nom: r.nom, quand: quandRendezVous(r.date), nomEntreprise })
    : tard ? MESSAGES_TEXTO.retardRendezVous({ nom: r.nom, heure: libelleHeure(r.debut), nomEntreprise })
      : etat === "PRET" ? MESSAGES_TEXTO.vehiculePret({ nom: r.nom, vehicule: nomVeh, nomEntreprise }) : `Bonjour ${prenom}, `;
  const rappele = () => rappel && onAgir("PATCH", { rappele: true });

  const appeler = (classe, taille, texte) => (tel ? <a className={classe} href={`tel:${tel}`}><Icone nom="telephone" taille={taille} />{texte}</a> : <button type="button" className={classe} disabled title="Aucun téléphone"><Icone nom="telephone" taille={taille} />{texte}</button>);
  const bon = (classe, taille, court) => (r.bon
    ? <Link className={classe} href={`/bons/${r.bon.id}`}><Icone nom="presse" taille={taille} />{court ? "Voir le bon" : `Voir le bon ${r.bon.numero}`}</Link>
    : <button type="button" className={classe} disabled={enCours || !d} onClick={() => ouvrirBon()}><Icone nom="presse" taille={taille} />{enCours ? "Un instant…" : court ? "Ouvrir le bon" : "Ouvrir son bon de travail"}</button>);
  const ecrire = <><Icone nom="bulle" taille={16} />{rappel ? "Rappeler" : "Écrire"}</>;

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        <Vehicule r={r} d={d} />
        <div className="quand">
          <p className={tard ? "tard" : undefined}><b>{libelleHeure(r.debut)} à {libelleHeure(r.fin)}</b><span>{tard ? `${libelleDuree(minutesRetard(r, maintenant) / 60)} de retard` : jourProche(r.jour, aujourdhui)}</span></p>
          {!annule && (
            <div className="qui-fait" role="group" aria-label="Qui s'en occupe" style={{ "--n": equipe.length < 4 ? equipe.length + 1 : equipe.length < 6 ? 3 : 4 }}>
              {[...equipe, null].map((m) => {
                const charge = m && chargeEmploye(r.jour, charges.filter((x) => x.employeId === m.id), regles);
                return (
                  <button key={m?.id || "personne"} type="button" aria-pressed={assigne === (m?.id || null)} title={m?.nom} style={{ "--q": m?.teinte }} onClick={() => onChanger({ employeId: m?.id || null })}>
                    <Avatar m={m} />{m?.prenom || "Personne"}<small>{charge ? `${libelleDuree(charge.prises)} sur ${Math.round(charge.total * 10) / 10}`.replace(".", ",") : "\u00a0"}</small>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {r.bon?.chronos && d?.bon && <Avancement temps={d.bon.temps} qui={r.bon.chronos} maintenant={maintenant} />}
        <Travaux r={r} d={d} />
        {!arrive && !annule && deplacable && <Ailleurs places={places()} duree={r.duree / 60} aujourdhui={aujourdhui} onChoisir={(p) => onChanger({ jour: p.jour, heure: p.debut })} onAutre={() => setModifier(true)} />}
        <ul className="faits">
          {(rappel || tard) && (r.rappel ? <li><Icone nom="bulle" taille={15} /><span>Rappelé <b>{momentPasse(r.rappel, maintenant)}</b></span></li>
            : <li><Icone nom="bulle" taille={15} /><span>{rappelAuto !== null && numeroTexto(r.tel) && r.jour > aujourdhui ? `Rappel par texto la veille, dès ${libelleHeure(rappelAuto)}` : "Pas encore rappelé"}. <button type="button" disabled={enCours} onClick={() => occuper(() => onAgir("PATCH", { rappele: true }))}>C&apos;est déjà fait</button></span></li>)}
          {r.source === "WEB" && d && <li><Icone nom="globe" taille={15} /><span>Réservé en ligne <b>{momentPasse(d.pris, maintenant)}</b></span></li>}
          {d?.bon?.facture && <li><Icone nom="document" taille={15} /><span>Facture <b>{d.bon.facture.numero}</b>, {argent(d.bon.facture.totalAvecTaxes)} {etatFacture(d.bon.facture) === "PAYEE" ? "payés" : "à recevoir"}</span></li>}
          {d?.derniere && <li><Icone nom="horloge" taille={15} /><span>Dernière visite <Link href={`/bons/${d.derniere.id}`}>{momentVisite(d.derniere.date, aujourdhui)}</Link>{d.derniere.travail && ` : ${d.derniere.travail}`}</span></li>}
        </ul>
        {!d && <p className="attente">{erreur ? <>Le reste n&apos;a pas pu être chargé. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement…"}</p>}
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {annule ? (
          <>
            <button type="button" className="principal" disabled={enCours} onClick={() => occuper(() => onAgir("PATCH", { statut: "CONFIRME" }, "Remis au calendrier."))}><Icone nom="calendrier" taille={18} />Remettre au calendrier</button>
            <div className="liens">{acces.clients && d?.clientId && <Link href={`/secretaire/clients/${d.clientId}`}>Voir sa fiche client</Link>}<button type="button" className="rouge" disabled={enCours} onClick={supprimer}>Supprimer</button></div>
          </>
        ) : (
          <>
            {tard && tel ? appeler("principal", 18, `Appeler ${prenom}`) : bon("principal", 18)}
            <div className="autres">
              {tard && tel ? bon(undefined, 16, true) : appeler(undefined, 16, "Appeler")}
              {numeroTexto(r.tel) ? <BoutonTexto key={etat} telephone={r.tel} message={texto} type={rappel ? "RAPPEL_RDV" : etat === "PRET" ? "VEHICULE_PRET" : "MESSAGE"} clientId={d?.clientId || undefined} bonId={r.bon?.id} rendezVousId={r.id} libelle={ecrire} onOuvert={rappele} onEnvoye={rappele} />
                : d?.courriel ? <a href={`mailto:${d.courriel}`} onClick={rappele}>{ecrire}</a> : <button type="button" disabled title="Ni cellulaire ni courriel">{ecrire}</button>}
              {arrive ? <Link href={`/bons/${r.bon.id}/imprimer`} target="_blank"><Icone nom="imprimante" taille={16} />Imprimer</Link> : <button type="button" onClick={() => setModifier(true)}><Icone nom="crayon" taille={16} />Modifier</button>}
            </div>
            <div className="liens">
              {acces.clients && d?.clientId && <Link href={`/secretaire/clients/${d.clientId}`}>Voir sa fiche client</Link>}
              {arrive && deplacable && <button type="button" onClick={() => setModifier(true)}>Changer l&apos;heure</button>}
              {!r.bon && <button type="button" disabled={enCours} onClick={annuler}>Annuler le rendez-vous</button>}
            </div>
          </>
        )}
      </div>
    </>
  );
}

// Le véhicule attendu, en photo quand il y en a une, et les coordonnées
function Vehicule({ r, d }) {
  const v = r.vehicule, photo = d?.photo || null, modele = usePhotoModele(photo || !d ? null : d.vehicule);
  const reperes = [v?.annee, v?.plaque].filter(Boolean).join(" · ");
  return (
    <>
      <div className={`vehicule${v || photo ? "" : " sans-photo"}`}>
        {(v || photo) && <ClicheVehicule vehicule={v} photo={photo} modele={modele} legende={reperes} />}
        <div>
          <b>{nomVehicule(v) || (v ? "Véhicule à préciser" : "Aucun véhicule précisé")}</b>
          {(photo || modele.photo) && reperes && <span>{reperes}</span>}
          {r.tel ? <a href={`tel:${r.tel.replace(/[^\d+]/g, "")}`}>{r.tel}</a> : <span>Aucun téléphone</span>}
          {d?.courriel && <a href={`mailto:${d.courriel}`} title={d.courriel}>{d.courriel}</a>}
        </div>
      </div>
      <CreditPhoto photo={photo} modele={modele} />
    </>
  );
}

// Quelqu'un y travaille en ce moment. temps : { fait, actifs, prevu }
function Avancement({ temps, qui, maintenant }) {
  const fait = heuresFaites(temps, maintenant), { prevu } = temps, trop = prevu > 0 && fait > prevu;
  return (
    <div className="avance">
      <div><b>Au travail</b><span style={trop ? { color: "var(--danger)" } : undefined}>{libelleDuree(fait)}{prevu > 0 && ` sur ${libelleDuree(prevu)}`}</span></div>
      {prevu > 0 && <i><u style={{ width: `${Math.min(100, (fait / prevu) * 100)}%`, background: trop ? "var(--danger)" : undefined }} /></i>}
      <small><em />{qui.join(" et ")} y {qui.length > 1 ? "travaillent" : "travaille"} en ce moment</small>
    </div>
  );
}

// Les travaux du bon, un à un, ou ceux demandés ; puis ce que le client a
// ajouté : sa remarque, ses photos
function Travaux({ r, d }) {
  const demandes = d?.taches?.length ? d.taches : [motifCourt(r.motif)];
  const travaux = d?.bon?.travaux.length ? d.bon.travaux : demandes.map((nom) => ({ nom }));
  const mot = remarqueMotif(r.motif), remarque = mot && !travaux.some((t) => t.nom.includes(mot)) ? mot : null; // un bon la répète dans son premier travail
  const plusieurs = d?.taches?.length > 0 && !d.bon;
  const photos = d?.fichiers.filter((f) => f.image) || [], documents = d?.fichiers.filter((f) => !f.image) || [];
  return (
    <div className="ensemble">
      <h3><span>{r.bon ? `Bon ${r.bon.numero}` : "Travaux demandés"}</span>{plusieurs && <span>{motifCourt(r.motif)}</span>}</h3>
      {travaux.map((t, i) => (
        <div key={i} className="tr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageTravail(vignetteTravail(t.nom, estVr))} alt="" /><span>{t.nom}</span>{t.etat && <small>{ETAPES[t.etat]}</small>}
        </div>
      ))}
      {(remarque || d?.note || d?.fichiers.length > 0 || d?.ailleurs) && (
        <div className="dit">
          {remarque && <q>{remarque}</q>}
          {d?.note && <span>{d.note}</span>}
          {photos.length > 0 && (
            <div className="photos">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photos.map((f) => <a key={f.id} href={`/api/rendezvous/fichiers/${f.id}`} target="_blank" rel="noopener" title={`${f.nom} : voir en grand`}><img src={`/api/rendezvous/fichiers/${f.id}`} alt={f.nom} /></a>)}
            </div>
          )}
          <FichiersRendezVous fichiers={documents} />
          {d?.ailleurs && <span>{d.ailleurs.length ? `Joint : ${d.ailleurs.join(", ")}` : "Une pièce jointe"}, dans le courriel de confirmation du site.</span>}
        </div>
      )}
    </div>
  );
}

function Ailleurs({ places, duree, aujourdhui, onChoisir, onAutre }) {
  return (
    <div className="ailleurs">
      <b>{places.length ? "Déplacer à la prochaine place libre" : `Aucune place de ${libelleDuree(duree)} d'ici cinq semaines`}</b>
      <div>
        {places.map((p) => <button key={p.jour} type="button" onClick={() => onChoisir(p)}>{jourProche(p.jour, aujourdhui)}, {libelleHeure(p.debut)}</button>)}
        <button type="button" onClick={onAutre}>Autre date</button>
      </div>
    </div>
  );
}

// Le travail, la date, l'heure, la durée et la personne
function Modifier({ r, employes, onChanger, onFermer }) {
  const [choix, setChoix] = useState({ motif: r.motif, jour: r.jour, heure: dateLocaleDepot(r.jour, r.debut).slice(11, 16), duree: String(r.duree), employeId: employes.some((e) => e.id === r.employeId) ? r.employeId : "" });
  const [enCours, setEnCours] = useState(false);
  const changer = (champ) => (e) => setChoix((c) => ({ ...c, [champ]: e.target.value }));
  const durees = [...new Set([...DUREES, r.duree])].sort((a, b) => a - b);
  async function enregistrer(e) {
    e.preventDefault();
    setEnCours(true);
    const reussi = await onChanger({ ...choix, motif: choix.motif.trim(), heure: enHeures(choix.heure), duree: Number(choix.duree) });
    setEnCours(false);
    if (reussi) onFermer();
  }
  return (
    <form className="corps cal-form" onSubmit={enregistrer}>
      <label className="large">Travail demandé<textarea required rows={3} value={choix.motif} onChange={changer("motif")} /></label>
      <label>Date<input type="date" required max="9999-12-31" value={choix.jour} onChange={changer("jour")} /></label>
      <label>Heure<input type="time" required value={choix.heure} onChange={changer("heure")} /></label>
      <label>Durée<select value={choix.duree} onChange={changer("duree")}>{durees.map((m) => <option key={m} value={m}>{libelleDuree(m / 60)}</option>)}</select></label>
      <label>Confié à<select value={choix.employeId} onChange={changer("employeId")}><option value="">Personne</option>{employes.map((e) => <option key={e.id} value={e.id}>{e.nom}{e.role === "MECANICIEN" ? "" : ` (${libelleRoleCourt(e.role)})`}</option>)}</select></label>
      <div className="valider-depense large"><button type="submit" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button><button type="button" onClick={onFermer} disabled={enCours}>Fermer</button></div>
    </form>
  );
}
