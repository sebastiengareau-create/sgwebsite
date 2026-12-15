"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../../../components/BandeauSection";
import DeclarationsInterac from "../../../components/DeclarationsInterac";
import ChampArgent from "../../../components/ChampArgent";
import { MODES_PAIEMENT, trouver, argent, soldeFacture, joursRetard, jourISO, libellePeriode, libellePaiementEnLigne } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Champ, champStyle, Erreur, Succes, Details, PastilleEtat, BoutonTexte, dateCourte, bouton, boutonContour, lien, Link } from "../../ui";

const quand = (d) => new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(d));

export default function FactureClient({ facture: f, comptes, derniere, a, aujourdhui, courriel, lienCarte, modes = {}, interac, prelevement, texto }) {
  const enLigne = libellePaiementEnLigne(modes);
  const router = useRouter();
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState("");
  const solde = soldeFacture(f);
  const retard = joursRetard(f, aujourdhui);
  const ouverte = f.statut === "IMPAYEE";

  const [p, setP] = useState({ date: aujourdhui, montant: "", mode: "VIREMENT", reference: "", note: "", compteTresorerieId: "" });
  const [annuler, setAnnuler] = useState(null); // { motif, reculer }

  async function appeler(cle, url, options, succes) {
    setErreur("");
    setMessage("");
    setEnCours(cle);
    const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
    const data = await res.json().catch(() => ({}));
    setEnCours("");
    if (!res.ok) { setErreur(data.erreur || "Erreur."); return null; }
    setMessage(typeof succes === "function" ? succes(data) : succes);
    if (data.avertissement) setErreur(data.avertissement);
    router.refresh();
    return data;
  }

  const texter = (rappel) => appeler(rappel ? "texto-rappel" : "texto", `/api/abonnements/factures/${f.id}/texto`, { method: "POST", body: JSON.stringify({ rappel }) }, (d) => `${rappel ? "Rappel texté" : "Facture textée"} au ${d.a}.`);
  const envoyer = (rappel) => appeler(rappel ? "rappel" : "envoi", `/api/abonnements/factures/${f.id}/envoyer`, { method: "POST", body: JSON.stringify({ rappel }) }, (d) => `${rappel ? "Rappel envoyé" : "Facture envoyée"} à ${d.a}.`);

  async function ajouterPaiement() {
    const d = await appeler("paiement", `/api/abonnements/factures/${f.id}/paiements`, { method: "POST", body: JSON.stringify(p) }, "Paiement inscrit.");
    if (d) setP({ ...p, montant: "", reference: "", note: "" });
  }

  function retirerPaiement(id) {
    if (!window.confirm("Retirer ce paiement ? La facture redeviendra à recevoir.")) return;
    appeler(`suppr-${id}`, `/api/abonnements/paiements/${id}`, { method: "DELETE" }, "Paiement retiré.");
  }

  function prelever() {
    if (!window.confirm(`Prélever ${argent(solde)} maintenant dans le compte de banque de ${f.client.nom} (prélèvement automatique de l'abonnement) ?`)) return;
    appeler("prelever", `/api/abonnements/factures/${f.id}/prelever`, { method: "POST" }, (d) => `Prélèvement de ${argent(d.montant)} lancé : la banque le confirme dans quelques jours ouvrables, puis le paiement s'inscrit tout seul.`);
  }

  async function confirmerAnnulation() {
    const d = await appeler("annuler", `/api/abonnements/factures/${f.id}`, { method: "PATCH", body: JSON.stringify({ action: "annuler", ...annuler }) }, "Facture annulée.");
    if (d) setAnnuler(null);
  }

  const sousTitre = [
    f.periodeDebut ? `Période : ${libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin))}` : "Facture ponctuelle",
    f.abonnement && f.abonnement.titre,
  ].filter(Boolean).join(" · ");

  return (
    <div className="conteneur-page">
      <BandeauSection icone="🧾" titre={`Facture ${f.numero}`} sousTitre={`${f.client.nom} — ${sousTitre}`} />
      <NavAbo actif="/abonnements/factures" />
      <Erreur texte={erreur} />
      <Succes texte={message} />

      {(interac?.attente?.length > 0 || interac?.traitees?.length > 0) && <DeclarationsInterac donnees={interac} actif lienReglages="/abonnements/reglages#interac" />}

      <Section titre="Résumé" droite={<PastilleEtat facture={f} />}>
        <div style={{ fontSize: 26, fontWeight: 800, fontVariantNumeric: "tabular-nums", marginBottom: 6, color: retard ? "var(--danger)" : undefined }}>
          {f.statut === "ANNULEE" ? <s>{argent(f.total)}</s> : ouverte ? argent(solde) : argent(f.total)}
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)", marginLeft: 8 }}>
            {f.statut === "ANNULEE" ? "annulée" : ouverte ? (solde < f.total - 0.005 ? `à recevoir sur ${argent(f.total)}` : "à recevoir") : "payée"}
          </span>
        </div>
        <Details paires={[
          ["Client", <Link key="c" href={`/abonnements/clients/${f.client.id}`} style={lien}>{f.client.nom}</Link>],
          ["Abonnement", f.abonnement && <Link key="a" href={`/abonnements/${f.abonnement.id}`} style={lien}>{f.abonnement.titre}</Link>],
          ["Date de la facture", dateCourte(jourISO(f.dateEmission))],
          ["Échéance", `${dateCourte(jourISO(f.dateEcheance))}${ouverte && retard ? ` — ${retard} jour${retard > 1 ? "s" : ""} de retard` : ""}`],
          ["Envoyée", f.envoyeeLe ? `${quand(f.envoyeeLe)} à ${f.envoyeeA}` : "Pas encore"],
          ["Rappel de retard", f.rappelEnvoyeLe && quand(f.rappelEnvoyeLe)],
          ["Textos", texto?.envoyes?.length > 0 && texto.envoyes.map((t) => `${t.type === "RAPPEL_ABO" ? "rappel" : "facture"} le ${quand(t.creeLe)}${t.statut === "ECHEC" ? ` — échec${t.erreur ? ` : ${t.erreur}` : ""}` : t.statut === "LIVRE" ? " — livré" : ""}`).join(" · ")],
          ["Annulée", f.annuleeLe && `${quand(f.annuleeLe)}${f.motifAnnulation ? ` — ${f.motifAnnulation}` : ""}`],
          ["Créée par", f.creePar],
        ]} />
        {prelevement && <EtatPrelevement etat={prelevement} ouverte={ouverte} onPrelever={prelever} enCours={enCours === "prelever"} />}
        {lienCarte && (
          <p style={{ fontSize: 12.5, color: "var(--text-muted)", margin: "8px 0 0" }}>
            💳 Payable en ligne {enLigne} : le lien est dans le courriel et le PDF de la facture.
            {modes.carte && " Un paiement par carte s'inscrit tout seul, avec son reçu."}
            {modes.interac && " Un virement Interac déclaré par le client se confirme ici quand l'argent est déposé."}
          </p>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <a href={`/api/abonnements/factures/${f.id}/pdf`} target="_blank" rel="noreferrer" style={boutonContour}>📄 PDF</a>
          {courriel && f.statut !== "ANNULEE" && (
            a ? (
              <>
                <button type="button" onClick={() => envoyer(false)} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>
                  {enCours === "envoi" ? "…" : f.envoyeeLe ? "📧 Renvoyer" : "📧 Envoyer"} à {a}
                </button>
                {ouverte && retard > 0 && (
                  <button type="button" onClick={() => envoyer(true)} disabled={Boolean(enCours)} style={boutonContour}>{enCours === "rappel" ? "…" : "⏰ Envoyer un rappel"}</button>
                )}
              </>
            ) : (
              <span style={{ fontSize: 12.5, color: "var(--text-muted)", alignSelf: "center" }}>Ajoutez un courriel au client pour lui envoyer la facture.</span>
            )
          )}
          {texto && ouverte && (
            texto.telephone ? (
              <>
                <button type="button" onClick={() => texter(false)} disabled={Boolean(enCours)} style={boutonContour}>
                  {enCours === "texto" ? "…" : "💬 Texter"} au {texto.telephone}
                </button>
                {retard > 0 && (
                  <button type="button" onClick={() => texter(true)} disabled={Boolean(enCours)} style={boutonContour}>{enCours === "texto-rappel" ? "…" : "💬 Texter un rappel"}</button>
                )}
              </>
            ) : (
              <span style={{ fontSize: 12.5, color: "var(--text-muted)", alignSelf: "center" }}>Ajoutez un cellulaire à l&apos;abonnement ou au client pour lui texter la facture.</span>
            )
          )}
          {lienCarte && (
            <button type="button" onClick={async () => { await navigator.clipboard?.writeText(lienCarte).catch(() => null); setErreur(""); setMessage(`Lien de paiement ${enLigne} copié : collez-le dans un courriel ou un texto au client.`); }} style={boutonContour}>
              💳 Copier le lien de paiement {modes.carte && !modes.interac ? "par carte" : "en ligne"}
            </button>
          )}
          {!courriel && <span style={{ fontSize: 12.5, color: "var(--text-muted)", alignSelf: "center" }}>L&apos;envoi de courriel n&apos;est pas configuré : téléchargez le PDF pour l&apos;envoyer vous-même.</span>}
        </div>
      </Section>

      <Section titre="Lignes">
        <div style={{ display: "grid", gap: 6 }}>
          {f.lignes.map((l) => (
            <div key={l.id} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}>
              <span>{l.description}{l.quantite !== 1 && <span style={{ color: "var(--text-muted)" }}> — {String(l.quantite).replace(".", ",")} × {argent(l.prixUnitaire)}</span>}</span>
              <strong style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{argent(l.montant)}</strong>
            </div>
          ))}
        </div>
        <div style={{ borderTop: "1px solid var(--border)", marginTop: 10, paddingTop: 8 }}>
          <Details paires={[
            ...(f.tpsMontant || f.tvqMontant ? [["Sous-total", argent(f.sousTotal)], [`TPS (${String(f.tpsTaux).replace(".", ",")} %)`, argent(f.tpsMontant)], [`TVQ (${String(f.tvqTaux).replace(".", ",")} %)`, argent(f.tvqMontant)]] : []),
            ["Total", argent(f.total)],
            ...(f.montantPaye > 0 ? [["Payé", argent(f.montantPaye)], ["Solde", argent(solde)]] : []),
          ]} />
          {!f.tpsMontant && !f.tvqMontant && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "6px 0 0" }}>Aucune taxe facturée (petit fournisseur).</p>}
        </div>
        {f.note && <p style={{ fontSize: 13, margin: "10px 0 0" }}>📝 {f.note}</p>}
      </Section>

      <Section titre="Paiements reçus" sousTitre={f.paiements.length ? `${argent(f.montantPaye)} reçus` : "Aucun paiement encore."}>
        {f.paiements.length > 0 && (
          <div style={{ display: "grid", gap: 8, marginBottom: ouverte ? 14 : 0 }}>
            {f.paiements.map((x) => (
              <div key={x.id} className="ligne-info" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 13.5, flexWrap: "wrap" }}>
                <span>
                  <strong>{argent(x.montant)}</strong> — {trouver(MODES_PAIEMENT, x.mode)?.label || x.mode}, le {dateCourte(jourISO(x.date))}
                  {x.reference && <span style={{ color: "var(--text-muted)" }}> · réf. {x.reference}</span>}
                  {x.note && <span style={{ color: "var(--text-muted)" }}> · {x.note}</span>}
                </span>
                <span style={{ display: "flex", gap: 12 }}>
                  <a href={`/api/abonnements/paiements/${x.id}/recu`} target="_blank" rel="noreferrer" style={lien}>Reçu</a>
                  <BoutonTexte onClick={() => retirerPaiement(x.id)} couleur="var(--danger)">{enCours === `suppr-${x.id}` ? "…" : "Retirer"}</BoutonTexte>
                </span>
              </div>
            ))}
          </div>
        )}
        {ouverte && (
          <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Inscrire un paiement</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
              <Champ label="Mode">
                <select value={p.mode} onChange={(e) => setP({ ...p, mode: e.target.value })} style={champStyle}>
                  {MODES_PAIEMENT.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}
                </select>
              </Champ>
              <Champ label="Date"><input type="date" value={p.date} max={aujourdhui} onChange={(e) => setP({ ...p, date: e.target.value })} style={champStyle} /></Champ>
              <Champ label={`Montant (vide : ${argent(solde)})`}><ChampArgent value={p.montant} onChange={(e) => setP({ ...p, montant: e.target.value })} placeholder={argent(solde)} style={champStyle} /></Champ>
              <Champ label="Référence (no de virement…)"><input value={p.reference} onChange={(e) => setP({ ...p, reference: e.target.value })} style={champStyle} /></Champ>
              {comptes.length > 0 && (
                <Champ label="Déposé dans">
                  <select value={p.compteTresorerieId} onChange={(e) => setP({ ...p, compteTresorerieId: e.target.value })} style={champStyle}>
                    <option value="">Compte de la comptabilité par défaut</option>
                    {comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                  </select>
                </Champ>
              )}
            </div>
            <Champ label="Note (facultatif)"><input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} style={champStyle} /></Champ>
            <button type="button" onClick={ajouterPaiement} disabled={Boolean(enCours)} className="bouton-3d" style={bouton}>{enCours === "paiement" ? "…" : "💵 Inscrire le paiement"}</button>
          </div>
        )}
      </Section>

      {f.statut !== "ANNULEE" && f.paiements.length === 0 && (
        <Section titre="Annuler la facture">
          {!annuler ? (
            <>
              <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 8px" }}>La facture garde son numéro et reste dans la liste, marquée annulée ; elle sort des comptes à recevoir et de la comptabilité.</p>
              <BoutonTexte onClick={() => setAnnuler({ motif: "", reculer: derniere })} couleur="var(--danger)">Annuler cette facture…</BoutonTexte>
            </>
          ) : (
            <>
              <Champ label="Motif (facultatif)"><input value={annuler.motif} onChange={(e) => setAnnuler({ ...annuler, motif: e.target.value })} placeholder="Erreur de montant, entente modifiée…" style={champStyle} /></Champ>
              {derniere && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, marginBottom: 10, cursor: "pointer" }}>
                  <input type="checkbox" checked={annuler.reculer} onChange={(e) => setAnnuler({ ...annuler, reculer: e.target.checked })} />
                  Refacturer cette période (la prochaine facture de l&apos;abonnement repartira du {dateCourte(jourISO(f.periodeDebut))})
                </label>
              )}
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <button type="button" onClick={confirmerAnnulation} disabled={Boolean(enCours)} className="bouton-3d" style={{ ...bouton, background: "var(--danger)", color: "#fff", border: "none" }}>{enCours === "annuler" ? "…" : "Confirmer l'annulation"}</button>
                <BoutonTexte onClick={() => setAnnuler(null)} couleur="var(--text-muted)">Garder la facture</BoutonTexte>
              </div>
            </>
          )}
        </Section>
      )}

      <p style={{ fontSize: 12.5 }}><Link href="/abonnements/factures" style={lien}>← Toutes les factures</Link></p>
    </div>
  );
}

// Prélèvement automatique de la facture (lib/prelevements.js,
// etatPrelevementFacture) : prévu à l'échéance, en cours, reçu, refusé ou
// échue avant l'adhésion — « Prélever maintenant » pour les deux derniers
function EtatPrelevement({ etat, ouverte, onPrelever, enCours }) {
  const compte = etat.banque ? ` (${etat.banque})` : "";
  const textes = {
    PREVU: ["#2F6FB0", `🏦 Sera prélevée automatiquement le ${dateCourte(etat.date)}${compte}.`],
    EN_COURS: ["#2F6FB0", `🏦 Prélèvement de ${argent(etat.debit?.montant || 0)} en cours depuis le ${dateCourte(etat.date)}${compte} : le paiement s'inscrira tout seul quand la banque l'aura confirmé (quelques jours ouvrables).`],
    REUSSI: ["var(--success)", `🏦 Prélevée le ${dateCourte(etat.date)}${compte} : ${argent(etat.debit?.montant || 0)} reçus.`],
    ECHOUE: ["var(--danger)", `🏦 Prélèvement du ${dateCourte(etat.date)} refusé par la banque${etat.debit?.erreur ? ` : ${etat.debit.erreur}` : ""}.`],
    HORS: ["var(--text-muted)", `🏦 Échue avant l'adhésion au prélèvement automatique : pas prélevée toute seule.`],
  };
  const [couleur, texte] = textes[etat.code] || [];
  if (!texte) return null;
  const reprendre = ouverte && (etat.code === "ECHOUE" || etat.code === "HORS");
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "10px 0 0", padding: "8px 10px", borderRadius: 10, border: `1px solid color-mix(in srgb, ${couleur} 40%, var(--border))`, borderLeft: `4px solid ${couleur}`, fontSize: 13 }}>
      <span style={{ flex: "1 1 260px" }}>{texte}</span>
      {reprendre && <button type="button" onClick={onPrelever} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : "Prélever maintenant"}</button>}
    </div>
  );
}
