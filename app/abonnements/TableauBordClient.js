"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import BandeauSection from "../components/BandeauSection";
import DeclarationsInterac from "../components/DeclarationsInterac";
import { FREQUENCES, STATUTS_ABONNEMENT, trouver, argent, montantPeriode, soldeFacture, joursRetard, etatFacture, jourISO } from "@/lib/abonnementsCalculs";
import { NavAbo, Section, Statistique, CarteListe, Recherche, Vide, Erreur, Succes, PastilleStatut, PastilleEtat, dateCourte, lien, bouton, boutonContour, Link, couleurEtat, NoteFacturation } from "./ui";

const FILTRES = [{ code: "ACTIF", label: "Actifs" }, ...STATUTS_ABONNEMENT.filter((s) => s.code !== "ACTIF").map((s) => ({ code: s.code, label: `${s.label}s` })), { code: "TOUS", label: "Tous" }];

function etatEntente(a) {
  const e = a.ententes?.[0];
  if (!e) return { texte: "Entente à préparer", couleur: "var(--text-muted)" };
  if (e.statut === "SIGNEE") return { texte: "✅ Entente signée", couleur: "var(--success)" };
  if (e.statut === "ENVOYEE") return { texte: "✍️ Entente envoyée", couleur: "#2b6cb0" };
  if (e.statut === "REFUSEE") return { texte: "Entente refusée", couleur: "var(--danger)" };
  return { texte: "Entente en préparation", couleur: "var(--text-muted)" };
}

export default function TableauBordClient({ abonnements, factures, chiffres, dus, pasEnvoyees, auto, dernierAuto, aujourdhui, taxes, modalites, interac, alertesParc = [] }) {
  const router = useRouter();
  const [filtre, setFiltre] = useState("ACTIF");
  const [recherche, setRecherche] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const enRetard = factures.filter((f) => etatFacture(f, aujourdhui) === "EN_RETARD");
  const sansEntente = abonnements.filter((a) => a.statut === "ACTIF" && a.ententes?.[0]?.statut !== "SIGNEE");

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return abonnements
      .filter((a) => filtre === "TOUS" || a.statut === filtre)
      .filter((a) => !q || `${a.client.nom} ${a.titre} ${a.contactNom || ""}`.toLowerCase().includes(q));
  }, [abonnements, filtre, recherche]);

  async function facturerDus() {
    setErreur("");
    setMessage("");
    setEnCours(true);
    const res = await fetch("/api/abonnements/facturer", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setEnCours(false);
    if (!res.ok) return setErreur(data.erreur || "Erreur.");
    setMessage(`${data.nombre} facture${data.nombre > 1 ? "s" : ""} émise${data.nombre > 1 ? "s" : ""}.`);
    if (data.avertissement) setErreur(data.avertissement);
    router.refresh();
  }

  const aFaire = [
    alertesParc.length > 0 && { cle: "parc", icone: "🛰️", texte: alertesParc.length === 1 ? alertesParc[0] : `${alertesParc.length} alertes dans le parc des installations : ${alertesParc.slice(0, 2).join(" · ")}${alertesParc.length > 2 ? "…" : ""}`, action: <Link href="/abonnements/parc" style={lien}>Voir</Link> },
    dus.length > 0 && { cle: "dus", icone: "🧾", texte: `${dus.length} période${dus.length > 1 ? "s" : ""} à facturer`, action: <button type="button" onClick={facturerDus} disabled={enCours} className="bouton-3d" style={bouton}>{enCours ? "…" : "Facturer maintenant"}</button> },
    enRetard.length > 0 && { cle: "retard", icone: "⏰", texte: `${enRetard.length} facture${enRetard.length > 1 ? "s" : ""} en retard — ${argent(chiffres.enRetard)}`, action: <Link href="/abonnements/factures?vue=retard" style={lien}>Voir</Link> },
    pasEnvoyees > 0 && { cle: "envoi", icone: "📧", texte: `${pasEnvoyees} facture${pasEnvoyees > 1 ? "s" : ""} à recevoir jamais envoyée${pasEnvoyees > 1 ? "s" : ""} au client`, action: <Link href="/abonnements/factures?vue=pasEnvoyees" style={lien}>Voir</Link> },
    sansEntente.length > 0 && { cle: "entente", icone: "✍️", texte: `${sansEntente.length} abonnement${sansEntente.length > 1 ? "s" : ""} actif${sansEntente.length > 1 ? "s" : ""} sans entente signée`, action: null },
    !modalites && { cle: "modalites", icone: "💳", texte: "Indiquez comment vous payer (virement Interac, comptant…) : imprimé sur chaque facture", action: <Link href="/abonnements/reglages" style={lien}>Réglages</Link> },
    !auto.factureAuto && { cle: "auto", icone: "🤖", texte: "La facturation automatique est arrêtée", action: <Link href="/abonnements/reglages#automatisations" style={lien}>Activer</Link> },
  ].filter(Boolean);

  return (
    <div className="conteneur-page">
      <BandeauSection icone="🔁" titre="Abonnements" sousTitre="Forfaits des clients, factures de chaque période, paiements et lettres d'entente." />
      <NavAbo actif="/abonnements" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Statistique valeur={argent(chiffres.revenuMensuel)} label="Revenu mensuel récurrent" note={`${chiffres.actifs} abonnement${chiffres.actifs > 1 ? "s" : ""} actif${chiffres.actifs > 1 ? "s" : ""}${taxes ? ", avant taxes" : ""}`} teinte="var(--success)" />
        <Statistique valeur={argent(chiffres.aRecevoir)} label="À recevoir" note={`${chiffres.nbOuvertes} facture${chiffres.nbOuvertes > 1 ? "s" : ""} ouverte${chiffres.nbOuvertes > 1 ? "s" : ""}`} teinte="#b7791f" />
        <Statistique valeur={argent(chiffres.enRetard)} label="En retard" note={chiffres.nbEnRetard ? `${chiffres.nbEnRetard} facture${chiffres.nbEnRetard > 1 ? "s" : ""}` : "Aucune"} teinte="#b42318" couleur={chiffres.enRetard > 0 ? "var(--danger)" : undefined} />
        <Statistique valeur={argent(chiffres.encaisseMois)} label="Encaissé ce mois-ci" note={`Facturé : ${argent(chiffres.factureMois)}`} teinte="#2b6cb0" />
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <Link href="/abonnements/nouveau" className="bouton-3d" style={{ ...bouton, textDecoration: "none" }}>+ Nouvel abonnement</Link>
        <Link href="/abonnements/factures/nouvelle" style={boutonContour}>+ Facture ponctuelle</Link>
        <Link href="/abonnements/clients" style={boutonContour}>👥 Clients</Link>
      </div>

      <Erreur texte={erreur} />
      <Succes texte={message} />

      {interac?.donnees?.attente?.length > 0 && <DeclarationsInterac donnees={interac.donnees} actif={interac.actif} lienReglages="/abonnements/reglages#interac" />}

      {aFaire.length > 0 && (
        <Section titre="À faire">
          {aFaire.map((x) => (
            <div key={x.cle} className="ligne-info" style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", fontSize: 13.5, padding: "6px 0" }}>
              <span style={{ color: "var(--text)" }}>{x.icone} {x.texte}</span>
              {x.action}
            </div>
          ))}
        </Section>
      )}

      {enRetard.length > 0 && (
        <Section titre="Factures en retard">
          <div style={{ display: "grid", gap: 8 }}>
            {enRetard.slice(0, 6).map((f) => (
              <CarteListe
                key={f.id} href={`/abonnements/factures/${f.id}`} couleur={couleurEtat(f)}
                titre={`${f.numero} — ${f.client.nom}`}
                sousTitre={`Échue le ${dateCourte(jourISO(f.dateEcheance))} · ${joursRetard(f, aujourdhui)} jours de retard${f.rappelEnvoyeLe ? " · rappel envoyé" : ""}`}
                droite={<><div style={{ fontWeight: 800, fontSize: 15 }}>{argent(soldeFacture(f))}</div><PastilleEtat facture={f} /></>}
              />
            ))}
          </div>
        </Section>
      )}

      <Section titre="Abonnements" sousTitre={`${liste.length} sur ${abonnements.length}`}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {FILTRES.map((f) => (
            <button key={f.code} type="button" onClick={() => setFiltre(f.code)} className="onglet" aria-pressed={filtre === f.code}
              style={{ ...bouton, padding: "6px 12px", fontSize: 12.5, border: "1px solid var(--border)", background: filtre === f.code ? "var(--fond-marque)" : "var(--surface)", color: filtre === f.code ? "#fff" : "var(--text-muted)" }}>
              {f.label} ({f.code === "TOUS" ? abonnements.length : abonnements.filter((a) => a.statut === f.code).length})
            </button>
          ))}
        </div>
        {abonnements.length > 4 && <Recherche valeur={recherche} onChange={setRecherche} placeholder="Chercher un client ou un forfait…" />}
        {abonnements.length === 0 ? (
          <Vide>Aucun abonnement pour l&apos;instant. Commencez par « + Nouvel abonnement » : le client, son forfait ligne par ligne et le jour de facturation.</Vide>
        ) : liste.length === 0 ? (
          <Vide>Aucun abonnement dans cette vue.</Vide>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {liste.map((a) => {
              const e = etatEntente(a);
              const statut = trouver(STATUTS_ABONNEMENT, a.statut);
              return (
                <CarteListe
                  key={a.id} href={`/abonnements/${a.id}`} couleur={statut?.couleur}
                  titre={a.client.nom}
                  sousTitre={a.titre}
                  bas={<><PastilleStatut statut={a.statut} /><span style={{ fontSize: 12, fontWeight: 700, color: e.couleur }}>{e.texte}</span><NoteFacturation abonnement={a} auto={auto} aujourdhui={aujourdhui} /></>}
                  droite={<><div style={{ fontWeight: 800, fontSize: 15 }}>{argent(montantPeriode(a.lignes))}</div><div style={{ color: "var(--text-muted)" }}>par {trouver(FREQUENCES, a.frequence)?.court}</div></>}
                />
              );
            })}
          </div>
        )}
      </Section>

      <Section titre="Automatisations" droite={<Link href="/abonnements/reglages#automatisations" style={lien}>Régler</Link>}>
        <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>
          <div>{auto.factureAuto ? "✅" : "⏸️"} Facture de chaque période émise toute seule</div>
          <div>{auto.envoiAuto ? "✅" : "⏸️"} Facture envoyée par courriel au client</div>
          {(auto.texteFacture || auto.texteRappel) && <div>{auto.texteFacture ? "✅" : "⏸️"} Facture envoyée par texto</div>}
          <div>{auto.rappelRetard ? "✅" : "⏸️"} Rappel {auto.joursRappel} jours après l&apos;échéance</div>
          {(auto.texteFacture || auto.texteRappel) && <div>{auto.texteRappel ? "✅" : "⏸️"} Rappel par texto {auto.joursRappel} jours après l&apos;échéance</div>}
          <div>{auto.aviser ? "✅" : "⏸️"} Avis dans la cloche</div>
        </div>
        {dernierAuto && (
          <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>
            Dernière vérification le {new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeStyle: "short", timeZone: "America/Toronto" }).format(new Date(dernierAuto.le))} : {dernierAuto.lignes.join(" · ")}
          </div>
        )}
      </Section>
    </div>
  );
}
