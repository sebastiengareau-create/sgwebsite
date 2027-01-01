"use client";

// La fiche d'un abonnement : l'entente et les dernières factures en tête, ses
// chiffres ; à droite, son forfait et la prochaine facture ; à gauche, l'entente,
// les factures, les accès du client et le prélèvement automatique.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ETATS_FACTURE, argent, arrondi, dateLongue, etatFacture, jourISO, joursRetard, libellePeriode, lignesPeriode, montantLigne, montantPeriode, noteFacturation, periodeAFacturer, repriseApresAvance, revenuMensuel, soldeFacture, trouver } from "@/lib/abonnementsCalculs";
import { C, courte, etatEntente, papiersAbonnement, phraseAbonnement } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../components/CarteBarres";
import { CarteLignes, CarteListe } from "../../components/CarteDossier";
import { BadgeStatut, Composer, Lignes } from "../ApercuAbo";
import { ChampsContact, ChampsFacturation, ChampsNotes, ChoixNouveauContrat } from "../ChampsAbo";
import { Cote, FicheAbo } from "../PageAbo";
import { Case, Champ, EditeurLignes, Icone, Link, Refus, Section, envoyer, lignesEditeur, totalLignes, useAgir } from "../ui";
import Bienvenue from "./Bienvenue";
import Entente from "./Entente";
import Prelevement from "./Prelevement";

const FORMULAIRE = "modifier-abonnement";

export default function AbonnementClient({ abonnement: a, bienvenue, signataire, prelevement, auto, aujourdhui, taxes, courriel }) {
  const router = useRouter();
  const { agir, occupe, message, setMessage } = useAgir();
  const [modifier, setModifier] = useState(false);
  const [envoyerAussi, setEnvoyerAussi] = useState(courriel && Boolean(a.contactCourriel || a.client.courriel));
  const haut = useRef(null), api = `/api/abonnements/${a.id}`;
  const montrer = () => requestAnimationFrame(() => haut.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const ouvrir = (oui) => { setMessage(null); setModifier(oui); montrer(); };
  const faire = async (...x) => { const d = await agir(...x); montrer(); return d; };

  const par = a.frequence === "ANNUEL" ? "an" : "mois", montant = montantPeriode(a.lignes), prochaine = jourISO(a.prochaineFacturation), fini = a.dateFin && prochaine > jourISO(a.dateFin), facturable = a.statut === "ACTIF" && !fini;
  const periode = facturable ? periodeAFacturer(prochaine, a) : null, aVenir = periode ? lignesPeriode(a.lignes, periode) : [], montantProchaine = arrondi(aVenir.reduce((s, l) => s + l.montant, 0)), reprise = repriseApresAvance(a);
  const ouvertes = a.factures.filter((f) => f.statut === "IMPAYEE"), solde = ouvertes.reduce((s, f) => s + soldeFacture(f), 0), retard = Math.max(0, ...ouvertes.map((f) => joursRetard(f, aujourdhui))), comptees = a.factures.filter((f) => f.statut !== "ANNULEE");
  const entente = etatEntente(a), note = noteFacturation(a, auto, aujourdhui), due = prochaine <= aujourdhui, telephone = a.contactTelephone || a.client.telephone;
  const couleur = a.statut === "ACTIF" ? C.VERT : a.statut === "SUSPENDU" ? C.AMBRE : C.GRIS;

  async function facturer() {
    if (!due && !window.confirm(`Facturer d'avance la période du ${libellePeriode(periode.debut, periode.fin)} ?`)) return;
    const d = await faire("facturer", () => envoyer(`${api}/facturer`, "POST", { envoyer: envoyerAussi }), (x) => `Facture ${x.numero} émise.`);
    if (d) router.push(`/abonnements/factures/${d.id}`);
  }
  const statut = (code, question, texte) => (!question || window.confirm(question)) && faire(code, () => envoyer(api, "PATCH", { statut: code }), texte);
  async function supprimer() {
    if (window.confirm("Supprimer cet abonnement ? Il n'a aucune facture.") && await faire("supprimer", () => envoyer(api, "DELETE"))) router.push("/abonnements");
  }

  return (
    <FicheAbo haut={haut} message={message} retour={["/abonnements", "Abonnements"]}
      bandeau={{ decor: "ententes", titre: a.client.nom, phrase: phraseAbonnement(a, aujourdhui), papiers: papiersAbonnement(a, aujourdhui) }}
      boutons={modifier ? <button key="enregistrer" type="submit" form={FORMULAIRE} className="bouton-bandeau"><Icone nom="crochet" taille={17} />Enregistrer</button> : <button key="modifier" type="button" className="bouton-bandeau" onClick={() => ouvrir(true)}><Icone nom="crayon" taille={17} />Modifier</button>}
      cartes={<>
        <CarteBarres icone="echange" teinte={couleur} titre={par === "an" ? "Par an" : "Par mois"} valeur={argent(montant)} note={par === "an" ? `${argent(revenuMensuel(a))} par mois` : taxes ? "avant taxes" : a.titre} barres={a.lignes.slice(0, 7).map((l) => ({ cle: l.id, total: montantLigne(l), couleur, titre: `${l.description} : ${argent(montantLigne(l))}` }))} />
        <CarteBarres icone="calendrier" teinte={facturable && due ? C.AMBRE : C.BLEU} titre="Prochaine facture" valeur={facturable ? courte(prochaine) : "Aucune"} note={facturable ? argent(montantProchaine) : a.statut === "SUSPENDU" ? "abonnement suspendu" : "service terminé"} barres={[]} />
        <CarteBarres icone="document" teinte={retard > 0 ? C.ROUGE : solde > 0 ? C.AMBRE : C.GRIS} titre="À recevoir" valeur={argent(solde)} note={retard > 0 ? `${pluriel(retard, "jour")} de retard` : ouvertes.length ? pluriel(ouvertes.length, "facture") : "rien"} barres={ouvertes.slice(0, 7).map((f) => ({ cle: f.id, total: soldeFacture(f), couleur: retard > 0 ? C.ROUGE : C.AMBRE, titre: `${f.numero} : ${argent(soldeFacture(f))}` }))} />
        <CarteBarres icone="crochet" teinte={C.VERT} titre="Facturé depuis le début" valeur={argent(comptees.reduce((s, f) => s + f.total, 0))} note={comptees.length ? pluriel(comptees.length, "facture") : "aucune facture"} barres={comptees.slice(0, 7).reverse().map((f) => ({ cle: f.id, total: f.total, couleur: C.VERT, titre: `${f.numero} : ${argent(f.total)}` }))} />
      </>}
      formulaire={modifier && <Modification a={a} onFait={() => { setModifier(false); setMessage({ texte: "Abonnement enregistré." }); router.refresh(); montrer(); }} onAnnuler={() => ouvrir(false)} />}
      cote={(
        <Cote titre={a.titre} sous={a.client.nom} couleur={couleur} badge={<BadgeStatut statut={a.statut} />}>
          <div className="corps">
            <section className="abo-solde"><b>{argent(montant)}</b><span>par {par}{taxes && ", avant taxes"}</span></section>
            <section><h3>Le forfait</h3><Lignes lignes={a.lignes} montant={montantLigne} total={montant} libelle="Total" /></section>
            {periode && <section><h3>{due ? "À facturer" : "Prochaine facture"}</h3><p>{argent(montantProchaine)} pour le {libellePeriode(periode.debut, periode.fin)}{periode.mois ? ` (${periode.mois} mois payés d'avance)` : periode.facteur < 0.99999 ? " (au prorata)" : ""}</p>{note && <p>{note.texte.replace(/ · /g, ", ")} (<Link href="/abonnements/reglages#automatisations">régler</Link>)</p>}</section>}
          </div>
          <div className="pied">
            {facturable ? (
              <>
                <button type="button" className="principal" disabled={!!occupe} onClick={facturer}><Icone nom="document" taille={18} />{occupe === "facturer" ? "Un instant…" : due ? "Facturer la période" : "Facturer d'avance"}</button>
                {courriel && <Case coche={envoyerAussi} onChange={setEnvoyerAussi}>L&apos;envoyer aussi par courriel</Case>}
              </>
            ) : a.statut !== "ACTIF" && <button type="button" className="principal" disabled={!!occupe} onClick={() => statut("ACTIF", null, "Abonnement réactivé.")}><Icone nom="crochet" taille={18} />Réactiver l&apos;abonnement</button>}
            <div className="autres">
              <Link href={`/abonnements/factures/nouvelle?client=${a.client.id}&abonnement=${a.id}`}><Icone nom="plus" taille={16} />Ponctuelle</Link>
              {telephone && <a href={Composer(telephone)}><Icone nom="telephone" taille={16} />Appeler</a>}
              {(a.contactCourriel || a.client.courriel) && <a href={`mailto:${a.contactCourriel || a.client.courriel}`}><Icone nom="courriel" taille={16} />Écrire</a>}
            </div>
            <div className="liens"><Link href={`/abonnements/clients/${a.client.id}`}>Fiche du client</Link><a href="#entente">{entente.texte}</a></div>
          </div>
        </Cote>
      )}
      compte={<>
        <p>{a.statut === "ACTIF" ? "Suspendu ou terminé, il ne se facture plus. Les factures déjà émises restent dues." : "Il ne se facture plus. Les factures déjà émises restent dues."}</p>
        {a.statut === "ACTIF" && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => statut("SUSPENDU", "Suspendre l'abonnement ? Aucune facture ne sera émise tant qu'il est suspendu.", "Abonnement suspendu : plus aucune facture tant qu'il l'est.")}>Suspendre</button>}
        {a.statut !== "TERMINE" && <button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={() => statut("TERMINE", "Terminer l'abonnement ? Plus aucune facture ne sera émise. Les factures déjà émises restent dues.", "Abonnement terminé.")}>Terminer</button>}
        {!a.factures.length && <button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer</button>}
      </>}>
      <div className="paires">
        <div>
          <Entente a={a} courriel={courriel} signataire={signataire} />
          <CarteListe icone="document" titre="Factures" lignes={a.factures} vide="Aucune facture encore." ligne={(f) => {
            const x = trouver(ETATS_FACTURE, etatFacture(f, aujourdhui));
            return <li key={f.id}><Link href={`/abonnements/factures/${f.id}`}><span>{f.numero}<em style={{ "--c": x.couleur }}>{x.label}</em><small>{f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : "Facture ponctuelle"}{f.statut === "IMPAYEE" && `, échéance le ${courte(f.dateEcheance)}`}</small></span><b>{argent(f.total)}</b></Link></li>;
          }} />
          <CarteLignes icone="calendrier" titre="Facturation et contact" onModifier={() => ouvrir(true)} lignes={[
            ["Se facture", a.frequence === "MENSUEL" ? `le ${a.jourFacturation === 1 ? "1er" : a.jourFacturation} de chaque mois` : `chaque année, le ${dateLongue(jourISO(a.dateDebut)).replace(/ \d{4}$/, "")}`], ["Début du service", dateLongue(jourISO(a.dateDebut))],
            a.dateFin && ["Fin du service", dateLongue(jourISO(a.dateFin))], ["Délai de paiement", pluriel(a.delaiPaiement, "jour")],
            reprise && ["Nouveau contrat", `${a.moisAvance} premiers mois payés d'avance (${argent(montant * a.moisAvance)}), facturation reprise le ${dateLongue(reprise)}`],
            ["Personne-ressource", a.contactNom], ["Factures à", a.contactCourriel || a.client.courriel], ["Textos au", telephone],
          ].filter(Boolean)} />
          {(a.note || a.notesInternes) && <Section icone="crayon" titre="Notes">{a.note && <p><b>Sur chaque facture :</b> {a.note}</p>}{a.notesInternes && <p style={{ whiteSpace: "pre-wrap" }}><b>Interne :</b> {a.notesInternes}</p>}</Section>}
        </div>
        <div>
          {bienvenue && <Bienvenue a={a} {...bienvenue} courriel={courriel} />}
          {prelevement && <Prelevement a={a} {...prelevement} courriel={courriel} />}
        </div>
      </div>
    </FicheAbo>
  );
}

function Modification({ a, onFait, onAnnuler }) {
  const [v, setV] = useState({
    titre: a.titre, contactNom: a.contactNom || "", contactCourriel: a.contactCourriel || "", contactTelephone: a.contactTelephone || "", frequence: a.frequence, jourFacturation: String(a.jourFacturation), dateDebut: jourISO(a.dateDebut),
    dateFin: a.dateFin ? jourISO(a.dateFin) : "", proratiser: a.proratiser, delaiPaiement: String(a.delaiPaiement), prochaineFacturation: jourISO(a.prochaineFacturation), note: a.note || "", notesInternes: a.notesInternes || "",
    nouveauContrat: a.moisAvance > 0, moisAvance: String(a.moisAvance > 0 ? a.moisAvance : 3),
  });
  const [lignes, setLignes] = useState(() => lignesEditeur(a.lignes));
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const cadre = useRef(null), maj = (nom, x) => setV((avant) => ({ ...avant, [nom]: x })), dejaFacture = a.factures.length > 0;
  useEffect(() => { if (window.innerWidth >= 1100) cadre.current.querySelector(".champ")?.focus({ preventScroll: true }); }, []);
  async function enregistrer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);
    const { nouveauContrat, ...reste } = v;
    const corps = { ...reste, jourFacturation: Number(v.jourFacturation), delaiPaiement: Number(v.delaiPaiement), moisAvance: nouveauContrat && v.frequence === "MENSUEL" ? Number(v.moisAvance) : 0, lignes };
    // Les mois d'avance sont fixés à la première facture ; la prochaine période ne se choisit qu'ensuite
    delete corps[dejaFacture ? "moisAvance" : "prochaineFacturation"];
    try {
      await envoyer(`/api/abonnements/${a.id}`, "PATCH", corps);
      onFait();
    } catch (err) {
      setErreur(err.message);
      setEnCours(false);
    }
  }
  const total = totalLignes(lignes), avant = montantPeriode(a.lignes);
  return (
    <form id={FORMULAIRE} ref={cadre} onSubmit={enregistrer}>
      <Section icone="liste" titre="Le forfait">
        <Champ label="Nom du forfait"><input className="champ" value={v.titre} onChange={(e) => maj("titre", e.target.value)} /></Champ>
        <div style={{ marginTop: 10 }}><EditeurLignes lignes={lignes} onChange={setLignes} suffixe={v.frequence === "ANNUEL" ? "par an" : "par mois"} /></div>
        <p className="doux" style={{ margin: "8px 0 0" }}>Un changement s&apos;applique à la prochaine facture ; celles déjà émises ne changent pas.{total !== avant && ` Avant : ${argent(avant)}.`}</p>
      </Section>
      <Section icone="calendrier" titre="La facturation">
        <ChampsFacturation v={v} maj={maj}>
          <Champ label="Fin du service (facultatif)"><input className="champ" type="date" value={v.dateFin} onChange={(e) => maj("dateFin", e.target.value)} /></Champ>
          {dejaFacture && <Champ label="Prochaine période, à partir du"><input className="champ" type="date" value={v.prochaineFacturation} onChange={(e) => maj("prochaineFacturation", e.target.value)} /></Champ>}
        </ChampsFacturation>
        {v.frequence === "MENSUEL" && !dejaFacture && <ChoixNouveauContrat v={v} maj={maj} />}
      </Section>
      <Section icone="personne" titre="Le contact et les notes"><ChampsContact v={v} maj={maj} client={a.client} /><ChampsNotes v={v} maj={maj} /></Section>
      <Refus texte={erreur} />
      <div className="bon-boutons abo-fin"><button type="submit" className="bon-bouton plein grand" disabled={enCours}>{enCours ? "Un instant…" : "Enregistrer"}</button><button type="button" className="bon-bouton grand" onClick={onAnnuler}>Annuler</button></div>
    </form>
  );
}
