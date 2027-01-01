"use client";

// Réservations en ligne : les services offerts sur le site, dans l'ordre, et
// « Dites-nous les symptômes », toujours en dernier (lib/symptomesWeb.js). Un
// clic ouvre le service à côté pour le corriger.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { JOURS_SEMAINE, heureLisible, heuresCourantes, heuresMinutes, joursOuverts } from "@/lib/reglagesVisuel";
import { VOYANTS, iconeVoyant } from "@/lib/symptomesWeb";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Page, Rang, Tuiles, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Case, Champ, Icone, Link, Section, envoyer, useAgir } from "../../../components/PiecesPage";

const VERT = "#2f8f4f", GRIS = "#7a828e", BLEU = "#2563a8", VIOLET = "#7c5cc4", URL_SERVICES = "/api/rendezvous/services";
const duree = (minutes) => heuresMinutes(minutes / 60);

export default function ParametresWebClient({ services, symptomes, reglages, accesParametres, liens }) {
  const [choix, setChoix] = useState(services[0]?.id || "symptomes"); // id d'un service, « symptomes » ou « nouveau »
  const [ouvert, setOuvert] = useState(false);
  const outils = useAgir();
  const affiches = services.filter((s) => s.actif), choisi = services.find((s) => s.id === choix);
  const ouvrir = (id) => { setChoix(id); setOuvert(true); outils.setMessage(null); };
  const fermer = () => { setOuvert(false); if (choix === "nouveau") setChoix(services[0]?.id || "symptomes"); };
  const offerts = [...affiches.map((s) => ({ ...s, description: s.description || "" })), ...(symptomes.actif ? [{ ...symptomes, id: "symptomes" }] : [])];
  const papiers = offerts.slice(0, 4).map((s) => ({ id: s.id, genre: "telephone recu", href: "#services", nom: s.nom, detail: s.description || "Choisir ce service", entete: duree(s.dureeMinutes), texte: `${s.nom}, ${duree(s.dureeMinutes)}`, onClick: clic(() => ouvrir(s.id)) }));
  const panneau = choix === "symptomes" ? <Symptomes key="symptomes" s={symptomes} {...{ outils, ouvert }} onFermer={fermer} /> : <Service key={choisi?.id || "nouveau"} s={choisi} {...{ outils, ouvert }} onFermer={fermer} onCree={(d) => setChoix(d?.id || d?.service?.id || "symptomes")} />;

  return (
    <Page message={outils.message}
      bandeau={{ decor: "textos", titre: "Réservations en ligne", phrase: services.length ? `Le site offre ${pluriel(affiches.length, "service")}${symptomes.actif ? " et le choix des symptômes" : ""}, dans tes cases libres seulement.` : "Ajoute tes services : d'ici là, le site garde sa propre liste.", papiers }}
      boutons={<><button type="button" className="bouton-bandeau" onClick={() => ouvrir("nouveau")}><Icone nom="plus" taille={17} /><span>Ajouter un service</span></button><Link className="bouton-bandeau second" href="/secretaire/calendrier"><Icone nom="calendrier" taille={17} /><span>Calendrier</span></Link></>}
      menu={<Tuiles nom="Configuration" actif="/secretaire/calendrier/parametres-web" liens={liens} />}
      cartes={<>
        <CarteBarres icone="globe" teinte={VERT} titre="Sur le site" valeur={pluriel(affiches.length, "service")} note={!services.length ? "aucun encore" : services.length > affiches.length ? pluriel(services.length - affiches.length, "retiré") : "tous affichés"} barres={[]} />
        <CarteBarres icone="alerte" teinte={symptomes.actif ? VIOLET : GRIS} titre="Symptômes" valeur={symptomes.actif ? "Offert" : "Retiré"} note="un client qui ne sait pas" onClick={() => ouvrir("symptomes")} barres={[]} />
        <CarteBarres icone="horloge" teinte={BLEU} titre="Ouvert" valeur={heuresCourantes(reglages.heures) || "Fermé"} note={joursOuverts(reglages.heures)} href="#heures" barres={[]} />
        <CarteBarres icone="calendrier" teinte={BLEU} titre="Cases offertes" valeur={`Aux ${duree(reglages.intervalleMinutes)}`} note={`${reglages.capacite} rendez-vous à la fois`} href="#heures" barres={[]} />
      </>}>
      <div id="services" className="adm-ancre">
        <Liste nom="Services offerts en ligne" apercu={panneau}>
          {services.map((s) => <Rang key={s.id} choisi={choix === s.id} onClick={() => ouvrir(s.id)} icone="outils" couleur={s.actif ? VERT : GRIS} titre={s.nom} sous={s.description || "Sans description"} etat={s.actif ? "Affiché" : "Retiré"} etatCouleur={s.actif ? VERT : GRIS} montant={duree(s.dureeMinutes)} />)}
          <Rang choisi={choix === "symptomes"} onClick={() => ouvrir("symptomes")} icone="alerte" couleur={symptomes.actif ? VIOLET : GRIS} titre={symptomes.nom} sous={`${pluriel(symptomes.voyants.length, "voyant")}, ${pluriel(symptomes.symptomes.length, "symptôme")}`} etat={symptomes.actif ? "Affiché" : "Retiré"} etatCouleur={symptomes.actif ? VERT : GRIS} etatSous="toujours en dernier" montant={duree(symptomes.dureeMinutes)} />
        </Liste>
      </div>
      <Section id="heures" icone="horloge" titre="Quand le site offre des cases" sous="Tes heures d'ouverture, moins les rendez-vous déjà pris et les heures bloquées au calendrier." droite={accesParametres && <Link className="bon-bouton" href="/gerant/parametres#semaine">Changer les heures</Link>}>
        <div className="semaine-web">{JOURS_SEMAINE.map(([cle, nom]) => { const h = reglages.heures[cle]; return <div key={cle} data-ferme={!h || undefined}><b>{nom}</b><span>{h ? <>{heureLisible(h.ouverture)} <i>à</i> {heureLisible(h.fermeture)}</> : "Fermé"}</span></div>; })}</div>
      </Section>
    </Page>
  );
}

const Duree = ({ valeur, onChange }) => <Champ label="Durée (minutes)"><input className="champ" required type="number" min={15} max={600} step={5} value={valeur} onChange={(e) => onChange(e.target.value)} /></Champ>;
const Description = ({ valeur, onChange }) => <Champ label="Description, au besoin" large><textarea className="champ" rows={2} maxLength={200} value={valeur} onChange={(e) => onChange(e.target.value)} placeholder="Comprend la vérification des freins" /></Champ>;

// s : le service choisi, ou rien pour un nouveau
function Service({ s, outils: { agir, occupe }, ouvert, onFermer, onCree }) {
  const depart = { nom: s?.nom || "", description: s?.description || "", duree: String(s?.dureeMinutes || 60) };
  const [f, setF] = useState(depart);
  const adresse = `${URL_SERVICES}/${s?.id}`, change = Object.keys(f).some((c) => f[c].trim() !== depart[c]);
  async function garder(e) {
    e.preventDefault();
    const corps = { nom: f.nom, description: f.description, dureeMinutes: Number(f.duree) };
    const d = await agir("garder", () => envoyer(s ? adresse : URL_SERVICES, s ? "PATCH" : "POST", corps), s ? "Service enregistré." : `« ${f.nom.trim()} » est sur le site.`);
    if (d && !s) onCree(d);
  }
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={s ? s.nom : "Nouveau service"} sous={!s ? "Affiché dès qu'il est ajouté" : s.actif ? "Affiché sur le site" : "Retiré du site"} couleur={!s || s.actif ? VERT : GRIS} classe="abo-apercu">
      <form className="abo-form" onSubmit={garder}>
        <div className="corps">
          <section className="abo-champs">
            <Champ label="Service" large><input className="champ" required maxLength={80} value={f.nom} placeholder="Vidange d'huile" onChange={(e) => setF({ ...f, nom: e.target.value })} /></Champ>
            <Description valeur={f.description} onChange={(description) => setF({ ...f, description })} />
            <Duree valeur={f.duree} onChange={(duree) => setF({ ...f, duree })} />
          </section>
          {s && <section><Case coche={s.actif} disabled={!!occupe} onChange={(actif) => agir("actif", () => envoyer(adresse, "PATCH", { actif }), actif ? "De retour sur le site." : "Retiré du site.")} aide="Retiré, il reste ici pour plus tard.">Affiché sur le site</Case></section>}
        </div>
        <div className="pied">
          <button type="submit" className="bon-bouton grand plein" disabled={!!occupe || !change}>{occupe === "garder" ? "Un instant…" : s ? "Enregistrer" : "Ajouter au site"}</button>
          {s && <button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={() => window.confirm(`Supprimer « ${s.nom} » ? Pour seulement le retirer du site, décoche « Affiché sur le site ».`) && agir("supprimer", () => envoyer(adresse, "DELETE"), "Service supprimé.")}>Supprimer</button>}
        </div>
      </form>
    </Panneau>
  );
}

// « Dites-nous les symptômes » : les voyants et les symptômes que le client coche
function Symptomes({ s, outils: { agir, occupe }, ouvert, onFermer }) {
  const [f, setF] = useState({ nom: s.nom, description: s.description || "", duree: String(s.dureeMinutes) });
  const [nouveau, setNouveau] = useState("");
  const change = f.nom.trim() !== s.nom || f.description.trim() !== (s.description || "") || Number(f.duree) !== s.dureeMinutes;
  const garder = (corps, suite) => agir("symptomes", () => envoyer(`${URL_SERVICES}/symptomes`, "PATCH", corps), suite);
  const ajouter = async (e) => { e.preventDefault(); if (await garder({ symptomes: [...s.symptomes, nouveau] }, "Symptôme ajouté.")) setNouveau(""); };
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={s.nom} sous={s.actif ? "Affiché sur le site, en dernier" : "Retiré du site"} couleur={s.actif ? VIOLET : GRIS} classe="abo-apercu">
      <div className="corps">
        <section><Case coche={s.actif} disabled={!!occupe} onChange={(actif) => garder({ actif }, actif ? "Le choix des symptômes est sur le site." : "Le choix des symptômes est retiré du site.")} aide="Pour un client qui ne sait pas quel service choisir.">Affiché sur le site</Case></section>
        <section><h3>Voyants allumés</h3><div className="web-voyants">{VOYANTS.map((v) => { const offert = s.voyants.includes(v.id); return <button key={v.id} type="button" aria-pressed={offert} title={v.nom} disabled={!!occupe} onClick={() => garder({ voyants: offert ? s.voyants.filter((x) => x !== v.id) : [...s.voyants, v.id] })}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={iconeVoyant(v.id)} alt={v.nom} width={30} height={30} /></button>; })}</div></section>
        <section>
          <h3>Symptômes</h3>
          <div className="web-symptomes">{s.symptomes.map((x) => <span key={x}>{x}<button type="button" disabled={!!occupe} aria-label={`Retirer ${x}`} onClick={() => garder({ symptomes: s.symptomes.filter((y) => y !== x) })}>×</button></span>)}</div>
          <form className="par-ajout" onSubmit={ajouter}><input className="champ" maxLength={40} value={nouveau} aria-label="Autre symptôme" placeholder="Surchauffe" onChange={(e) => setNouveau(e.target.value)} /><button type="submit" className="bon-bouton" disabled={!!occupe || !nouveau.trim()}>Ajouter</button></form>
        </section>
        <section className="abo-champs">
          <Champ label="Titre" large><input className="champ" maxLength={80} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} /></Champ>
          <Description valeur={f.description} onChange={(description) => setF({ ...f, description })} />
          <Duree valeur={f.duree} onChange={(duree) => setF({ ...f, duree })} />
        </section>
      </div>
      {change && <div className="pied"><button type="button" className="bon-bouton grand plein" disabled={!!occupe} onClick={() => garder({ nom: f.nom, description: f.description, dureeMinutes: Number(f.duree) }, "Enregistré.")}>{occupe ? "Un instant…" : "Enregistrer"}</button></div>}
    </Panneau>
  );
}
