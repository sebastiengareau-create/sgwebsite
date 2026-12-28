"use client";

// Aperçu d'un client à côté du tableau (par-dessus la page au téléphone et à la
// tablette) : ses véhicules, son rendez-vous, où en est son bon, ce qu'il doit,
// ou sa dernière visite — à choisir en haut —, ce qu'il a payé et ses
// habitudes. Une chose à la fois, et un seul gros bouton, d'après la situation.
// Le rappel se lit avant de partir : rien n'est envoyé sans un dernier clic.
// Styles : .facture-apercu, .bon-apercu, .fourn-apercu et .cli-apercu,
// globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QUESTION_BON_NON_FACTURE } from "@/lib/bonsNonFactures";
import { heureBon, jourBon, pluriel } from "@/lib/bonsVisuel";
import { estVr } from "@/lib/client";
import {
  ETATS_CLIENT as ETATS, dureeRendezVous, etatTravaux, facturesEnRetard, joursChezNous, moisSans, momentRendezVous, nomCourtVehicule, nomVehicule, plusGrandRetard, totalDu, vehiculeEtat,
} from "@/lib/clientsVisuel";
import { dateFacture, joursRetard } from "@/lib/facturesVisuel";
import { argent, nombre } from "@/lib/format";
import { cleJourQuebec, decalerCle } from "@/lib/regroupementDates";
import { MESSAGES_TEXTO, numeroTexto, quandRendezVous } from "@/lib/textos";
import BoutonTexto from "../../components/BoutonTexto";
import FormulaireEncaissement from "../../components/FormulaireEncaissement";
import { Icone } from "../../components/StyleSection";
import { useDetailApercu, usePanneauApercu } from "../../components/usePanneauApercu";
import { ClicheVehicule, CreditPhoto } from "../FicheVehicule";
import { usePhotoModele } from "../usePhotoModele";
import { FormulaireCorrection } from "./FormulaireClient";
import { EtapesBon, ImageVehicule } from "./VisuelClient";

const HAUTEUR = 40; // de la plus haute barre des années, en pixels
const MAX_RELANCES = 3; // véhicules à relancer montrés d'un coup
const TRAVAIL = { FAIT: ["ok", "fait"], VIF: ["moitie", "au travail"], COMMENCE: ["moitie", "commencé"], FAIRE: ["", "à faire"] };

// Le texte de l'état, en haut à droite
function etatApercu(c, etat, maintenant) {
  const tard = etat === "DOIT" && facturesEnRetard(c, maintenant).length > 0;
  return { ...ETATS[etat], ...(tard && { pastille: "Paiement en retard", icone: "alerte", classe: "retard" }) };
}
async function envoyer(adresse, corps) {
  const res = await fetch(adresse, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  if (!res?.ok) throw Object.assign(new Error(data.erreur || "Pas de réponse du serveur. Réessaie."), { data });
  return data;
}

// c : le client, tel que chargé avec la page ; etat : la situation montrée ;
// initial, version : useDetailApercu ; acces : { bons, calendrier } ; ouvert :
// par-dessus la page, sur un petit écran ; message : { texte, alerte } ;
// onChange(message) : quelque chose a changé
export default function ApercuClient({ c, etat, onEtat, initial, version, acces, comptesTresorerie, nomEntreprise, ouvert, maintenant, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail, erreur, reessayer } = useDetailApercu(c.id, `/api/clients/${c.id}`, initial, version);
  const pastille = etatApercu(c, etat, maintenant);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu${ouvert ? " ouvert" : ""}`} aria-label={c.nom} style={{ "--c": pastille.couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{c.nom}</h2><span>{[`Client ${String(c.numero || "").replace(/^CLI-/, "")}`.trim(), detail && `depuis ${detail.depuis}`].filter(Boolean).join(c.numero ? ", " : " ")}</span></div>
          <span className={`facture-statut ${pastille.classe}`}><Icone nom={pastille.icone} taille={13} />{pastille.pastille}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer le client">✕</button>
        </header>
        <Contenu
          key={[c.id, etat, c.rdv?.id, ...(c.du || []).map((f) => f.id)].join(" ")}
          {...{ c, d: detail, erreur, reessayer, etat, onEtat, acces, comptesTresorerie, nomEntreprise, maintenant, message, onChange }}
        />
      </aside>
    </>
  );
}

// À côté de sa fiche complète : le même, sans ce que la fiche montre déjà.
// detail : apercuDuClient, relu avec la page ; onModifier : ouvrir le
// formulaire de la fiche
export function CoteClient({ c, detail, onModifier, ...reste }) {
  const { etat, maintenant } = reste, pastille = etatApercu(c, etat, maintenant);
  return (
    <aside className="facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu nbon-apercu" aria-label="Sa situation" style={{ "--c": pastille.couleur }}>
      <header>
        <div><h2>Sa situation</h2><span>Client depuis {detail.depuis}</span></div>
        <span className={`facture-statut ${pastille.classe}`}><Icone nom={pastille.icone} taille={13} />{pastille.pastille}</span>
      </header>
      <Contenu key={[etat, c.rdv?.id, ...(c.du || []).map((f) => f.id)].join(" ")} {...{ c, d: detail, ...reste }} surFiche={{ onModifier }} />
    </aside>
  );
}

function Contenu({ c, d, erreur, reessayer, etat, onEtat, acces, comptesTresorerie, nomEntreprise, maintenant, message, onChange, surFiche }) {
  const router = useRouter();
  const du = c.du || [], tard = facturesEnRetard(c, maintenant);
  const concerne = vehiculeEtat(c, etat);
  const [choisi, setChoisi] = useState(null); // un autre véhicule du dossier
  const [pris, setPris] = useState(() => du.map((f) => f.id)); // factures à encaisser
  const [panneau, setPanneau] = useState(null); // « encaisser », « rappel » ou « corriger »
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState(null);
  const vehicule = c.vehicules?.find((v) => v.id === choisi) || concerne;
  const fait = (avis) => { setPanneau(null); setRefus(null); onChange(avis); };
  const ouvrirPanneau = (nom) => { setRefus(null); setPanneau(nom); };

  if (panneau === "corriger") {
    return d ? <div className="corps corriger"><FormulaireCorrection client={d.coordonnees} onCorrige={() => fait({ texte: "Coordonnées corrigées." })} onAnnuler={() => setPanneau(null)} /></div> : <p className="attente">Un instant…</p>;
  }

  const factures = du.filter((f) => pris.includes(f.id));
  const total = factures.reduce((s, f) => s + f.solde, 0);
  const tel = c.telephone?.replace(/[^\d+]/g, "");
  const prenom = c.nom.trim().split(/\s+/)[0];
  const { rdv } = c;

  // Le bon du rendez-vous, comme dans le calendrier
  async function ouvrirBon(confirmerBonNonFacture = false) {
    setRefus(null);
    setEnCours(true);
    try {
      const { bonId } = await envoyer(`/api/rendezvous/${rdv.id}/convertir`, { confirmerBonNonFacture, clientId: c.id, vehiculeId: rdv.vehiculeId });
      router.push(`/bons/${bonId}`);
    } catch (e) {
      setEnCours(false);
      if (!e.data?.bonNonFacture) return setRefus(e.message);
      if (window.confirm(`${e.message}\n\n${QUESTION_BON_NON_FACTURE}`)) return ouvrirBon(true);
    }
  }
  // → le message d'erreur, ou null (FormulaireEncaissement)
  async function encaisser(paiements) {
    try {
      const { payees, credit, avertissementComptable } = await envoyer(`/api/clients/${c.id}/encaisser`, { factureIds: factures.map((f) => f.id), paiements });
      const recu = paiements.reduce((s, p) => s + p.montant, 0);
      const texte = `${argent(recu)} encaissés${payees ? ` : ${payees > 1 ? `${payees} factures payées` : "facture payée"} au complet` : ""}.${credit > 0.005 ? ` ${argent(credit)} gardés en crédit.` : ""}${avertissementComptable ? ` Aucune écriture comptable créée : ${avertissementComptable}.` : ""}`;
      fait({ texte, alerte: !!avertissementComptable });
      return null;
    } catch (e) {
      if (e.data?.commence) onChange({ texte: e.message, alerte: true }); // une partie est passée
      return e.message;
    }
  }
  async function envoyerRappel() {
    setRefus(null);
    setEnCours(true);
    try {
      const { envoyes, echecs } = await envoyer("/api/rappels-entretien", { vehiculeIds: d.rappel.vehiculeIds });
      if (!envoyes) throw new Error(echecs.length ? `Le courriel à ${echecs[0].a} a été refusé.` : "Ce rappel n'est plus à envoyer : rafraîchis la page.");
      fait({ texte: `Rappel envoyé à ${d.rappel.a}.` });
    } catch (e) {
      setRefus(e.message);
    } finally {
      setEnCours(false);
    }
  }

  const Bouton = ({ icone, children, ...props }) => (props.href ? <Link className="principal" {...props}><Icone nom={icone} taille={18} />{children}</Link> : <button type="button" className="principal" {...props}><Icone nom={icone} taille={18} />{children}</button>);
  const fiche = `/secretaire/clients/${c.id}`;
  const appeler = tel && <a className="principal" href={`tel:${tel}`}><Icone nom="telephone" taille={18} />Appeler {prenom}</a>;
  const nouveauBon = acces.bons && Bouton({ icone: "presse", href: `/secretaire/nouveau?client=${c.id}`, children: "Nouveau bon de travail" });
  let principal;
  if (etat === "ATTENDU" && rdv.bonId) principal = Bouton({ icone: "presse", href: `/bons/${rdv.bonId}`, children: "Ouvrir son bon de travail" });
  else if (etat === "ATTENDU" && acces.calendrier) principal = Bouton({ icone: "presse", onClick: () => ouvrirBon(), disabled: enCours, children: enCours ? "Un instant…" : "Ouvrir son bon de travail" });
  else if (etat === "CHEZ") principal = Bouton({ icone: "presse", href: `/bons/${c.bons[0].id}`, children: `Voir le bon ${c.bons[0].numero}` });
  else if (etat === "DOIT" && acces.bons) principal = Bouton({ icone: "banque", onClick: () => ouvrirPanneau("encaisser"), disabled: !factures.length, children: `Encaisser${factures.length ? ` · ${argent(total)}` : ""}` });
  else if (etat === "RELANCER") principal = d?.rappel ? Bouton({ icone: "courriel", onClick: () => ouvrirPanneau("rappel"), children: "Préparer le rappel" }) : d && appeler;
  else if (etat === "JOUR") principal = nouveauBon;

  // Le message de « Écrire », d'après la situation
  const nomVeh = nomVehicule(vehicule);
  const texto = etat === "ATTENDU" ? ["RAPPEL_RDV", MESSAGES_TEXTO.rappelRendezVous({ nom: c.nom, quand: quandRendezVous(rdv.date), nomEntreprise })]
    : etat === "CHEZ" && c.bons[0].etat === "PRET" ? ["VEHICULE_PRET", MESSAGES_TEXTO.vehiculePret({ nom: c.nom, vehicule: nomVeh, nomEntreprise })]
      : etat === "RELANCER" && d && !d.desabonne ? ["RAPPEL", MESSAGES_TEXTO.rappelEntretien({ nom: c.nom, vehicule: nomVeh, nomEntreprise })] : ["MESSAGE", `Bonjour ${prenom}, `];

  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        <Vehicule c={c} v={vehicule} fiche={d?.vehicules[vehicule?.id]} />
        {!surFiche && c.vehicules?.length > 1 && (
          <div className="cli-vehs" role="group" aria-label="Ses véhicules">
            {c.vehicules.map((v) => <button key={v.id} type="button" aria-pressed={v.id === vehicule?.id} onClick={() => setChoisi(v.id)} title={[v.annee, nomVehicule(v), v.plaque].filter(Boolean).join(" ")}><ImageVehicule v={{ genre: v.genre }} />{nomCourtVehicule(v, estVr) || "Véhicule"}</button>)}
          </div>
        )}
        <Onglets c={c} etat={etat} onEtat={onEtat} maintenant={maintenant} />
        {etat === "ATTENDU" && <RendezVous c={c} />}
        {etat === "CHEZ" && c.bons.map((b, i) => <Bon key={b.id} b={b} v={c.vehicules?.length > 1 && c.vehicules.find((x) => x.id === b.vehiculeId)} detail={i === 0} maintenant={maintenant} />)}
        {etat === "DOIT" && (
          <div className="ensemble">
            <h3><span>Ses factures impayées</span>{du.length > 1 && acces.bons && <button type="button" onClick={() => setPris(pris.length === du.length ? [] : du.map((f) => f.id))}>{pris.length === du.length ? "Rien cocher" : "Tout cocher"}</button>}</h3>
            {du.map((f) => {
              const retard = tard.includes(f) ? joursRetard(f, maintenant) : 0;
              const ligne = <><span>{f.numero}<small className={retard ? "danger" : undefined}>{retard ? `${pluriel(retard, "jour")} de retard` : `facturée le ${dateFacture(f.dateEmission, maintenant)}`}</small></span><b>{argent(f.solde)}</b></>;
              return acces.bons
                ? <label key={f.id}><input type="checkbox" checked={pris.includes(f.id)} onChange={() => setPris(pris.includes(f.id) ? pris.filter((x) => x !== f.id) : [...pris, f.id])} disabled={panneau === "encaisser"} />{ligne}</label>
                : <div key={f.id} className="rangee">{ligne}</div>;
            })}
          </div>
        )}
        {etat === "RELANCER" && c.loin.slice(0, MAX_RELANCES).map((l) => <Relance key={l.id} l={l} v={c.loin.length > 1 && c.vehicules?.find((v) => v.id === l.id)} maintenant={maintenant} />)}
        {etat === "RELANCER" && d && <p className="cli-mot">{d.rappel ? <>Le rappel part par courriel, <b>une seule fois par visite</b>. Tu le relis avant l&apos;envoi.</> : d.desabonne ? "Ce client ne veut plus de courriels de promotion ni de rappel." : c.courriel ? "L'envoi de courriels n'est pas configuré : un appel fera l'affaire." : "Pas de courriel au dossier : un appel fera l'affaire."}</p>}
        {etat === "JOUR" && d && <DerniereVisite derniere={d.derniere} maintenant={maintenant} />}
        {d ? <Habitudes c={c} d={d} sansAnnees={!!surFiche} /> : <p className="attente">{erreur ? <>Le reste du dossier n&apos;a pas pu être chargé. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement du dossier…"}</p>}
      </div>
      <div className="pied">
        {refus && <p className="refus" role="alert">{refus}</p>}
        {panneau === "encaisser" ? <FormulaireEncaissement comptesTresorerie={comptesTresorerie} solde={Math.round(total * 100) / 100} factures={factures.length} excedentEnCredit onConfirmer={encaisser} onAnnuler={() => setPanneau(null)} />
          : panneau === "rappel" && d?.rappel ? (
            <div className="cli-rappel">
              <p>À {d.rappel.a}<b>{d.rappel.sujet}</b></p>
              <div>{d.rappel.texte}</div>
              <div className="valider-depense">
                <button type="button" onClick={envoyerRappel} disabled={enCours}>{enCours ? "Envoi…" : "Envoyer le rappel"}</button>
                <button type="button" onClick={() => setPanneau(null)} disabled={enCours}>Plus tard</button>
              </div>
            </div>
          ) : (
            <>
              {principal}
              <div className="autres">
                {tel ? <a href={`tel:${tel}`}><Icone nom="telephone" taille={16} />Appeler</a> : <button type="button" disabled title="Aucun téléphone à sa fiche"><Icone nom="telephone" taille={16} />Appeler</button>}
                {numeroTexto(c.telephone) ? <BoutonTexto key={etat} telephone={c.telephone} message={texto[1]} type={texto[0]} clientId={c.id} bonId={etat === "CHEZ" ? c.bons[0].id : undefined} rendezVousId={etat === "ATTENDU" ? rdv.id : undefined} libelle={<><Icone nom="bulle" taille={16} />Écrire</>} />
                  : c.courriel ? <a href={`mailto:${c.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a> : <button type="button" disabled title="Ni téléphone ni courriel à sa fiche"><Icone nom="bulle" taille={16} />Écrire</button>}
                <button type="button" onClick={() => (surFiche ? surFiche.onModifier("coordonnees") : ouvrirPanneau("corriger"))}><Icone nom="crayon" taille={16} />Corriger</button>
              </div>
              {!surFiche && (
                <div className="liens">
                  <Link href={fiche}>Voir la fiche complète</Link>
                  {!rdv && acces.calendrier ? <Link href={`/secretaire/calendrier/nouveau?client=${c.id}`}>Donner un rendez-vous</Link> : etat !== "JOUR" && acces.bons && <Link href={`/secretaire/nouveau?client=${c.id}`}>Nouveau bon</Link>}
                </div>
              )}
            </>
          )}
      </div>
    </>
  );
}

// Son véhicule, en photo quand il y en a une (sinon celle du même modèle, ou
// un dessin), et ses coordonnées. fiche : ficheVehicule, avec le détail
function Vehicule({ c, v, fiche }) {
  const photo = v?.photo ? { ...v.photo, ici: false } : null;
  const modele = usePhotoModele(photo || !fiche ? null : fiche);
  const reperes = [v?.annee, v?.plaque].filter(Boolean).join(" · ");
  const illustre = photo || modele.photo;
  return (
    <>
      <div className={`vehicule${v ? "" : " sans-photo"}`}>
        {v && <ClicheVehicule vehicule={v} photo={photo} modele={modele} legende={reperes} />}
        <div>
          <b>{v ? nomVehicule(v) || "Véhicule à préciser" : "Aucun véhicule au dossier"}</b>
          {illustre && reperes && <span>{reperes}</span>}
          {c.telephone ? <a href={`tel:${c.telephone.replace(/[^\d+]/g, "")}`}>{c.telephone}</a> : <span>Aucun téléphone</span>}
          {c.courriel ? <a href={`mailto:${c.courriel}`} title={c.courriel}>{c.courriel}</a> : <span>Pas de courriel au dossier</span>}
          {(c.ville || c.adresse) && <span title={[c.adresse, c.ville].filter(Boolean).join(", ")}>{c.ville || c.adresse}</span>}
        </div>
      </div>
      <CreditPhoto photo={photo} modele={modele} />
    </>
  );
}

// Attendu (ou à relancer), chez nous, à recevoir
function Onglets({ c, etat, onEtat, maintenant }) {
  const jour = cleJourQuebec(maintenant), bon = c.bons?.[0], retard = plusGrandRetard(c, maintenant);
  const cle = c.rdv && cleJourQuebec(c.rdv.date);
  const onglets = [
    c.loin?.length && !c.rdv ? ["RELANCER", `${moisSans(c, maintenant)} mois`, "sans visite"]
      : ["ATTENDU", c.rdv && (cle === jour ? "Auj." : cle === decalerCle(jour, 1) ? "Demain" : jourBon(c.rdv.date)), c.rdv && `à ${heureBon(c.rdv.date)}`],
    ["CHEZ", bon && (joursChezNous(bon, maintenant) > 0 ? pluriel(joursChezNous(bon, maintenant), "jour") : "Auj."), bon && etatTravaux(bon)],
    ["DOIT", c.du?.length && argent(totalDu(c), 0), c.du?.length && (retard ? `${retard} j de retard` : "à temps"), retard > 0],
  ];
  return (
    <div className="onglets" role="group" aria-label="Situation de ce client">
      {onglets.map(([e, valeur, note, alerte]) => (
        <button key={e} type="button" disabled={!valeur} aria-pressed={etat === e} style={{ "--c": ETATS[e].couleur }} onClick={() => onEtat(e)}>
          {e === "ATTENDU" ? ETATS[e].pastille : ETATS[e].nom}<b>{valeur || (e === "DOIT" ? "Rien" : "Non")}</b><small className={alerte ? "danger" : undefined}>{note || "\u00a0"}</small>
        </button>
      ))}
    </div>
  );
}

function RendezVous({ c }) {
  const { rdv, suite = [] } = c;
  return (
    <div className="ensemble">
      <h3><span>{momentRendezVous(rdv.date)}</span><span>{[rdv.duree && dureeRendezVous(rdv.duree), rdv.qui].filter(Boolean).join(", ") || (rdv.bon && `Bon ${rdv.bon}`)}</span></h3>
      <div className="rangee"><b>{rdv.motif}</b></div>
      {(rdv.taches || []).map((t, i) => <div key={i} className="rangee"><span>{t}</span></div>)}
      {rdv.web && <p className="cli-mot">Rendez-vous pris en ligne par le client.</p>}
      {suite.length > 0 && <p className="cli-mot">Aussi attendu {suite.map((s) => `le ${jourBon(s.date)}`).join(", ")}.</p>}
    </div>
  );
}

// Son bon ouvert, travail par travail ; detail : le premier, les autres en
// résumé. v : le véhicule, s'il en a plusieurs
function Bon({ b, v, detail, maintenant }) {
  return (
    <div className="ensemble">
      <h3><span>{detail ? `Bon ${b.numero}` : <Link href={`/bons/${b.id}`}>Bon {b.numero}</Link>}{v && `, ${nomCourtVehicule(v, estVr)}`}</span><span>{b.montant > 0 && argent(b.montant)}</span></h3>
      <div className="arrivee"><p><span>Chez nous depuis {joursChezNous(b, maintenant) > 0 ? `le ${jourBon(b.arrivee)}` : heureBon(b.arrivee)}</span><b>{etatTravaux(b)}</b></p><EtapesBon travaux={b.travaux} /></div>
      {detail && (b.travaux || []).map((t, i) => {
        const [classe, dit] = TRAVAIL[t.etat];
        return <div key={i} className="rangee"><span className="tache"><i className={`pt ${classe}`} aria-hidden="true">{classe === "ok" && "✓"}</i>{t.nom}</span><small>{t.etat === "FAIT" || t.etat === "FAIRE" ? dit : t.qui || dit}</small></div>;
      })}
    </div>
  );
}

function Relance({ l, v, maintenant }) {
  return (
    <div className="ensemble">
      <h3><span>{v ? `${nomCourtVehicule(v, estVr)}, vu le ` : "Dernière visite le "}{dateFacture(l.visite, maintenant)}</span>{l.km && <span>{nombre(l.km, 0)} km</span>}</h3>
      {l.travail && <div className="rangee"><span>{l.travail}</span><small>fait</small></div>}
      {(l.points || []).map((p, i) => <div key={i} className="rangee"><span>{p}</span><small className="danger">à surveiller</small></div>)}
    </div>
  );
}

function DerniereVisite({ derniere: v, maintenant }) {
  if (!v) return <div className="ensemble"><h3><span>Aucune visite encore</span></h3></div>;
  return (
    <div className="ensemble">
      <h3><span><Link href={`/bons/${v.bonId}`}>Dernière visite</Link> le {dateFacture(v.date, maintenant)}</span><span>{argent(v.total)}</span></h3>
      {v.travaux.slice(0, 4).map((t, i) => <div key={i} className="rangee"><span>{t}</span><small>{i === 0 && (v.payee ? "payé" : "à payer")}</small></div>)}
      {v.travaux.length > 4 && <p className="cli-mot">Et {pluriel(v.travaux.length - 4, "autre")}.</p>}
    </div>
  );
}

// Ce qu'il a payé, année par année (sansAnnees : la fiche les montre déjà), et
// ses habitudes
function Habitudes({ c, d, sansAnnees }) {
  const haut = Math.max(...d.annees.map((a) => a.total), 1);
  const paie = d.paie === null ? null : d.paie < 1 ? "le jour même" : `${pluriel(d.paie, "jour")} après la facture`;
  return (
    <div className="annee">
      <p><b>{argent(d.total, 0)}</b><span>payés depuis {d.depuis}</span></p>
      {!sansAnnees && d.annees.length > 1 && (
        <div className="mois ans" style={{ "--n": d.annees.length }} aria-hidden="true">
          {d.annees.map(({ an, total }) => <span key={an} title={`${an} : ${argent(total, 0)}`}><u style={{ height: Math.max(2, (total / haut) * HAUTEUR) }} />{an}</span>)}
        </div>
      )}
      {(d.visites > 0 || paie || c.garantie || d.credit > 0.005) && (
        <ul>
          {d.visites > 0 && <li><Icone nom="horloge" taille={15} /><span><b>{pluriel(d.visites, "visite")}</b>{d.rythme && `, une ${d.rythme} d'habitude`}</span></li>}
          {paie && <li><Icone nom="banque" taille={15} /><span>Paie <b>{paie}</b> d&apos;habitude</span></li>}
          {c.garantie && <li><Icone nom="bouclier" taille={15} /><span><b>Garantie prolongée</b>, contrat {c.garantie}</span></li>}
          {d.credit > 0.005 && <li><Icone nom="cadeau" taille={15} /><span><b>{argent(d.credit)} de crédit</b> à son compte</span></li>}
        </ul>
      )}
    </div>
  );
}
