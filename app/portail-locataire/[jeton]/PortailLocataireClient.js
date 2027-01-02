"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CATEGORIES_DOCUMENTS, CATEGORIES_REPARATION, STATUTS_REPARATION, STATUTS_BAIL, MODES_PAIEMENT,
  argent, dateLisible, soldeBail, releveBail, trouver, libelle, taille, servicesLisibles, adresseLogement, nomLogement, ajouterMois, dureeMois,
} from "@/lib/immobilierCalculs";
import { Onglets, PastilleCode, ChampsFormulaire, Erreur, boutonPrincipal, labelStyle } from "@/app/copropriete/ui";
import EnTetePortail from "@/app/components/EnTetePortail";
import { RueIllustree } from "@/app/components/RueIllustree";
import CaseSignature from "@/app/components/CaseSignature";
import { Icone, TEINTES, CarteChiffre, Pastille, TitrePanneau, BoutonAction, stylePanneau } from "@/app/components/StyleSection";
import PayerInterac from "@/app/components/PayerInterac";
import { messageVirement } from "@/lib/interacCalculs";
import PrelevementPortail from "@/app/components/PrelevementPortail";

// Violet de la marque Immobilier
const TEINTE_IMMO = { couleur: "var(--immo)", fond: "var(--immo-fond)" };

function Bloc({ icone = "liste", teinte = TEINTE_IMMO, titre, sousTitre, droite, children, style }) {
  return (
    <div style={{ ...stylePanneau, ...style }}>
      <TitrePanneau icone={icone} teinte={teinte} titre={titre} sousTitre={sousTitre} droite={droite} />
      {children}
    </div>
  );
}

function Vide({ children }) {
  return <p style={{ fontSize: 13.5, color: "var(--text-muted)", margin: 0 }}>{children}</p>;
}

function Ligne({ label, valeur, premiere }) {
  if (valeur == null || valeur === "") return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 2px", borderTop: premiere ? "none" : "1px solid var(--border)", fontSize: 13.5 }}>
      <span style={{ color: "var(--text-muted)" }}>{label}</span>
      <span style={{ fontWeight: 700, textAlign: "right" }}>{valeur}</span>
    </div>
  );
}

const ONGLETS = [
  { code: "LOGEMENT", label: "Mon logement" },
  { code: "DOCUMENTS", label: "Documents" },
  { code: "REPARATIONS", label: "Réparations" },
];

const jour = (n) => (n === 1 ? "1er" : String(n));
// Moment précis (signature, demande) : la journée au Québec
const jourQc = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto" }).format(new Date(d));

export default function PortailLocataireClient({ jeton, locataire, entreprise, baux, documents, reparations, aSigner = [], releves31 = [], immeubles = [], visuel, paiementEnLigne = null, retourPaiement = null, interac = null, declarationsInterac = [], prelevementPossible = false, prelevements = [], retourPrelevement = null }) {
  const prelevement = { possible: prelevementPossible, liste: prelevements, retour: retourPrelevement };
  const [declarations, setDeclarations] = useState(declarationsInterac);
  const interacProps = interac ? { interac, declarations, setDeclarations } : null;
  // Après un paiement réussi, plus de bouton tant que Stripe n'a pas confirmé
  const enLigne = retourPaiement === "reussi" ? null : paiementEnLigne;
  const [onglet, setOnglet] = useState("LOGEMENT");
  const actifs = baux.filter((b) => b.statut === "ACTIF");
  // Anciens baux : seulement s'il y reste un solde
  const anciens = baux.filter((b) => b.statut !== "ACTIF" && Math.abs(soldeBail(b)) > 0.005);
  const solde = [...actifs, ...anciens].reduce((t, b) => t + soldeBail(b), 0);
  const ouvertes = reparations.filter((r) => trouver(STATUTS_REPARATION, r.statut)?.ouverte).length;
  const avisAttente = actifs.filter((b) => b.avisEnvoyeLe && !b.reponseAvis && b.dateFin);
  // L'avis de modification à signer se répond dans le bloc de l'avis
  const docsASigner = aSigner.filter((d) => !(d.document.genre === "AVIS_MODIFICATION" && avisAttente.some((b) => b.id === d.document.bailId)));
  // En tête : son immeuble sous le ciel du moment, son logement marqué d'un 📍
  const siens = new Set(actifs.map((b) => b.logement.id));
  const infos = Object.fromEntries(immeubles.flatMap((im) => im.logements.map((lg) => [lg.id, siens.has(lg.id) ? { etat: "OK", vous: true, texte: "Votre logement" } : { etat: "OK", texte: "" }])));
  const bail = actifs[0];
  const phrase = bail ? adresseLogement(bail.logement) : "Votre espace locataire.";
  const puces = [
    solde > 0.005 ? `💳 ${argent(solde)} à payer` : "✅ Compte à jour",
    ...(bail ? [`📅 Loyer de ${argent(bail.loyer)} le ${jour(bail.jourPaiement || 1)} du mois`] : []),
    ...(ouvertes ? [`🛠️ ${ouvertes} réparation${ouvertes > 1 ? "s" : ""} en cours`] : []),
    ...(docsASigner.length ? [`✍️ ${docsASigner.length} à signer`] : []),
  ];
  return (
      <div className="portail-page">
        <EnTetePortail
          entreprise={entreprise} espace="Espace locataire" visuel={{ ...visuel, prenom: String(locataire.nom || "").trim().split(/\s+/)[0] }}
          badge="🏠 ESPACE LOCATAIRE" phrase={phrase} puces={puces}
          scene={immeubles.length > 0 && <RueIllustree immeubles={immeubles} infos={infos} moment={visuel.moment} saison={visuel.saison} hauteurMax={210} />}
        />

        {retourPaiement === "reussi" && (
          <BandeauPaiement couleur="var(--success)" titre="Paiement reçu — merci !">
            Votre paiement est en cours de confirmation : il paraîtra à votre compte dans quelques instants, et votre reçu vous sera envoyé par courriel.
          </BandeauPaiement>
        )}
        {retourPaiement === "annule" && (
          <BandeauPaiement couleur="var(--text-muted)" titre="Paiement annulé">Rien n'a été débité. Vous pouvez réessayer quand vous voulez.</BandeauPaiement>
        )}

        <div className="grille-trois" style={{ marginBottom: 20 }}>
          <CarteChiffre
            titre={solde < -0.005 ? "Payé d'avance" : "Solde dû"} montant={argent(Math.abs(solde))}
            teinte={solde > 0.005 ? "var(--danger)" : "var(--success)"} couleur={solde > 0.005 ? "var(--danger)" : "var(--success)"}
            note={solde > 0.005 ? "Loyer à payer" : "Votre compte est à jour"} onClick={() => setOnglet("LOGEMENT")}
          />
          <CarteChiffre titre="Réparations en cours" montant={String(ouvertes)} teinte="var(--accent)" note={`${reparations.length} au total`} onClick={() => setOnglet("REPARATIONS")} />
          <CarteChiffre titre="Documents" montant={String(documents.length + releves31.length)} teinte="var(--bleu)" note={releves31.length ? "Bail, avis, relevé 31…" : "Bail, avis, reçus…"} onClick={() => setOnglet("DOCUMENTS")} />
        </div>

        {docsASigner.length > 0 && (
          <Bloc icone="document" teinte={TEINTES.ambre} titre={docsASigner.length > 1 ? `${docsASigner.length} documents à signer` : "Document à signer"} sousTitre="Lisez-le et signez-le en ligne" style={{ border: "1.5px solid var(--marque)" }}>
            {docsASigner.map((d, i) => (
              <a key={d.id} href={`/signature/${d.jeton}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)", textDecoration: "none", color: "var(--text)" }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>✍️ {d.document.titre}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>Demandé le {jourQc(d.demandeLe)}</span>
                </span>
                <Icone nom="chevron" taille={16} couleur="var(--text-muted)" />
              </a>
            ))}
          </Bloc>
        )}

        {avisAttente.map((b) => <ReponseAvis key={b.id} bail={b} jeton={jeton} nomLocataire={locataire.nom} />)}

        <Onglets options={ONGLETS} valeur={onglet} onChange={setOnglet} />
        {onglet === "LOGEMENT" && (
          <>
            {actifs.length === 0 && <Bloc icone="maison" teinte={TEINTES.bleu} titre="Mon logement"><Vide>Aucun bail en cours à votre nom.</Vide></Bloc>}
            {actifs.map((b) => <Bail key={b.id} bail={b} jeton={jeton} locataireId={locataire.id} enLigne={enLigne} interac={interacProps} prelevement={prelevement} />)}
            {anciens.map((b) => <Bail key={b.id} bail={b} jeton={jeton} locataireId={locataire.id} enLigne={enLigne} interac={interacProps} ancien />)}
          </>
        )}
        {onglet === "DOCUMENTS" && <><Releves31 releves31={releves31} jeton={jeton} /><Documents documents={documents} jeton={jeton} aucunAutre={releves31.length > 0} /></>}
        {onglet === "REPARATIONS" && <Reparations reparations={reparations} actifs={actifs} jeton={jeton} locataireId={locataire.id} />}
        <p style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12, color: "var(--text-muted)", textAlign: "center", margin: "24px 0 8px" }}>
          <Icone nom="cadenas" taille={14} couleur="var(--text-muted)" /> Ce lien vous est personnel : ne le partagez pas.
        </p>
      </div>
  );
}

// Avis de modification en attente : le locataire répond d'ici un mois, et
// signe sa réponse (nom, signature, consentement) — elle est consignée au bail
function ReponseAvis({ bail, jeton, nomLocataire }) {
  const router = useRouter();
  const [choix, setChoix] = useState("");
  const [nom, setNom] = useState(nomLocataire || "");
  const [signature, setSignature] = useState(null);
  const [consentement, setConsentement] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const debut = new Date(new Date(bail.dateFin).getTime() + 86400000);
  const limite = ajouterMois(bail.avisEnvoyeLe, 1);
  const options = [
    { code: "ACCEPTE", label: `J'accepte (nouveau loyer de ${argent(bail.nouveauLoyer ?? bail.loyer)})` },
    { code: "REFUSE", label: "Je refuse et je reste", detail: "Le propriétaire pourra demander au Tribunal administratif du logement de fixer le loyer. Exception : si la section F de votre bail s'applique (immeuble construit ou transformé depuis cinq ans ou moins), refuser oblige à quitter à la fin du bail." },
    { code: "QUITTE", label: "Je quitte à la fin du bail", detail: `Le ${dateLisible(bail.dateFin)}.` },
  ];
  async function repondre() {
    setErreur("");
    if (!choix) return setErreur("Choisissez votre réponse.");
    if (!nom.trim()) return setErreur("Entrez votre nom.");
    if (!signature) return setErreur("Signez dans la case.");
    if (!consentement) return setErreur("Cochez la case de consentement.");
    if (!window.confirm("Transmettre votre réponse signée au propriétaire ? Elle ne pourra plus être changée ici.")) return;
    setEnCours(true);
    const res = await fetch(`/api/portail-locataire/${jeton}/avis`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bailId: bail.id, reponse: choix, nom, signature, consentement }) });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Envoi impossible.");
    router.refresh();
  }
  return (
    <Bloc icone="cloche" teinte={TEINTES.ambre} titre="Avis de modification de votre bail" sousTitre={`Reçu le ${dateLisible(bail.avisEnvoyeLe)} · réponse attendue d'ici le ${dateLisible(limite)}`} style={{ border: "1.5px solid var(--marque)" }}>
      <p style={{ fontSize: 13.5, margin: "0 0 10px" }}>
        À compter du <strong>{dateLisible(debut)}</strong>, votre loyer passerait de <strong>{argent(bail.loyer)}</strong> à <strong>{argent(bail.nouveauLoyer ?? bail.loyer)}</strong> par mois. Sans réponse d'ici un mois après la réception de l'avis, vous êtes réputé accepter.
      </p>
      <div style={{ display: "grid", gap: 8, marginBottom: 12 }} role="radiogroup">
        {options.map((c) => (
          <label key={c.code} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: 11, borderRadius: 12, cursor: "pointer", background: "var(--bg)", border: `1.5px solid ${choix === c.code ? "var(--marque)" : "var(--border)"}` }}>
            <input type="radio" name={`avis-${bail.id}`} checked={choix === c.code} onChange={() => setChoix(c.code)} style={{ width: 19, height: 19, marginTop: 1, flexShrink: 0, accentColor: "var(--marque)" }} />
            <span>
              <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{c.label}</span>
              {c.detail && <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{c.detail}</span>}
            </span>
          </label>
        ))}
      </div>
      {choix && (
        <>
          <label style={labelStyle}>Votre nom</label>
          <input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" style={{ width: "100%", padding: "11px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)", fontSize: 16, marginBottom: 10, boxSizing: "border-box" }} />
          <label style={labelStyle}>Votre signature</label>
          <CaseSignature onChange={setSignature} />
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, marginBottom: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} style={{ width: 19, height: 19, flexShrink: 0 }} />
            <span>J'ai lu l'avis et je consens à signer ma réponse électroniquement ; ma signature électronique a la même valeur que ma signature à la main.</span>
          </label>
          <BoutonAction icone="crochet" onClick={repondre} disabled={enCours} style={{ width: "100%" }}>{enCours ? "Envoi…" : "Signer et transmettre ma réponse"}</BoutonAction>
        </>
      )}
      <Erreur texte={erreur} />
    </Bloc>
  );
}

function Bail({ bail, jeton, ancien, enLigne, interac, prelevement }) {
  const [tout, setTout] = useState(false);
  const solde = soldeBail(bail);
  const releve = releveBail(bail).reverse();
  const etat = solde > 0.005
    ? { texte: `Solde dû : ${argent(solde)}`, couleur: "var(--danger)", fond: "var(--danger-fond)" }
    : solde < -0.005
      ? { texte: `Payé d'avance : ${argent(-solde)}`, couleur: "var(--success)", fond: "var(--success-fond)" }
      : { texte: "À jour", couleur: "var(--success)", fond: "var(--success-fond)" };
  const colocataires = bail.locataires.map((l) => l.nom).join(", ");
  const duree = dureeMois(bail);
  return (
    <Bloc
      icone="maison" teinte={TEINTES.bleu} titre={ancien ? `Ancien bail — ${nomLogement(bail.logement)}` : nomLogement(bail.logement)}
      sousTitre={adresseLogement(bail.logement)}
      droite={<Pastille couleur={etat.couleur} fond={etat.fond}>{etat.texte}</Pastille>}
    >
      {enLigne && solde >= 0.5 && <PayerEnLigne jeton={jeton} bail={bail} solde={solde} modeTest={enLigne.modeTest} />}
      {!ancien && (() => {
        const mien = prelevement?.liste.find((x) => x.bailId === bail.id) || null;
        return (prelevement?.possible || mien) && <PrelevementPortail url={`/api/portail-locataire/${jeton}/prelevement`} cible={{ bailId: bail.id }} prelevement={mien} retour={prelevement.retour} quoi="votre loyer et vos frais du mois" />;
      })()}
      {interac && (solde > 0.005 || (!ancien && interac.declarations.some((d) => d.bailId === bail.id))) && (
        <PayerInterac
          interac={interac.interac} url={`/api/portail-locataire/${jeton}/interac`} cible={{ bailId: bail.id }} solde={solde}
          message={messageVirement("Loyer", bail.logement.adresseCivique || [bail.logement.immeuble?.adresse || bail.logement.immeuble?.nom, nomLogement(bail.logement).replace(/^Logement/, "logement")].filter(Boolean).join(", "))}
          declarations={interac.declarations.filter((d) => d.bailId === bail.id)} onDeclarations={interac.setDeclarations}
        />
      )}
      {!ancien && (
        <>
          <Ligne premiere label="Loyer" valeur={`${argent(bail.loyer)} par mois, payable le ${jour(bail.jourPaiement)}`} />
          <Ligne label="Bail" valeur={bail.dateFin ? `du ${dateLisible(bail.dateDebut)} au ${dateLisible(bail.dateFin)}${duree ? ` (${duree} mois)` : ""}` : `depuis le ${dateLisible(bail.dateDebut)}, durée indéterminée`} />
          <Ligne label="Le loyer comprend" valeur={servicesLisibles(bail.services)} />
          <Ligne label="Pièces" valeur={bail.logement.pieces} />
          {bail.locataires.length > 1 && <Ligne label="Locataires" valeur={colocataires} />}
          {bail.reponseAvis && <Ligne label="Renouvellement" valeur={`${bail.reponseAvis === "QUITTE" ? `Départ prévu le ${dateLisible(bail.dateFin)}` : bail.reponseAvis === "ACCEPTE" ? `Nouveau loyer de ${argent(bail.nouveauLoyer ?? bail.loyer)} accepté` : "Modification refusée"}${bail.reponseAvisLe ? ` — signé par ${bail.reponseAvisPar} le ${jourQc(bail.reponseAvisLe)}` : ""}`} />}
        </>
      )}
      {ancien && <Ligne premiere label="Bail" valeur={<PastilleCode liste={STATUTS_BAIL} code={bail.statut} />} />}
      {releve.length > 0 && (
        <>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-muted)", margin: "14px 0 6px" }}>Relevé de compte</div>
          {(tout ? releve : releve.slice(0, 8)).map((l, i) => (
            <div key={`${l.genre}-${l.id}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "9px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13.5, fontWeight: 600 }}>
                  {l.genre === "paiement" ? "Paiement reçu" : l.libelle}
                  {l.genre === "paiement" && <> · <a href={`/api/portail-locataire/${jeton}/recus/${l.id}`} target="_blank" rel="noreferrer" style={{ color: "var(--accent-ombre)", fontWeight: 700 }}>reçu</a></>}
                </span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{dateLisible(l.date)}{l.genre === "paiement" && bail.paiements.find((p) => p.id === l.id)?.mode ? ` · ${libelle(MODES_PAIEMENT, bail.paiements.find((p) => p.id === l.id).mode)}` : ""}</span>
              </span>
              <span style={{ textAlign: "right", flexShrink: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 800, color: l.montant < 0 ? "var(--success)" : "var(--text)" }}>{argent(l.montant)}</span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>Solde {argent(l.solde)}</span>
              </span>
            </div>
          ))}
          {releve.length > 8 && !tout && <BoutonAction icone="liste" onClick={() => setTout(true)} style={{ width: "100%", marginTop: 10 }}>Tout le relevé ({releve.length} lignes)</BoutonAction>}
        </>
      )}
    </Bloc>
  );
}

function LienDocument({ d, jeton, premiere }) {
  return (
    <a href={`/api/portail-locataire/${jeton}/documents/${d.id}${d.signeLe ? "?version=signee" : ""}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: premiere ? "none" : "1px solid var(--border)", textDecoration: "none", color: "var(--text)" }}>
      <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, background: TEINTES.bleu.fond, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icone nom="document" taille={18} couleur={TEINTES.bleu.couleur} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{d.titre}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{dateLisible(d.date || d.creeLe)} · {taille(d.taille)}{d.signeLe && ` · ✅ signé le ${jourQc(d.signeLe)}`}</span>
      </span>
      <Icone nom="chevron" taille={16} couleur="var(--text-muted)" />
    </a>
  );
}

// Relevés 31 : pour la composante logement du crédit d'impôt pour solidarité
function Releves31({ releves31, jeton }) {
  if (releves31.length === 0) return null;
  const plusieurs = new Set(releves31.map((r) => r.annee)).size < releves31.length;
  return (
    <Bloc icone="document" teinte={TEINTES.vert} titre="Relevé 31" sousTitre="Pour le crédit d'impôt pour solidarité (annexe D de votre déclaration du Québec)">
      {releves31.map((r, i) => (
        <a key={r.id} href={`/api/portail-locataire/${jeton}/releves31/${r.id}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)", textDecoration: "none", color: "var(--text)" }}>
          <span style={{ flexShrink: 0, width: 36, height: 36, borderRadius: 10, background: TEINTES.bleu.fond, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icone nom="document" taille={18} couleur={TEINTES.bleu.couleur} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>Relevé 31 — {r.annee}{plusieurs ? ` · ${r.bail.logement.immeuble.nom}, ${nomLogement(r.bail.logement)}` : ""}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>Logement occupé au 31 décembre {r.annee} · produit le {dateLisible(r.produitLe)}</span>
          </span>
          <Icone nom="chevron" taille={16} couleur="var(--text-muted)" />
        </a>
      ))}
    </Bloc>
  );
}

function Documents({ documents, jeton, aucunAutre }) {
  if (documents.length === 0 && aucunAutre) return null;
  if (documents.length === 0) return <Bloc icone="document" teinte={TEINTES.bleu} titre="Documents"><Vide>Aucun document pour le moment.</Vide></Bloc>;
  const categories = CATEGORIES_DOCUMENTS.map((c) => ({ ...c, docs: documents.filter((d) => d.categorie === c.code) })).filter((c) => c.docs.length > 0);
  return categories.map((c) => (
    <Bloc key={c.code} icone="document" teinte={TEINTES.bleu} titre={c.label} sousTitre={`${c.docs.length} document${c.docs.length > 1 ? "s" : ""}`}>
      {c.docs.map((d, i) => <LienDocument key={d.id} d={d} jeton={jeton} premiere={i === 0} />)}
    </Bloc>
  ));
}

function Reparations({ reparations, actifs, jeton, locataireId }) {
  const [formulaire, setFormulaire] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  return (
    <>
      {confirmation && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--success-fond)", border: "1px solid var(--success)", borderRadius: 12, padding: "10px 14px", fontSize: 13.5, fontWeight: 600, marginBottom: 12 }}>
          <Icone nom="crochet" taille={16} couleur="var(--success)" /> {confirmation}
        </div>
      )}
      {actifs.length > 0 && (formulaire ? (
        <NouvelleDemande actifs={actifs} jeton={jeton} onFini={(numero) => { setFormulaire(false); setConfirmation(`Demande ${numero} reçue. Vous serez avisé de sa progression.`); }} onAnnuler={() => setFormulaire(false)} />
      ) : (
        <button type="button" onClick={() => { setFormulaire(true); setConfirmation(""); }} className="bouton-3d" style={{ ...boutonPrincipal, marginBottom: 16 }}>+ Demander une réparation</button>
      ))}
      {reparations.length === 0 && <Bloc icone="outils" teinte={TEINTE_IMMO} titre="Réparations"><Vide>Aucune demande pour le moment.</Vide></Bloc>}
      {reparations.map((r) => (
        <Bloc
          key={r.id} icone="outils" teinte={TEINTE_IMMO} titre={r.titre}
          sousTitre={[r.numero, r.logement ? nomLogement(r.logement) : "parties communes", r.locataireId === locataireId ? `demandée le ${dateLisible(r.creeLe)}` : `inscrite le ${dateLisible(r.creeLe)}`].join(" · ")}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            <PastilleCode liste={STATUTS_REPARATION} code={r.statut} />
            {r.datePrevue && trouver(STATUTS_REPARATION, r.statut)?.ouverte && <Pastille couleur={TEINTES.bleu.couleur} fond={TEINTES.bleu.fond}>Travaux prévus le {dateLisible(r.datePrevue)}</Pastille>}
            {r.dateFin && r.statut === "TERMINEE" && <Pastille couleur="var(--success)" fond="var(--success-fond)">Terminée le {dateLisible(r.dateFin)}</Pastille>}
          </div>
          {r.description && <p style={{ fontSize: 13.5, whiteSpace: "pre-wrap", margin: 0, padding: "10px 12px", borderRadius: 12, background: "var(--bg)" }}>{r.description}</p>}
          {r.fichiers.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {r.fichiers.map((f) => (
                <a key={f.id} href={`/api/portail-locataire/${jeton}/fichiers/${f.id}`} target="_blank" rel="noreferrer">
                  {f.typeMime.startsWith("image/") && !/heic|heif/.test(f.typeMime)
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={`/api/portail-locataire/${jeton}/fichiers/${f.id}`} alt={f.nom} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12, border: "1px solid var(--border)" }} />
                    : <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)", padding: "6px 10px", borderRadius: 10, border: "1px solid var(--border)" }}><Icone nom="document" taille={14} couleur="var(--accent-ombre)" /> {f.nom}</span>}
                </a>
              ))}
            </div>
          )}
          {r.reponse && (
            <div style={{ background: "rgba(232,163,61,0.12)", borderRadius: 12, padding: "10px 12px", marginTop: 10, fontSize: 13.5, whiteSpace: "pre-wrap" }}>
              <strong style={{ color: "var(--accent-ombre)" }}>Réponse du propriétaire :</strong> {r.reponse}
            </div>
          )}
        </Bloc>
      ))}
    </>
  );
}

function NouvelleDemande({ actifs, jeton, onFini, onAnnuler }) {
  const router = useRouter();
  const [valeurs, setValeurs] = useState({ titre: "", description: "", categorie: "", logementId: actifs[0].logement.id, urgente: false });
  const [fichiers, setFichiers] = useState([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const maj = (nom, v) => setValeurs((x) => ({ ...x, [nom]: v }));
  const champs = [
    { nom: "logementId", label: "Où ?", type: "choix", vide: "Parties communes de l'immeuble", options: actifs.map((b) => ({ code: b.logement.id, label: `Mon logement — ${nomLogement(b.logement)}` })) },
    { nom: "categorie", label: "Catégorie", type: "choix", vide: "Je ne sais pas", options: CATEGORIES_REPARATION },
    { nom: "titre", label: "En quelques mots", placeholder: "Ex. : le robinet de la cuisine coule", pleineLargeur: true },
    { nom: "description", label: "Description (depuis quand, à quel endroit, disponibilités pour l'accès…)", type: "long", lignes: 4 },
    { nom: "urgente", label: "C'est urgent (dégât d'eau, pas de chauffage, danger…)", type: "case" },
  ];
  async function envoyer() {
    setErreur("");
    if (!valeurs.titre.trim()) return setErreur("Décrivez le problème en quelques mots.");
    setEnCours(true);
    const fd = new FormData();
    fd.append("titre", valeurs.titre);
    fd.append("description", valeurs.description);
    fd.append("categorie", valeurs.categorie);
    fd.append("logementId", valeurs.logementId || "");
    fd.append("urgente", valeurs.urgente ? "oui" : "");
    for (const f of fichiers) fd.append("fichier", f);
    const res = await fetch(`/api/portail-locataire/${jeton}/reparations`, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Envoi impossible. Réessayez.");
    router.refresh();
    onFini(data.numero);
  }
  return (
    <div style={{ ...stylePanneau, border: "1.5px solid var(--marque)" }}>
      <TitrePanneau icone="outils" teinte={TEINTE_IMMO} titre="Nouvelle demande de réparation" sousTitre="Décrivez le problème : le propriétaire vous répondra ici." />
      <ChampsFormulaire champs={champs} valeurs={valeurs} maj={maj} />
      <label style={labelStyle}>Photos (jusqu'à 6)</label>
      <input type="file" accept="image/*,.pdf" multiple onChange={(e) => setFichiers([...(e.target.files || [])].slice(0, 6))} style={{ fontSize: 13, marginBottom: 10 }} />
      {fichiers.length > 0 && <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>{fichiers.length} fichier{fichiers.length > 1 ? "s" : ""} choisi{fichiers.length > 1 ? "s" : ""}</div>}
      <Erreur texte={erreur} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button type="button" onClick={envoyer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto" }}>{enCours ? "Envoi…" : "Envoyer la demande"}</button>
        <BoutonAction icone="bloque" couleur="var(--text-muted)" onClick={onAnnuler}>Annuler</BoutonAction>
      </div>
    </div>
  );
}

function BandeauPaiement({ couleur, titre, children }) {
  return (
    <div role="status" style={{ border: `1px solid ${couleur}`, borderLeft: `5px solid ${couleur}`, borderRadius: 14, padding: "12px 14px", marginBottom: 16, background: "var(--surface)" }}>
      <div style={{ fontWeight: 800, fontSize: 15, color: couleur, marginBottom: 2 }}>{titre}</div>
      <div style={{ fontSize: 13.5 }}>{children}</div>
    </div>
  );
}

// « Payer en ligne » : le solde du bail par carte, sur la page de paiement de
// Stripe (aucune donnée de carte ne passe par l'appli)
function PayerEnLigne({ jeton, bail, solde, modeTest }) {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  async function payer() {
    setErreur("");
    setEnCours(true);
    const res = await fetch(`/api/portail-locataire/${jeton}/payer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bailId: bail.id }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok || !data?.url) {
      setEnCours(false);
      return setErreur(data?.erreur || "Le paiement n'a pas pu être ouvert. Vérifiez votre connexion et réessayez.");
    }
    window.location.href = data.url;
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", padding: "10px 12px", margin: "0 0 10px", borderRadius: 12, background: "var(--surface-alt)", border: "1px solid var(--border)" }}>
      <span style={{ flex: "1 1 200px", fontSize: 13.5 }}>
        Payez votre solde de <strong>{argent(solde)}</strong> par carte, en toute sécurité.
        {modeTest && <span style={{ display: "block", fontSize: 12, color: "var(--avertissement)" }}>Mode test : aucune carte réelle n'est débitée.</span>}
      </span>
      <button type="button" onClick={payer} disabled={enCours} className="bouton-3d" style={{ ...boutonPrincipal, width: "auto", padding: "9px 16px", fontSize: 14 }}>
        {enCours ? "Ouverture…" : `💳 Payer ${argent(solde)} en ligne`}
      </button>
      {erreur && <span role="alert" style={{ flexBasis: "100%", fontSize: 13, color: "var(--danger)" }}>{erreur}</span>}
    </div>
  );
}
