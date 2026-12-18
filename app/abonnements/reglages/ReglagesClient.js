"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../components/BandeauSection";
import { CHAMPS_ENTENTE, MODELE_ENTENTE, CHAMPS_BIENVENUE, MODELE_BIENVENUE } from "@/lib/ententeAbonnement";
import ReglagesInterac from "../../components/ReglagesInterac";
import ReglagesPrelevement from "../../components/ReglagesPrelevement";
import PrelevementsGestion from "../../components/PrelevementsGestion";
import { NavAbo, Section, Champ, champStyle, Erreur, Succes, BoutonTexte, bouton, boutonContour, lien, Link } from "../ui";

const quand = (d) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(d));

function Case({ coche, onChange, children, aide }) {
  return (
    <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13.5, padding: "8px 0", cursor: "pointer" }} className="ligne-info">
      <input type="checkbox" checked={coche} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 3 }} />
      <span><strong>{children}</strong>{aide && <span style={{ display: "block", color: "var(--text-muted)", fontSize: 12.5, marginTop: 2 }}>{aide}</span>}</span>
    </label>
  );
}

export default function ReglagesClient({ reglages, auto: autoInitial, dernier, numeros, courriel, textos, interac, prelevement }) {
  const router = useRouter();
  const [r, setR] = useState({ ...reglages, delaiPaiement: String(reglages.delaiPaiement), modeleEntente: reglages.modeleEntente || MODELE_ENTENTE, modeleBienvenue: reglages.modeleBienvenue || MODELE_BIENVENUE });
  const [auto, setAuto] = useState({ ...autoInitial, joursRappel: String(autoInitial.joursRappel) });
  const [enCours, setEnCours] = useState("");
  const [msg, setMsg] = useState({}); // { [section]: { erreur, succes } }

  async function poster(cle, url, corps, succes) {
    setEnCours(cle);
    setMsg((m) => ({ ...m, [cle]: {} }));
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const data = await res.json().catch(() => ({}));
    setEnCours("");
    if (!res.ok) { setMsg((m) => ({ ...m, [cle]: { erreur: data.erreur || "Erreur." } })); return null; }
    setMsg((m) => ({ ...m, [cle]: { succes: typeof succes === "function" ? succes(data) : succes } }));
    router.refresh();
    return data;
  }

  const enregistrer = (cle, champs) => poster(cle, "/api/abonnements/reglages", Object.fromEntries(champs.map((c) => [c, c === "delaiPaiement" ? Number(r[c]) : r[c]])), "Enregistré.");
  const enregistrerAuto = (maj) => {
    const n = { ...auto, ...maj };
    setAuto(n);
    return poster("auto", "/api/abonnements/automatisations", { ...n, joursRappel: Number(n.joursRappel) }, "Enregistré.");
  };
  const verifier = () => poster("verif", "/api/abonnements/automatisations", { verifier: true }, (d) => (d.resultat?.lignes?.length ? d.resultat.lignes.join(" · ") : "Rien à faire aujourd'hui."));
  const Messages = ({ cle }) => <><Erreur texte={msg[cle]?.erreur} /><Succes texte={msg[cle]?.succes} /></>;
  const jours = Array.from({ length: 28 }, (_, i) => i + 1);

  return (
    <div className="conteneur-page conteneur-formulaire">
      <BandeauSection icone="⚙️" titre="Réglages des abonnements" sousTitre="Taxes, paiement, lettre d'entente type et automatisations." />
      <NavAbo actif="/abonnements/reglages" />

      <Section titre="Taxes">
        <Case coche={r.taxes} onChange={(v) => setR({ ...r, taxes: v })} aide={r.taxes
          ? "La TPS et la TVQ s'ajoutent aux nouvelles factures, aux taux des Paramètres. Les factures déjà émises ne changent pas."
          : "Petit fournisseur : sous 30 000 $ de ventes taxables sur quatre trimestres consécutifs, l'inscription à la TPS et à la TVQ est facultative. Les factures portent la mention « Aucune taxe facturée »."}>
          Facturer la TPS et la TVQ
        </Case>
        {r.taxes && !numeros && (
          <p style={{ fontSize: 12.5, color: "#b7791f", margin: "6px 0" }}>
            Inscrivez vos numéros de TPS et de TVQ dans <Link href="/gerant/parametres" style={lien}>Paramètres</Link> : ils sont obligatoires sur une facture qui en exige.
          </p>
        )}
        <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "6px 0 10px" }}>
          Dès que vos revenus taxables dépassent 30 000 $ sur quatre trimestres consécutifs, vous devez vous inscrire et percevoir les taxes à partir de la vente qui vous fait dépasser le seuil. Le tableau de bord montre votre revenu mensuel récurrent pour le surveiller.
        </p>
        <Messages cle="taxes" />
        <button type="button" onClick={() => enregistrer("taxes", ["taxes"])} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>{enCours === "taxes" ? "…" : "Enregistrer"}</button>
      </Section>

      <Section titre="Facturation et paiement" sousTitre="Valeurs proposées aux nouveaux abonnements, et texte imprimé sur chaque facture.">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
          <Champ label="Jour de facturation proposé">
            <select value={r.jourFacturation} onChange={(e) => setR({ ...r, jourFacturation: Number(e.target.value) })} style={champStyle}>
              {jours.map((j) => <option key={j} value={j}>{j === 1 ? "Le 1er du mois" : `Le ${j} du mois`}</option>)}
            </select>
          </Champ>
          <Champ label="Délai de paiement proposé (jours)"><input inputMode="numeric" value={r.delaiPaiement} onChange={(e) => setR({ ...r, delaiPaiement: e.target.value })} style={champStyle} /></Champ>
        </div>
        <Champ label="Comment vous payer (imprimé sur la facture et dans les courriels)">
          <textarea value={r.modalites} onChange={(e) => setR({ ...r, modalites: e.target.value })} rows={3} placeholder={"Virement Interac à paiement@exemple.com (dépôt automatique), ou comptant à notre bureau.\nIndiquez le numéro de la facture dans le message du virement."} style={{ ...champStyle, resize: "vertical" }} />
        </Champ>
        <Champ label="Mot au bas de la facture"><input value={r.piedFacture} onChange={(e) => setR({ ...r, piedFacture: e.target.value })} style={champStyle} /></Champ>
        <Messages cle="facturation" />
        <button type="button" onClick={() => enregistrer("facturation", ["jourFacturation", "delaiPaiement", "modalites", "piedFacture"])} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>{enCours === "facturation" ? "…" : "Enregistrer"}</button>
      </Section>

      {interac && (
        <div id="interac">
          <ReglagesInterac
            module="ABO" reglages={interac} qui="clients" ou="la fiche de la facture (ou le tableau de bord)"
            lieu="Sur la page de paiement de leur facture (lien du courriel et du PDF)"
            inactif="Inactif — la page de paiement des factures n'offre pas Interac"
          />
        </div>
      )}

      {prelevement && (
        <div id="prelevement" style={{ display: "grid", gap: 14, marginBottom: 14 }}>
          <ReglagesPrelevement
            module="ABO" actif={prelevement.actif} stripe={prelevement.stripe} qui="clients"
            lieu="sur la page de paiement de leurs factures et par le lien d'adhésion de leur abonnement"
            points={[
              "Le client adhère depuis la page de paiement d'une facture, ou par le lien d'adhésion de son abonnement — copié ou envoyé par courriel depuis la fiche de l'abonnement. La page sécurisée de Stripe vérifie son compte de banque et lui fait signer l'accord de débit préautorisé (DPA, accord d'entreprise) ; Stripe le confirme et avise de chaque débit.",
              "Ensuite, chaque facture de l'abonnement est prélevée à son échéance : son solde, une seule fois. Le courriel et le PDF de la facture disent qu'elle sera prélevée, et à quelle date. Une facture échue avant l'adhésion, ou dont le débit est refusé, se prélève d'un clic sur sa fiche (« Prélever maintenant »).",
              "Reçu : le paiement s'inscrit sur la facture (Prélèvement préautorisé), aux livres si les Abonnements y sont reliés, avec le reçu par courriel. Refusé par la banque : avis dans la cloche, la facture reste à recevoir. Pas de rappel de retard pendant qu'un débit est en cours.",
              "Les frais de Stripe de chaque débit sont inscrits en frais bancaires. Dans Stripe, active « Prélèvement automatique canadien » et les événements du guide.",
            ]}
          />
          <PrelevementsGestion donnees={prelevement.gestion} actif={prelevement.actif} vide="Aucune adhésion pour l'instant : invite un client depuis la fiche de son abonnement." />
        </div>
      )}

      <Section titre="Lettre d'entente type" sousTitre="Le texte de départ de chaque entente, rempli avec la fiche de l'abonnement. Chaque entente peut encore être retouchée avant l'envoi.">
        <textarea value={r.modeleEntente} onChange={(e) => setR({ ...r, modeleEntente: e.target.value })} rows={18} style={{ ...champStyle, resize: "vertical", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5, lineHeight: 1.5 }} aria-label="Modèle de l'entente" />
        <details style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Champs remplis tout seuls</summary>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
            {CHAMPS_ENTENTE.map(([c, l]) => <li key={c}><code>{c}</code> : {l}</li>)}
          </ul>
        </details>
        <Messages cle="entente" />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => enregistrer("entente", ["modeleEntente"])} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>{enCours === "entente" ? "…" : "Enregistrer le modèle"}</button>
          <BoutonTexte onClick={() => { if (window.confirm("Revenir au texte d'origine ?")) setR({ ...r, modeleEntente: MODELE_ENTENTE }); }} couleur="var(--text-muted)">Revenir au texte d&apos;origine</BoutonTexte>
        </div>
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "10px 0 0" }}>Ce texte est un point de départ, pas un avis juridique : faites-le relire au besoin.</p>
      </Section>

      <Section id="bienvenue" titre="Lettre de bienvenue type" sousTitre="Envoyée par courriel au client avec ses accès à son appli : quand son entente revient signée (au choix, sur la fiche de l'abonnement) ou sur demande. Une ligne « Objet : … » en tête devient le sujet du courriel.">
        <textarea value={r.modeleBienvenue} onChange={(e) => setR({ ...r, modeleBienvenue: e.target.value })} rows={16} style={{ ...champStyle, resize: "vertical", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12.5, lineHeight: 1.5 }} aria-label="Modèle de la lettre de bienvenue" />
        <details style={{ fontSize: 12.5, margin: "4px 0 10px" }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Champs remplis tout seuls</summary>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
            {CHAMPS_BIENVENUE.map(([c, l]) => <li key={c}><code>{c}</code> : {l}</li>)}
          </ul>
        </details>
        <Messages cle="bienvenue" />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => enregistrer("bienvenue", ["modeleBienvenue"])} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>{enCours === "bienvenue" ? "…" : "Enregistrer le modèle"}</button>
          <BoutonTexte onClick={() => { if (window.confirm("Revenir au texte d'origine ?")) setR({ ...r, modeleBienvenue: MODELE_BIENVENUE }); }} couleur="var(--text-muted)">Revenir au texte d&apos;origine</BoutonTexte>
        </div>
      </Section>

      <Section id="automatisations" titre="Automatisations" sousTitre="Une vérification par jour, entre 8 h et 18 h.">
        <Case coche={auto.factureAuto} onChange={(v) => enregistrerAuto({ factureAuto: v })} aide="Le jour venu, la facture de la période est émise (et inscrite aux livres si la comptabilité est reliée).">
          Facturer chaque période toute seule
        </Case>
        <Case coche={auto.envoiAuto} onChange={(v) => enregistrerAuto({ envoiAuto: v })} aide={courriel
          ? "Chaque nouvelle facture part par courriel au client, en PDF. Une facture de rattrapage de plus de 7 jours n'est pas envoyée toute seule : elle vous est signalée."
          : "Exige l'envoi de courriel (clé RESEND_API_KEY de l'installation)."}>
          Envoyer la facture par courriel
        </Case>
        <Case coche={auto.texteFacture} onChange={(v) => enregistrerAuto({ texteFacture: v })} aide={textos
          ? "Avec la facturation automatique : chaque nouvelle facture part aussi par texto (montant, échéance, lien de paiement en ligne), au cellulaire de l'abonnement, sinon au téléphone du client."
          : "Exige le module Textos automatiques (Administrateur → Modules, avec un compte Twilio)."}>
          Envoyer la facture par texto
        </Case>
        <div className="ligne-info" style={{ padding: "8px 0" }}>
          <Case coche={auto.rappelRetard} onChange={(v) => enregistrerAuto({ rappelRetard: v })} aide="Un seul rappel par facture, avec la facture en PDF et vos modes de paiement.">
            Rappel par courriel aux clients en retard
          </Case>
          <Case coche={auto.texteRappel} onChange={(v) => enregistrerAuto({ texteRappel: v })} aide={textos
            ? "Un seul texto de rappel par facture, avec le solde et le lien de paiement en ligne."
            : "Exige le module Textos automatiques (Administrateur → Modules, avec un compte Twilio)."}>
            Rappel par texto aux clients en retard
          </Case>
          {(auto.rappelRetard || auto.texteRappel) && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginLeft: 26 }}>
              <input inputMode="numeric" value={auto.joursRappel} onChange={(e) => setAuto({ ...auto, joursRappel: e.target.value })} onBlur={() => enregistrerAuto({})} style={{ ...champStyle, width: 70, marginBottom: 0 }} />
              jours après l&apos;échéance
            </label>
          )}
        </div>
        <Case coche={auto.aviser} onChange={(v) => enregistrerAuto({ aviser: v })} aide="Factures émises, envoyées, en retard, ententes signées ou refusées.">
          M&apos;aviser dans la cloche
        </Case>
        <Messages cle="auto" />
        <Messages cle="verif" />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
          <button type="button" onClick={verifier} disabled={Boolean(enCours)} style={boutonContour}>{enCours === "verif" ? "…" : "▶ Vérifier maintenant"}</button>
          {dernier && <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Dernière vérification le {quand(dernier.le)} : {dernier.lignes.join(" · ")}</span>}
        </div>
      </Section>
    </div>
  );
}
