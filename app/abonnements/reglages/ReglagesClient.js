"use client";

// Les réglages des abonnements : taxes, paiement, Interac, prélèvement, les deux
// lettres types et ce qui se fait tout seul. Les papiers du bandeau et les
// cartes mènent chacun à sa section.

import { useState } from "react";
import { CHAMPS_BIENVENUE, CHAMPS_ENTENTE, MODELE_BIENVENUE, MODELE_ENTENTE } from "@/lib/ententeAbonnement";
import { C, phraseReglages } from "@/lib/abonnementsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import CarteBarres from "../../components/CarteBarres";
import PrelevementsGestion from "../../components/PrelevementsGestion";
import ReglagesInterac from "../../components/ReglagesInterac";
import ReglagesPrelevement from "../../components/ReglagesPrelevement";
import { PageAbo } from "../PageAbo";
import { Case, Champ, Icone, Link, Message, Section, dateHeure, envoyer, useAgir } from "../ui";

const JOURS = Array.from({ length: 28 }, (_, i) => i + 1);
const POINTS_PRELEVEMENT = [
  "Le client adhère depuis la page de paiement d'une facture, ou par le lien d'adhésion de son abonnement, copié ou envoyé par courriel depuis sa fiche. La page de Stripe vérifie son compte de banque et lui fait signer l'accord de débit préautorisé (DPA, accord d'entreprise) ; Stripe le confirme et avise de chaque débit.",
  "Ensuite, chaque facture de l'abonnement est prélevée à son échéance : son solde, une seule fois. Le courriel et le PDF de la facture disent qu'elle sera prélevée, et à quelle date. Une facture échue avant l'adhésion, ou dont le débit est refusé, se prélève d'un clic sur sa fiche.",
  "Reçu : le paiement s'inscrit sur la facture, aux livres si les Abonnements y sont reliés, avec le reçu par courriel. Refusé par la banque : avis dans la cloche, la facture reste à recevoir. Pas de rappel de retard pendant qu'un débit est en cours.",
  "Les frais de Stripe de chaque débit sont inscrits en frais bancaires. Dans Stripe, active « Prélèvement automatique canadien » et les événements du guide.",
];

export default function ReglagesClient({ reglages, auto: autoInitial, dernier, numeros, courriel, textos, interac, prelevement }) {
  const [r, setR] = useState({ ...reglages, delaiPaiement: String(reglages.delaiPaiement), modeleEntente: reglages.modeleEntente || MODELE_ENTENTE, modeleBienvenue: reglages.modeleBienvenue || MODELE_BIENVENUE });
  const { agir, occupe, message } = useAgir();
  const [ou, setOu] = useState(""); // la section qui montre le message
  const maj = (cle, x) => setR((avant) => ({ ...avant, [cle]: x }));
  const geste = (section, adresse, corps, suite) => { setOu(section); return agir(section, () => envoyer(adresse, "POST", corps), suite); };
  const enregistrer = (section, champs) => geste(section, "/api/abonnements/reglages", Object.fromEntries(champs.map((c) => [c, c === "delaiPaiement" ? Number(r[c]) : r[c]])), "Enregistré.");
  const mot = (section) => ou === section && <Message m={message} />;
  const pied = (section, champs, libelle = "Enregistrer") => <div className="bon-boutons"><button type="button" className="bon-bouton plein grand" disabled={!!occupe} onClick={() => enregistrer(section, champs)}>{occupe === section ? "Un instant…" : libelle}</button>{section.startsWith("modele") && r[section] !== (section === "modeleEntente" ? MODELE_ENTENTE : MODELE_BIENVENUE) && <button type="button" className="bon-bouton grand" onClick={() => window.confirm("Revenir au texte d'origine ?") && maj(section, section === "modeleEntente" ? MODELE_ENTENTE : MODELE_BIENVENUE)}>Texte d&apos;origine</button>}</div>;

  const a = autoInitial, actives = ["factureAuto", "envoiAuto", "texteFacture", "rappelRetard", "texteRappel", "aviser"].filter((c) => a[c]).length;
  const modes = [interac?.actif && "Interac", prelevement?.stripe && "carte", prelevement?.actif && "prélèvement"].filter(Boolean);
  const papier = (id, href, entete, nom, detail, tampon, oui) => ({ id, href, entete, numero: "", nom, detail, tampon, couleur: oui ? "#24713c" : "#9a6208", texte: `${entete} : ${nom}, ${tampon.toLowerCase()}` });
  const papiers = [
    papier("entente", "#entente", "Entente", "Le texte type", "signé en ligne par le client", reglages.modeleEntente ? "Le tien" : "D'origine", true),
    papier("bienvenue", "#bienvenue", "Bienvenue", "La lettre type", "avec ses accès à l'appli", reglages.modeleBienvenue ? "La tienne" : "D'origine", true),
    papier("paiement", "#facturation", "Paiement", "Comment te payer", modes.join(", ") || "sur chaque facture", reglages.modalites || modes.length ? "Réglé" : "À régler", reglages.modalites || modes.length),
  ];

  return (
    <PageAbo actif="reglages"
      bandeau={{ decor: "ententes", titre: "Réglages", phrase: phraseReglages({ reglages, auto: a, interac, prelevement }), papiers }}
      boutons={<button type="button" className="bouton-bandeau" disabled={!!occupe} onClick={() => { geste("verifier", "/api/abonnements/automatisations", { verifier: true }, (d) => (d.resultat?.lignes?.length ? d.resultat.lignes.join(", ") : "Rien à faire aujourd'hui.")); document.getElementById("automatisations").scrollIntoView({ behavior: "smooth", block: "start" }); }}><Icone nom="echange" taille={17} />{occupe === "verifier" ? "Vérification…" : "Vérifier maintenant"}</button>}
      cartes={<>
        <CarteBarres icone="monnaie" teinte={reglages.taxes ? C.VERT : C.GRIS} titre="Taxes" valeur={reglages.taxes ? "TPS et TVQ" : "Sans taxes"} note={reglages.taxes ? (numeros ? "numéros inscrits" : "numéros à inscrire") : "petit fournisseur"} href="#taxes" barres={[]} />
        <CarteBarres icone="calendrier" teinte={C.BLEU} titre="Facturation" valeur={reglages.jourFacturation === 1 ? "Le 1er" : `Le ${reglages.jourFacturation}`} note={`payable en ${pluriel(reglages.delaiPaiement, "jour")}`} href="#facturation" barres={[]} />
        <CarteBarres icone="banque" teinte={modes.length ? C.VIOLET : C.GRIS} titre="Payer en ligne" valeur={modes.length ? pluriel(modes.length, "mode") : "Aucun"} note={modes.join(", ") || "à activer"} href={interac ? "#interac" : "#prelevement"} barres={[]} />
        <CarteBarres icone="reglages" teinte={actives ? C.VERT : C.AMBRE} titre="Automatisations" valeur={`${actives} sur 6`} note={dernier ? `vérifié le ${dateHeure(dernier.le).replace(/ \d{4},.*/, "")}` : "une vérification par jour"} href="#automatisations" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="taxes" icone="monnaie" titre="Taxes">
            <Case coche={r.taxes} onChange={(x) => maj("taxes", x)} aide={r.taxes ? "Ajoutées aux nouvelles factures, aux taux des Paramètres. Les factures déjà émises ne changent pas." : "Petit fournisseur : sous 30 000 $ de ventes taxables sur quatre trimestres de suite, l'inscription est facultative. Les factures disent « Aucune taxe facturée »."}>Facturer la TPS et la TVQ</Case>
            {r.taxes && !numeros && <p className="abo-avis" style={{ "--c": C.AMBRE }}><Icone nom="alerte" taille={17} /><span>Inscris tes numéros de TPS et de TVQ dans <Link href="/gerant/parametres">Paramètres</Link> : ils sont obligatoires sur la facture.</span></p>}
            <p className="doux">Passé 30 000 $ de ventes taxables sur quatre trimestres de suite, il faut s&apos;inscrire et percevoir les taxes dès la vente qui fait dépasser le seuil.</p>
            {mot("taxes")}{pied("taxes", ["taxes"])}
          </Section>
          <Section id="facturation" icone="calendrier" titre="Facturation et paiement">
            <div className="abo-champs">
              <Champ label="Jour proposé"><select className="champ" value={r.jourFacturation} onChange={(e) => maj("jourFacturation", Number(e.target.value))}>{JOURS.map((j) => <option key={j} value={j}>{j === 1 ? "Le 1er du mois" : `Le ${j} du mois`}</option>)}</select></Champ>
              <Champ label="Délai de paiement proposé (jours)"><input className="champ" inputMode="numeric" value={r.delaiPaiement} onChange={(e) => maj("delaiPaiement", e.target.value)} /></Champ>
              <Champ label="Comment te payer (sur la facture et dans les courriels)" large><textarea className="champ" value={r.modalites} onChange={(e) => maj("modalites", e.target.value)} rows={3} placeholder={"Virement Interac à paiement@exemple.com (dépôt automatique), ou comptant à notre bureau.\nIndiquez le numéro de la facture dans le message du virement."} /></Champ>
              <Champ label="Mot au bas de la facture" large><input className="champ" value={r.piedFacture} onChange={(e) => maj("piedFacture", e.target.value)} /></Champ>
            </div>
            {mot("facturation")}{pied("facturation", ["jourFacturation", "delaiPaiement", "modalites", "piedFacture"])}
          </Section>
          {interac && <div id="interac"><ReglagesInterac module="ABO" reglages={interac} qui="clients" ou="la fiche de la facture (ou le tableau de bord)" lieu="Sur la page de paiement de leur facture (lien du courriel et du PDF)" inactif="Inactif : la page de paiement des factures n'offre pas Interac" /></div>}
          {prelevement && <div id="prelevement"><ReglagesPrelevement module="ABO" actif={prelevement.actif} stripe={prelevement.stripe} qui="clients" lieu="sur la page de paiement de leurs factures et par le lien d'adhésion de leur abonnement" points={POINTS_PRELEVEMENT} /><PrelevementsGestion donnees={prelevement.gestion} actif={prelevement.actif} vide="Aucune adhésion pour l'instant : invite un client depuis la fiche de son abonnement." /></div>}
        </div>
        <div>
          <Automatisations depart={autoInitial} {...{ geste, occupe, dernier, courriel, textos }} mot={mot("automatisations") || mot("verifier")} />
          <Modele id="entente" cle="modeleEntente" titre="Lettre d'entente type" sous="Le texte de départ de chaque entente, rempli d'après l'abonnement. Il peut encore être retouché avant l'envoi." champs={CHAMPS_ENTENTE} valeur={r.modeleEntente} onChange={(x) => maj("modeleEntente", x)} note="Un point de départ, pas un avis juridique : fais-le relire au besoin.">{mot("modeleEntente")}{pied("modeleEntente", ["modeleEntente"])}</Modele>
          <Modele id="bienvenue" cle="modeleBienvenue" titre="Lettre de bienvenue type" sous="Envoyée au client avec ses accès à l'appli, quand son entente revient signée ou sur demande. Une ligne « Objet : … » en tête devient le sujet du courriel." champs={CHAMPS_BIENVENUE} valeur={r.modeleBienvenue} onChange={(x) => maj("modeleBienvenue", x)}>{mot("modeleBienvenue")}{pied("modeleBienvenue", ["modeleBienvenue"])}</Modele>
        </div>
      </div>
    </PageAbo>
  );
}

function Modele({ id, titre, sous, champs, valeur, onChange, note, children }) {
  return (
    <Section id={id} icone="crayon" titre={titre} sous={sous}>
      <textarea className="champ abo-modele" value={valeur} onChange={(e) => onChange(e.target.value)} rows={14} aria-label={titre} />
      <details><summary>Les champs remplis tout seuls</summary><ul>{champs.map(([c, l]) => <li key={c}><code>{c}</code> : {l}</li>)}</ul></details>
      {children}
      {note && <p className="doux" style={{ marginTop: 10 }}>{note}</p>}
    </Section>
  );
}

// Chaque case s'enregistre tout de suite
function Automatisations({ depart, geste, occupe, dernier, courriel, textos, mot }) {
  const [v, setV] = useState({ ...depart, joursRappel: String(depart.joursRappel) });
  async function changer(x) {
    const avant = v, n = { ...v, ...x };
    setV(n);
    if (!await geste("automatisations", "/api/abonnements/automatisations", { ...n, joursRappel: Number(n.joursRappel) }, "Enregistré.")) setV(avant);
  }
  const SANS_TEXTO = "Exige les textos automatiques (Administrateur, Modules, avec un compte Twilio).";
  const ligne = (cle, nom, aide) => <Case coche={v[cle]} disabled={!!occupe} onChange={(x) => changer({ [cle]: x })} aide={aide}>{nom}</Case>;
  return (
    <Section id="automatisations" icone="reglages" titre="Ce qui se fait tout seul" sous="Une vérification par jour, entre 8 h et 18 h.">
      {mot}
      <div className="abo-cases">
        {ligne("factureAuto", "Émettre la facture de chaque période", "Le jour venu, aux livres aussi si la comptabilité est reliée.")}
        {ligne("envoiAuto", "L'envoyer par courriel", courriel ? "En PDF. Une facture de rattrapage de plus de 7 jours ne part pas toute seule : elle t'est signalée." : "Exige l'envoi de courriel (RESEND_API_KEY).")}
        {ligne("texteFacture", "L'envoyer aussi par texto", textos ? "Montant, échéance et lien de paiement, au cellulaire de l'abonnement, sinon au téléphone du client." : SANS_TEXTO)}
        {ligne("rappelRetard", "Rappeler par courriel les clients en retard", "Un seul rappel par facture, avec le PDF et comment te payer.")}
        {ligne("texteRappel", "Les rappeler aussi par texto", textos ? "Un seul par facture, avec le solde et le lien de paiement." : SANS_TEXTO)}
        {(v.rappelRetard || v.texteRappel) && <label className="abo-jours"><input className="champ" inputMode="numeric" value={v.joursRappel} onChange={(e) => setV({ ...v, joursRappel: e.target.value })} onBlur={() => v.joursRappel !== String(depart.joursRappel) && changer({})} />jours après l&apos;échéance</label>}
        {ligne("aviser", "M'aviser dans la cloche", "Factures émises, envoyées, en retard, ententes signées ou refusées.")}
      </div>
      {dernier && <p className="doux" style={{ marginTop: 10 }}>Dernière vérification le {dateHeure(dernier.le)} : {dernier.lignes.join(", ") || "rien à faire"}</p>}
    </Section>
  );
}
