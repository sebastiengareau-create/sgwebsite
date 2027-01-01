"use client";

// Aperçu d'un jeu de pneus à côté du plan (par-dessus la page au téléphone et à
// la tablette) : sa place, son usure pneu par pneu, ce qu'il faut à la pose,
// son historique, et ce qu'on en fait — prendre le rendez-vous, joindre le
// client, le déplacer, l'étiqueter, le poser. Le reste (photos, reçu,
// correction) est sur sa fiche (/pneus/<id>). Données : apercuDuJeu
// (lib/tableauPneus.js) ; styles : .facture-apercu et .pn-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ageDot, JANTES, TYPES_MOUVEMENT, entreLe, libelleJeuMinuscule, libellePosition, placesLibres, positionBreve, pneusDuJeu, resumeEquipement } from "@/lib/pneusCalculs";
import { adresseRendezVous, adresseSoumission, couleurUsurePneu, jourAnnee, jourCourt, jourHeure, largeurUsure, texte32, texteJeu, texteRaisons, texteVehicule } from "@/lib/pneusVisuel";
import { MESSAGES_TEXTO } from "@/lib/textos";
import { libelleVehicule } from "@/lib/vehicules";
import BoutonTexto from "../components/BoutonTexto";
import { Icone } from "../components/StyleSection";
import { useDetailApercu, usePanneauApercu } from "../components/usePanneauApercu";
import { ClicheVehicule, CreditPhoto } from "../secretaire/FicheVehicule";
import { usePhotoModele } from "../secretaire/usePhotoModele";
import { SaisieUsures } from "./ChampsJeu";
import ChoixEmplacement from "./ChoixEmplacement";
import EtiquettesPneus from "./EtiquettesPneus";
import { appelRappels } from "./rappels";

const iconeEquipement = (texte) => (/^Clé/.test(texte) ? "cle" : /^(Serrage|Pression)/.test(texte) ? "outils" : "crochet");
const MAX_HISTORIQUE = 5;

// jeu : celui de la page ; etatDe : jeu → etatPneus ; acces : { calendrier,
// operations, clients } ; message : { texte, alerte } ; onChange(message) : un
// geste a changé le jeu
export default function ApercuJeu({ jeu, initial, ouvert, version, etatDe, aVenir, plan, seuils, occupes, maintenant, acces, courrielPret, nomEntreprise, message, onChange, onFermer }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const { detail: d, erreur, reessayer } = useDetailApercu(jeu.id, `/api/pneus/${jeu.id}`, initial, version);
  const vue = d || jeu, etat = etatDe(vue), depuis = entreLe(vue);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu pn-apercu${ouvert ? " ouvert" : ""}`} aria-label={`${vue.numero}, ${vue.client.nom}`} style={{ "--c": etat.couleur }} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{vue.client.nom}</h2><span>{vue.numero}{vue.statut === "ENTREPOSE" && `, à l'entrepôt depuis le ${jourAnnee(depuis || vue.creeLe, maintenant)}`}</span></div>
          <span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.nom}</span>
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer le jeu">✕</button>
        </header>
        {d ? <Contenu key={`${d.id} ${d.statut} ${d.emplacement}`} {...{ d, etat, aVenir, plan, seuils, occupes, maintenant, acces, courrielPret, nomEntreprise, message, onChange }} /> : (
          <div className="corps"><p className="attente" role="status">{erreur ? <>Le jeu n&apos;a pas pu être chargé. <button type="button" onClick={reessayer}>Réessayer</button></> : "Chargement du jeu…"}</p></div>
        )}
      </aside>
    </>
  );
}

// Le même, à côté de la fiche d'un jeu (/pneus/<id>), qui a déjà son historique
// et ses photos. surFiche : { geste, bons, peutBon } — le geste ouvert d'avance,
// et les bons ouverts où ajouter la pose
export function CoteJeu({ jeu: d, etat, surFiche, ...reste }) {
  return (
    <aside className="facture-apercu bon-apercu dep-apercu piece-apercu pn-apercu nbon-apercu" aria-label="Le jeu" style={{ "--c": etat.couleur }}>
      <header><div><h2>{d.client.nom}</h2><span>{texteVehicule(d.vehicule)}</span></div><span className={`facture-statut ${etat.classe}`}><Icone nom={etat.icone} taille={13} />{etat.nom}</span></header>
      <Contenu key={`${d.statut} ${d.emplacement}`} d={d} etat={etat} surFiche={surFiche} {...reste} />
    </aside>
  );
}

function Contenu({ d, etat, aVenir, plan, seuils, occupes, maintenant, acces, courrielPret, nomEntreprise, message, onChange, surFiche }) {
  const [panneau, setPanneau] = useState(surFiche?.geste || null); // "rappeler", "etiquettes", "deplacer" ; sur la fiche, aussi "poser", "entreposer" ou "remettre"
  const [refus, setRefus] = useState(null);
  const modele = usePhotoModele(d.photo ? null : d.fiche);
  const ouvrir = (nom) => { setRefus(null); setPanneau(panneau === nom ? null : nom); };
  const fait = (avis) => { setPanneau(null); setRefus(null); onChange(avis); };
  const ici = d.statut === "ENTREPOSE", tel = d.client.telephone;
  const roues = pneusDuJeu(d), equipement = resumeEquipement(d);
  const mesure = roues.some((p) => p.usure != null || p.dot || p.remplacer);
  const poser = { href: `/pneus/${d.id}?geste=${ici ? "sortir" : "entreposer"}`, icone: ici ? "outils" : "boite", texte: ici ? "Poser sur le véhicule" : "Entreposer" };
  const lancer = (classe, taille) => (surFiche ? <button type="button" className={classe} onClick={() => ouvrir(ici ? "poser" : "entreposer")}><Icone nom={poser.icone} taille={taille} />{taille === 18 ? poser.texte : "Poser"}</button> : <Link className={classe} href={poser.href}><Icone nom={poser.icone} taille={taille} />{taille === 18 ? poser.texte : "Poser"}</Link>);
  const prendreRdv = ici && acces.calendrier && !d.rdv;
  return (
    <>
      <div className="corps">
        {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
        <div className={`pn-tete${d.fiche ? "" : " sans-photo"}`}>
          <div className={`affiche${ici ? "" : " partie"}`}><small>{ici ? "Place" : "Jeu"}</small><b>{ici ? d.emplacement || "—" : <Icone nom={etat.icone} taille={26} couleur="#fff" />}</b></div>
          <div>
            <b>{texteJeu(d)}</b>
            <span>{[[d.marque, d.modele].filter(Boolean).join(" "), JANTES[d.jantes]?.toLowerCase()].filter(Boolean).join(", ")}</span>
            <span className="auto">{texteVehicule(d.vehicule)}{d.vehicule?.plaque && `, ${d.vehicule.plaque}`}</span>
            {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}>{tel}</a>}
          </div>
          {d.fiche && <ClicheVehicule vehicule={d.fiche} photo={d.photo} modele={modele} />}
        </div>
        <CreditPhoto photo={d.photo} modele={modele} />
        {d.rdv && <p className="pn-avis rdv"><Icone nom="calendrier" taille={16} /><span><b>Rendez-vous le {jourHeure(d.rdv.date)}</b> {d.rdv.motif}{acces.calendrier && <> <Link href={`/secretaire/calendrier?voir=${d.rdv.id}`}>Voir au calendrier</Link></>}</span></p>}
        {!d.rdv && d.autreRdv && acces.calendrier && <p className="pn-avis"><Icone nom="calendrier" taille={16} /><span>Il est déjà attendu le <Link href={`/secretaire/calendrier?voir=${d.autreRdv.id}`}>{jourHeure(d.autreRdv.date)}</Link> pour autre chose : {d.autreRdv.motif}</span></p>}
        <section>
          <h3>Usure, pneu par pneu<span>{etat.code === "REMPLACER" ? "à remplacer" : etat.raisons.length ? texteRaisons(etat) : mesure ? "en bon état" : ""}</span></h3>
          {mesure ? (
            <div className="pn-roues">
              {roues.map((p, i) => {
                const age = ageDot(p.dot, maintenant), couleur = p.remplacer ? "#c23a32" : couleurUsurePneu(p.usure, seuils);
                return (
                  <div key={i} title={[libellePosition(p.position), p.dot && `code DOT ${p.dot}`, p.note].filter(Boolean).join(", ")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/pieces/pneu.webp" alt="" />
                    <span><small>{positionBreve(p.position)}</small><b>{p.usure != null ? texte32(p.usure) : "—"}{age != null && <em>{age} an{age > 1 ? "s" : ""}</em>}</b>{p.usure != null && <u><i style={{ width: largeurUsure(p.usure), background: couleur }} /></u>}{(p.remplacer || p.note) && <small className={p.remplacer ? "abime" : ""}>{p.note || "à remplacer"}</small>}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="pn-rien">{d.usure ? `Usure notée : ${d.usure} (/32 po).` : "Aucune mesure encore."} <Link href={`/pneus/${d.id}`}>L&apos;inscrire sur sa fiche</Link></p>}
          {etat.conseils.map((c) => <p key={c} className="pn-rien">{c}</p>)}
        </section>
        {etat.code === "REMPLACER" && (
          <p className="pn-conseil"><Icone nom="alerte" taille={17} /><span><b>{texteRaisons(etat)}.</b> Propose un jeu neuf avant la prochaine pose.{acces.operations && <> <Link href={adresseSoumission(d)}>Faire une soumission</Link></>}</span></p>
        )}
        {equipement.length > 0 && <section className="pn-equip"><h3>À la pose</h3><ul>{equipement.map((t) => <li key={t}><Icone nom={iconeEquipement(t)} taille={15} />{t}</li>)}</ul></section>}
        {(d.note || (!surFiche && d.photos.length > 0) || d.autres.length > 0) && (
          <section className="pn-notes">
            {d.note && <p>{d.note}</p>}
            {!surFiche && d.photos.length > 0 && <p><Link href={`/pneus/${d.id}`}>{d.photos.length} photo{d.photos.length > 1 ? "s" : ""} prise{d.photos.length > 1 ? "s" : ""} au dépôt</Link></p>}
            {d.autres.map((a) => <p key={a.id}>L&apos;autre jeu : <Link href={`/pneus/${a.id}`}>{a.numero}</Link>, {libelleJeuMinuscule(a)}, {a.statut === "ENTREPOSE" ? `place ${a.emplacement || "—"}` : "sur le véhicule"}</p>)}
          </section>
        )}
        {!surFiche && <div className="lignes pn-histo">
          <div className="tete"><span>Date</span><span>Historique</span></div>
          {d.rappelLe && <div><span>{jourAnnee(d.rappelLe, maintenant)}</span><span>Client rappelé</span></div>}
          {d.historique.slice(0, MAX_HISTORIQUE).map((m) => (
            <div key={m.id}><span>{jourAnnee(m.date, maintenant)}</span><span>{TYPES_MOUVEMENT[m.type] || m.type}{m.emplacement && ["ENTREE", "DEPLACEMENT"].includes(m.type) && `, place ${m.emplacement}`}{m.bon && <>, <Link href={`/bons/${m.bon.id}`}>bon {m.bon.numero}</Link></>}{m.employeNom && ` (${m.employeNom})`}</span></div>
          ))}
        </div>}
      </div>
      <div className="pied">
        {refus && <p role="alert" className="refus">{refus}</p>}
        {panneau === "rappeler" && <Rappeler {...{ d, etat, aVenir, courrielPret, nomEntreprise }} onFait={fait} onRelire={() => onChange(null)} onRefus={setRefus} />}
        {panneau === "etiquettes" && <div className="pn-panneau"><EtiquettesPneus jeux={[d]} /></div>}
        {panneau === "deplacer" && <Deplacer {...{ d, plan, occupes }} onFait={fait} onRefus={setRefus} />}
        {panneau === "poser" && <Poser {...{ d }} {...surFiche} onFait={fait} onRefus={setRefus} onAnnuler={() => setPanneau(null)} />}
        {(panneau === "entreposer" || panneau === "remettre") && <Ranger key={panneau} action={panneau} {...{ d, plan, seuils, occupes }} onFait={fait} onRefus={setRefus} onAnnuler={() => setPanneau(null)} />}
        {!panneau && (prendreRdv
          ? <Link className="principal" href={adresseRendezVous(d)}><Icone nom="calendrier" taille={18} />Prendre le rendez-vous</Link>
          : lancer("principal", 18))}
        <div className="autres pn-gestes">
          {d.statut !== "REMIS" && <button type="button" aria-expanded={panneau === "rappeler"} onClick={() => ouvrir("rappeler")}><Icone nom="telephone" taille={16} />Joindre</button>}
          {ici && <button type="button" aria-expanded={panneau === "deplacer"} onClick={() => ouvrir("deplacer")}><Icone nom="echange" taille={16} />Déplacer</button>}
          <button type="button" aria-expanded={panneau === "etiquettes"} onClick={() => ouvrir("etiquettes")}><Icone nom="etiquette" taille={16} />Étiquettes</button>
          {prendreRdv && lancer(undefined, 16)}
        </div>
        {surFiche ? d.statut !== "REMIS" && <button type="button" className="revenir" aria-expanded={panneau === "remettre"} onClick={() => ouvrir("remettre")}>Le client reprend ses pneus</button> : <Link className="revenir" href={`/pneus/${d.id}`}>Voir la fiche complète</Link>}
      </div>
    </>
  );
}

// Joindre le client : au téléphone, par texto ou par courriel. Un jeu de la
// saison qui vient est alors noté « Rappelé ».
function Rappeler({ d, etat, aVenir, courrielPret, nomEntreprise, onFait, onRelire, onRefus }) {
  const [enCours, setEnCours] = useState(false);
  const saisonnier = d.statut === "ENTREPOSE" && d.saison === aVenir.saison;
  const tel = d.client.telephone, courriel = !d.client.promotionsRefuseesLe && String(d.client.courriel || "").trim();
  async function faire(corps, avis) {
    setEnCours(true);
    try {
      const r = await appelRappels(corps);
      if (r.echecs?.length || r.envoyes === 0) throw new Error("Le courriel n'a pas pu partir : vérifie l'adresse au dossier du client.");
      onFait({ texte: avis });
    } catch (e) {
      onRefus(e.message);
      setEnCours(false);
    }
  }
  async function texto() {
    if (!saisonnier) return etat.code === "REMPLACER"
      ? MESSAGES_TEXTO.pneusARemplacer({ nom: d.client.nom, libelle: libelleJeuMinuscule(d), raison: etat.raisons.join(", ").toLowerCase(), nomEntreprise })
      : MESSAGES_TEXTO.pneusOublies({ nom: d.client.nom, libelle: libelleJeuMinuscule(d), nomEntreprise });
    await appelRappels({ mode: "texto", jeuId: d.id });
    return MESSAGES_TEXTO.pneus({ nom: d.client.nom, hiver: aVenir.saison === "HIVER", vehicule: d.vehicule ? libelleVehicule(d.vehicule) : "", remplacer: etat.code === "REMPLACER", nomEntreprise });
  }
  return (
    <div className="pn-panneau">
      <p>{d.rappelLe ? `Dernier rappel le ${jourCourt(d.rappelLe)}.` : "Pas encore rappelé."}{!tel && !courriel && " Aucun téléphone ni courriel à son dossier."}</p>
      <div className="boutons">
        {tel && <a href={`tel:${tel.replace(/[^\d+]/g, "")}`}><Icone nom="telephone" taille={16} />Appeler</a>}
        {(saisonnier || ["REMPLACER", "OUBLIE"].includes(etat.code)) && <BoutonTexto telephone={tel} message={texto} libelle="Texto" type="RAPPEL" clientId={d.client.id} onOuvert={onRelire} onEnvoye={onRelire} />}
        {saisonnier && courrielPret && courriel && <button type="button" disabled={enCours} onClick={() => faire({ mode: "courriel", jeuIds: [d.id] }, `Courriel envoyé à ${courriel}.`)}><Icone nom="courriel" taille={16} />Courriel</button>}
        {saisonnier && <button type="button" disabled={enCours} onClick={() => faire({ mode: "note", jeuId: d.id }, "Noté : client rappelé.")}><Icone nom="crochet" taille={16} />Noter « rappelé »</button>}
      </div>
    </div>
  );
}

async function geste(id, chemin, corps) {
  const res = await fetch(`/api/pneus/${id}/${chemin}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok) throw new Error(data?.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}

// Sortir de l'entrepôt : la pose s'ajoute en tâche à un nouveau bon ou à un bon
// ouvert du client, et on arrive au bon ; ou sans bon
function Poser({ d, bons, peutBon, onFait, onRefus, onAnnuler }) {
  const router = useRouter();
  const [choix, setChoix] = useState(peutBon ? "nouveau" : "aucun"), [enCours, setEnCours] = useState(false);
  async function sortir(e) {
    e.preventDefault();
    onRefus(null);
    setEnCours(true);
    try {
      if (choix === "aucun") { await geste(d.id, "geste", { action: "sortir" }); onFait({ texte: "Sorti de l'entrepôt : il est sur le véhicule." }); } else router.push(`/bons/${(await geste(d.id, "sortir", { bonId: choix === "nouveau" ? null : choix })).bon.id}`);
    } catch (x) { onRefus(x.message); setEnCours(false); }
  }
  const option = (valeur, titre, detail) => <label key={valeur} className="abo-case"><input type="radio" name="bon" checked={choix === valeur} onChange={() => setChoix(valeur)} /><span>{titre}{detail && <small>{detail}</small>}</span></label>;
  return (
    <form className="pn-panneau" onSubmit={sortir}>
      {peutBon ? <div>{option("nouveau", "Sur un nouveau bon de travail", `La pose s'y ajoute${d.antivol || d.couple ? `, avec ${[d.antivol && "la clé antivol", d.couple && "le serrage"].filter(Boolean).join(" et ")}` : ""}.`)}{bons.map((b) => option(b.id, `Sur le bon ${b.numero}, déjà ouvert`, b.problemes.map((p) => p.description).join(", ")))}{option("aucun", "Sans bon de travail")}</div> : <p>Il sort sans bon de travail. Le comptoir pourra inscrire la pose sur un bon.</p>}
      <button type="submit" className="pn-bouton" disabled={enCours}>{enCours ? "Un instant…" : choix === "aucun" ? "Sortir de l'entrepôt" : choix === "nouveau" ? "Créer le bon" : "Ajouter au bon"}</button>
      <button type="button" className="revenir" onClick={onAnnuler}>Annuler</button>
    </form>
  );
}

// Entreposer un jeu qui sort du véhicule, avec son usure mesurée ; ou le
// remettre au client, qui le garde ou le jette
function Ranger({ action, d, plan, seuils, occupes, onFait, onRefus, onAnnuler }) {
  const entrer = action === "entreposer";
  const [emplacement, setEmplacement] = useState(""), [usures, setUsures] = useState([]), [note, setNote] = useState(""), [enCours, setEnCours] = useState(false);
  async function faire(e) {
    e.preventDefault();
    onRefus(null);
    setEnCours(true);
    try { const r = await geste(d.id, "geste", { action, emplacement, usures, note }); onFait({ texte: entrer ? `Entreposé à la place ${r.emplacement}.` : "Remis au client." }); } catch (x) { onRefus(x.message); setEnCours(false); }
  }
  return (
    <form className="pn-panneau" onSubmit={faire}>
      {entrer && <ChoixEmplacement valeur={emplacement} onChange={setEmplacement} libres={placesLibres(plan, occupes, 6)} occupes={occupes} libelle="Place à l'entrepôt" />}
      {entrer && <SaisieUsures jeu={d} valeurs={usures} onChange={setUsures} seuils={seuils} />}
      <label className="abo-champ"><span className="etiquette">Note</span><input className="champ" value={note} placeholder={entrer ? "Facultative" : "Repris par le client, ou jeté"} onChange={(e) => setNote(e.target.value)} /></label>
      <button type="submit" className="pn-bouton" disabled={enCours || (entrer && !emplacement.trim())}>{enCours ? "Un instant…" : entrer ? "Entreposer" : "Remettre au client"}</button>
      <button type="button" className="revenir" onClick={onAnnuler}>Annuler</button>
    </form>
  );
}

function Deplacer({ d, plan, occupes, onFait, onRefus }) {
  const [place, setPlace] = useState("");
  const [enCours, setEnCours] = useState(false);
  const autres = occupes.filter((e) => e !== d.emplacement);
  async function deplacer(e) {
    e.preventDefault();
    onRefus(null);
    setEnCours(true);
    try { onFait({ texte: `Déplacé à la place ${(await geste(d.id, "geste", { action: "deplacer", emplacement: place })).emplacement}.` }); } catch (x) { onRefus(x.message); setEnCours(false); }
  }
  return (
    <form className="pn-panneau" onSubmit={deplacer}>
      <ChoixEmplacement valeur={place} onChange={setPlace} libres={placesLibres(plan, occupes, 6)} occupes={autres} libelle="Nouvelle place" />
      <button type="submit" className="pn-bouton" disabled={enCours || !place.trim()}>{enCours ? "Un instant…" : "Déplacer ici"}</button>
    </form>
  );
}
