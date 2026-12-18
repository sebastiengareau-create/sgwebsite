"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import { argent } from "@/lib/format";
import BandeauSection from "../../components/BandeauSection";
import { TEINTES, TitrePanneau, stylePanneau, Pastille, CarteLien } from "../../components/StyleSection";

const JOURS = [
  { cle: "lun", label: "Lundi" },
  { cle: "mar", label: "Mardi" },
  { cle: "mer", label: "Mercredi" },
  { cle: "jeu", label: "Jeudi" },
  { cle: "ven", label: "Vendredi" },
  { cle: "sam", label: "Samedi" },
  { cle: "dim", label: "Dimanche" },
];

// sections : ce que l'installation offre (page.js) — { atelier, calendrier,
// horodateur } ; seuls les réglages qui s'y rapportent sont montrés
export default function ParametresClient({
  sections = { atelier: true, calendrier: true, horodateur: true },
  tauxHoraireInit, coutHoraireInit, horaireInit,
  employesFacturablesInit, depensesMoisPrecedent, joursMoisPrecedent, libelleMoisPrecedent,
  heuresOuvertureInit, intervalleReservationInit, capaciteReservationInit, dinerInit = null,
  tpsNumeroInit, tpsTauxInit, tvqNumeroInit, tvqTauxInit,
  personneResponsableInit = "", numeroEmployeurArcInit = "", numeroEmployeurRqInit = "",
  quickbooksConnecte, urlFluxCalendrier, rolesAcces = false,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qbErreur = searchParams.get("qb_erreur");
  const qbConnecte = searchParams.get("qb_connecte");
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [urlFlux, setUrlFlux] = useState(urlFluxCalendrier);
  const [copie, setCopie] = useState(false);
  const [regenerationEnCours, setRegenerationEnCours] = useState(false);

  async function deconnecterQuickbooks() {
    if (!window.confirm("Déconnecter QuickBooks ? Il faudra refaire l'autorisation pour reconnecter.")) return;
    setDeconnexionEnCours(true);
    await fetch("/api/quickbooks/deconnecter", { method: "POST" });
    setDeconnexionEnCours(false);
    router.refresh();
  }

  function copierUrlFlux() {
    navigator.clipboard.writeText(urlFlux);
    setCopie(true);
    setTimeout(() => setCopie(false), 2000);
  }

  async function regenererFlux() {
    if (!window.confirm("Régénérer le lien ? L'ancien lien cessera de fonctionner — il faudra le remettre à jour dans Outlook.")) return;
    setRegenerationEnCours(true);
    const res = await fetch("/api/calendrier/flux/regenerer", { method: "POST" });
    const { cle } = await res.json();
    const base = urlFlux.split("?")[0];
    setUrlFlux(`${base}?cle=${cle}`);
    setRegenerationEnCours(false);
  }


  const [tauxHoraire, setTauxHoraire] = useState(tauxHoraireInit);
  const [coutHoraire, setCoutHoraire] = useState(coutHoraireInit);
  const [employesFacturables, setEmployesFacturables] = useState(employesFacturablesInit);
  const [horaire, setHoraire] = useState(horaireInit);
  // Heures d'ouverture (calendrier et réservation en ligne) — distinctes des
  // heures de paie ci-dessus, qui peuvent exclure le dîner.
  const [ouverture, setOuverture] = useState(() => Object.fromEntries(JOURS.map((j) => [j.cle, {
    ouvert: !!heuresOuvertureInit[j.cle],
    ouverture: heuresOuvertureInit[j.cle]?.ouverture || "08:00",
    fermeture: heuresOuvertureInit[j.cle]?.fermeture || "17:00",
  }])));
  // Dîner : bande « Dîner » du calendrier, jamais offert en rendez-vous
  const [diner, setDiner] = useState({ actif: !!dinerInit, debut: dinerInit?.debut || "12:00", fin: dinerInit?.fin || "13:00" });
  const [intervalleReservation, setIntervalleReservation] = useState(intervalleReservationInit);
  const [capaciteReservation, setCapaciteReservation] = useState(capaciteReservationInit);
  const [tpsNumero, setTpsNumero] = useState(tpsNumeroInit);
  const [tpsTaux, setTpsTaux] = useState(tpsTauxInit);
  const [tvqNumero, setTvqNumero] = useState(tvqNumeroInit);
  const [tvqTaux, setTvqTaux] = useState(tvqTauxInit);
  // Signature et numéros d'employeur (clés entreprise_… de lib/config.js)
  const [personneResponsable, setPersonneResponsable] = useState(personneResponsableInit);
  const [numeroEmployeurArc, setNumeroEmployeurArc] = useState(numeroEmployeurArcInit);
  const [numeroEmployeurRq, setNumeroEmployeurRq] = useState(numeroEmployeurRqInit);
  const [enCours, setEnCours] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [erreur, setErreur] = useState("");

  const marge = (Number(tauxHoraire) || 0) - (Number(coutHoraire) || 0);
  const totalHeuresSemaine = Object.values(horaire).reduce((s, h) => s + (Number(h) || 0), 0);
  // Taux réel = dépenses du mois précédent ÷ heures disponibles ce mois-là
  // (selon l'horaire de travail ci-dessous) ÷ employés facturables.
  const heuresDisponiblesMois = JOURS.reduce((s, j) => s + (joursMoisPrecedent[j.cle] || 0) * (Number(horaire[j.cle]) || 0), 0);
  const nbFacturables = Number(employesFacturables) || 0;
  const tauxReel = heuresDisponiblesMois > 0 && nbFacturables > 0 ? depensesMoisPrecedent / heuresDisponiblesMois / nbFacturables : null;

  function changerOuverture(cle, champ, valeur) {
    setOuverture((prev) => ({ ...prev, [cle]: { ...prev[cle], [champ]: valeur } }));
  }

  function changerJour(cle, valeur) {
    setHoraire((prev) => ({ ...prev, [cle]: valeur }));
  }

  async function sauvegarder(e) {
    e.preventDefault();
    setErreur("");
    setConfirmation("");
    const jourInvalide = JOURS.find((j) => ouverture[j.cle].ouvert && !(ouverture[j.cle].ouverture < ouverture[j.cle].fermeture));
    if (jourInvalide) {
      setErreur(`${jourInvalide.label} : l'heure de fermeture doit être après l'ouverture.`);
      return;
    }
    if (diner.actif && !(diner.debut < diner.fin)) {
      setErreur("Dîner : la fin doit être après le début.");
      return;
    }
    const cap = Number(capaciteReservation);
    if (!Number.isInteger(cap) || cap < 1 || cap > 9) {
      setErreur("Le nombre de rendez-vous simultanés doit être entre 1 et 9.");
      return;
    }
    setEnCours(true);
    let res;
    try {
      res = await fetch("/api/parametres", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taux_horaire_client: tauxHoraire,
          cout_horaire_mecanicien: coutHoraire,
          employes_facturables: employesFacturables,
          heures_lun: horaire.lun,
          heures_mar: horaire.mar,
          heures_mer: horaire.mer,
          heures_jeu: horaire.jeu,
          heures_ven: horaire.ven,
          heures_sam: horaire.sam,
          heures_dim: horaire.dim,
          ...Object.fromEntries(JOURS.flatMap((j) => [
            [`ouverture_${j.cle}`, ouverture[j.cle].ouvert ? ouverture[j.cle].ouverture : ""],
            [`fermeture_${j.cle}`, ouverture[j.cle].ouvert ? ouverture[j.cle].fermeture : ""],
          ])),
          ...(sections.calendrier ? { diner_debut: diner.actif ? diner.debut : "", diner_fin: diner.actif ? diner.fin : "" } : {}),
          reservation_intervalle_minutes: intervalleReservation,
          reservation_capacite: capaciteReservation,
          tps_numero: tpsNumero,
          tps_taux: tpsTaux,
          tvq_numero: tvqNumero,
          tvq_taux: tvqTaux,
          entreprise_personne_responsable: personneResponsable.trim(),
          entreprise_numero_arc: numeroEmployeurArc.replace(/\s+/g, "").toUpperCase(),
          entreprise_numero_rq: numeroEmployeurRq.replace(/\s+/g, "").toUpperCase(),
        }),
      });
    } catch {
      setEnCours(false);
      setErreur("Erreur lors de la sauvegarde : pas de réponse du serveur (connexion internet ?).");
      return;
    }
    setEnCours(false);
    if (!res.ok) {
      // La raison exacte, pour savoir quoi corriger
      const data = await res.json().catch(() => ({}));
      setErreur(`Erreur lors de la sauvegarde : ${data.erreur || `le serveur a répondu ${res.status}`}`);
      return;
    }
    setConfirmation("Sauvegardé ✓");
    router.refresh();
    setTimeout(() => setConfirmation(""), 2500);
  }

  return (
    <div className="conteneur-page conteneur-formulaire">
      <BandeauSection icone="🛠️" titre="Paramètres" sousTitre="Valeurs clés utilisées dans tout le logiciel." />

      <form onSubmit={sauvegarder}>
        {!sections.atelier && (
          <div style={stylePanneau}>
            <TitrePanneau icone="calculatrice" teinte={TEINTES.ambre} titre="Coût horaire des employés" sousTitre="Taux de paie par défaut" />
            <p style={sousTexte}>Payé aux employés à l&apos;heure qui n&apos;ont pas de taux sur leur fiche{sections.horodateur ? ", et coût des heures pointées (tâches internes)" : ""}.</p>
            <ChampMontant valeur={coutHoraire} onChange={setCoutHoraire} />
          </div>
        )}
        {sections.atelier && (
        <div style={stylePanneau}>
        <TitrePanneau icone="calculatrice" teinte={TEINTES.ambre} titre="Taux horaires" sousTitre="Ce qui est facturé au client et ce que ça coûte au garage" />
        <label style={labelStyle}>Taux horaire facturé au client ($/h)</label>
        <p style={sousTexte}>Utilisé pour calculer le revenu de main-d'œuvre sur les bons de travail.</p>
        <ChampMontant valeur={tauxHoraire} onChange={setTauxHoraire} />

        <label style={{ ...labelStyle, marginTop: 18 }}>Coûtant horaire des mécaniciens ($/h)</label>
        <p style={sousTexte}>Ce que ça coûte réellement au garage — avantages inclus — peu importe si l'heure est facturable ou non.</p>
        <ChampMontant valeur={coutHoraire} onChange={setCoutHoraire} />

        <label style={{ ...labelStyle, marginTop: 14 }}>Coût réel selon nos résultats</label>
        <p style={sousTexte}>
          Dépenses de {libelleMoisPrecedent} ÷ {heuresDisponiblesMois} h disponibles ce mois-là (selon l'horaire de travail) ÷ employés facturables.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Dépenses au dernier jour du mois</div>
            <div style={{ ...champInput, fontWeight: 700 }}>{argent(depensesMoisPrecedent)}</div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Employés facturables</div>
            <input type="number" min={0} step="1" value={employesFacturables} onChange={(e) => setEmployesFacturables(e.target.value)} style={{ ...champInput, fontWeight: 700 }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 4 }}>Taux réel</div>
            <div style={{ ...champInput, fontWeight: 700 }}>{tauxReel === null ? "—" : `${argent(tauxReel)}/h`}</div>
          </div>
        </div>

        <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 12, background: "var(--bg)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>Marge par heure réellement facturée</span>
          <span style={{ fontSize: 20, fontWeight: 800, color: marge >= 0 ? "var(--success)" : "var(--danger)", fontVariantNumeric: "tabular-nums" }}>{argent(marge)}</span>
        </div>
        </div>
        )}

        <div style={stylePanneau}>
          <TitrePanneau icone="horloge" teinte={TEINTES.bleu} titre="Horaire de travail attendu" droite={<Pastille couleur={TEINTES.bleu.couleur} fond={TEINTES.bleu.fond}>{totalHeuresSemaine} h / semaine</Pastille>} />
          <p style={sousTexte}>{sections.atelier
            ? "Heures prévues par jour — sert de référence dans le rapport journalier pour comparer au temps réellement poinçonné. Le coûtant s'applique à ces heures prévues, poinçonnées ou non."
            : "Heures prévues par jour — la paie s'en sert pour les heures de chaque journée travaillée."}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {JOURS.map((j) => (
              <div key={j.cle} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontSize: 13, width: 90 }}>{j.label}</span>
                <input
                  type="number" min={0} step="0.5"
                  value={horaire[j.cle]}
                  onChange={(e) => changerJour(j.cle, e.target.value)}
                  style={{ ...champInput, width: 70, textAlign: "center" }}
                />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>h</span>
              </div>
            ))}
          </div>
        </div>

        {(sections.calendrier || sections.horodateur) && (
        <div style={stylePanneau}>
          <TitrePanneau icone="calendrier" teinte={TEINTES.vert} titre="Heures d'ouverture" />
          <p style={sousTexte}>{sections.calendrier
            ? "Plages où le calendrier et le site de réservation offrent des rendez-vous. Indépendant de l'horaire de paie ci-dessus."
            : "Heures de travail sur place : le rappel des poinçons oubliés part à la fermeture, et les feuilles de temps peuvent payer à partir de l'ouverture. Indépendant de l'horaire de paie ci-dessus."}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {JOURS.map((j) => (
              <div key={j.cle} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <label style={{ fontSize: 13, width: 90, display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="checkbox" checked={ouverture[j.cle].ouvert} onChange={(e) => changerOuverture(j.cle, "ouvert", e.target.checked)} />
                  {j.label}
                </label>
                {ouverture[j.cle].ouvert ? (
                  <>
                    <input type="time" value={ouverture[j.cle].ouverture} onChange={(e) => changerOuverture(j.cle, "ouverture", e.target.value)} style={{ ...champInput, width: 100 }} />
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>à</span>
                    <input type="time" value={ouverture[j.cle].fermeture} onChange={(e) => changerOuverture(j.cle, "fermeture", e.target.value)} style={{ ...champInput, width: 100 }} />
                  </>
                ) : (
                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Fermé</span>
                )}
              </div>
            ))}
          </div>

          {sections.calendrier && (<>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
            <label style={{ fontSize: 13, width: 90, display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={diner.actif} onChange={(e) => setDiner((d) => ({ ...d, actif: e.target.checked }))} />
              Dîner
            </label>
            {diner.actif ? (
              <>
                <input type="time" value={diner.debut} onChange={(e) => setDiner((d) => ({ ...d, debut: e.target.value }))} style={{ ...champInput, width: 100 }} />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>à</span>
                <input type="time" value={diner.fin} onChange={(e) => setDiner((d) => ({ ...d, fin: e.target.value }))} style={{ ...champInput, width: 100 }} />
              </>
            ) : (
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Pas de dîner fixe</span>
            )}
          </div>
          <p style={{ ...sousTexte, marginTop: 6 }}>
            Bande « Dîner » dans le calendrier, chaque jour ouvert ; ces heures ne sont pas offertes en rendez-vous (on peut quand même en placer un au calendrier en confirmant).
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Cases de rendez-vous aux</label>
              <select value={intervalleReservation} onChange={(e) => setIntervalleReservation(e.target.value)} style={champInput}>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="60">1 heure</option>
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Fermer une case après</label>
              <select value={capaciteReservation} onChange={(e) => setCapaciteReservation(e.target.value)} style={champInput}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={String(n)}>{n} rendez-vous</option>
                ))}
              </select>
            </div>
          </div>
          <p style={{ ...sousTexte, marginTop: 6 }}>
            Dès que ce nombre de rendez-vous se chevauchent (web, calendrier ou bons), la case n'est plus offerte sur le site de réservation.
          </p>
          </>)}
        </div>
        )}

        <div style={stylePanneau}>
          <TitrePanneau icone="banque" teinte={TEINTES.neutre} titre="Taxes" sousTitre="Numéros et taux imprimés sur les factures" />

          <label style={labelStyle}>Numéro TPS</label>
          <input value={tpsNumero} onChange={(e) => setTpsNumero(e.target.value)} placeholder="Ex : 784958142RT0001" style={{ ...champInput, fontFamily: "monospace" }} />

          <label style={{ ...labelStyle, marginTop: 10 }}>Taux TPS (%)</label>
          <input type="number" min={0} step="0.001" value={tpsTaux} onChange={(e) => setTpsTaux(e.target.value)} style={champInput} />

          <label style={{ ...labelStyle, marginTop: 14 }}>Numéro TVQ</label>
          <input value={tvqNumero} onChange={(e) => setTvqNumero(e.target.value)} placeholder="Ex : 1228169010TQ0001" style={{ ...champInput, fontFamily: "monospace" }} />

          <label style={{ ...labelStyle, marginTop: 10 }}>Taux TVQ (%)</label>
          <input type="number" min={0} step="0.001" value={tvqTaux} onChange={(e) => setTvqTaux(e.target.value)} style={champInput} />
        </div>

        <div style={stylePanneau}>
          <TitrePanneau icone="document" teinte={TEINTES.bleu} titre="Signature et numéros d'employeur" sousTitre="Lettres de la section Documents, feuillets T4 et RL-1, relevés d'emploi" />

          <label style={labelStyle}>Personne responsable (signe les lettres de la section Documents)</label>
          <input value={personneResponsable} onChange={(e) => setPersonneResponsable(e.target.value)} placeholder="Ex : Marc Tremblay, propriétaire" style={champInput} />

          <label style={{ ...labelStyle, marginTop: 14 }}>Numéro d&apos;employeur ARC — compte de retenues sur la paie (pour les T4)</label>
          <input value={numeroEmployeurArc} onChange={(e) => setNumeroEmployeurArc(e.target.value)} placeholder="Ex : 123456789RP0001" style={{ ...champInput, fontFamily: "monospace" }} />

          <label style={{ ...labelStyle, marginTop: 14 }}>Numéro d&apos;identification Revenu Québec — dossier RS (pour les RL-1)</label>
          <input value={numeroEmployeurRq} onChange={(e) => setNumeroEmployeurRq(e.target.value)} placeholder="Ex : 1234567890RS0001" style={{ ...champInput, fontFamily: "monospace" }} />
        </div>

        {erreur && <p style={{ color: "var(--danger)", fontSize: 13, margin: "0 0 10px" }}>{erreur}</p>}
        {confirmation && <p style={{ color: "var(--success)", fontSize: 13, margin: "0 0 10px", fontWeight: 700 }}>{confirmation}</p>}

        <button
          type="submit" disabled={enCours}
          style={{
            position: "sticky", bottom: 12, zIndex: 5, width: "100%", marginBottom: 24, padding: 13, borderRadius: 12, border: "none",
            background: "var(--accent)", color: "#221f18", fontWeight: 700, fontSize: 15, cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
          }}
        >
          {enCours ? "Sauvegarde…" : "Sauvegarder"}
        </button>
      </form>

      {CLIENT.quickbooks && sections.atelier && (
      <div style={stylePanneau}>
        <TitrePanneau icone="echange" teinte={TEINTES.vert} titre="QuickBooks" />

        {qbConnecte && <p style={{ color: "var(--success)", fontSize: 12, marginBottom: 10 }}>Connexion réussie ✓</p>}
        {qbErreur && <p style={{ color: "var(--danger)", fontSize: 12, marginBottom: 10 }}>Erreur de connexion : {qbErreur}</p>}

        {quickbooksConnecte ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: "var(--success)" }} />
              <span style={{ fontSize: 13 }}>QuickBooks est connecté</span>
            </div>
            <button
              onClick={deconnecterQuickbooks}
              disabled={deconnexionEnCours}
              style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid var(--border)", background: "none", color: "var(--danger)", fontWeight: 600, cursor: "pointer", fontSize: 13 }}
            >
              {deconnexionEnCours ? "Déconnexion…" : "Déconnecter QuickBooks"}
            </button>
          </>
        ) : (
          <>
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 12 }}>
              Pas encore connecté — la synchronisation de l'inventaire et des clients sera possible une fois relié.
            </p>
            <a
              href="/api/quickbooks/connect"
              style={{ display: "block", textAlign: "center", padding: 10, borderRadius: 8, background: "var(--accent)", color: "#17150f", fontWeight: 700, fontSize: 13, textDecoration: "none" }}
            >
              Connecter QuickBooks
            </a>
          </>
        )}
      </div>
      )}

      {sections.calendrier && (
      <div style={stylePanneau}>
        <TitrePanneau icone="calendrier" teinte={TEINTES.bleu} titre="Outlook / Google Calendar" sousTitre="Synchronisation des rendez-vous" />
        <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 12 }}>
          Ajoute cette adresse une seule fois comme "calendrier abonné" — les rendez-vous se mettent à jour
          automatiquement par la suite (environ une fois par heure), sans rien faire de plus.
        </p>

        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
          <input
            readOnly value={urlFlux}
            onFocus={(e) => e.target.select()}
            style={{ flex: 1, padding: "9px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text-muted)", fontSize: 11, fontFamily: "monospace" }}
          />
          <button
            onClick={copierUrlFlux}
            style={{ padding: "9px 14px", borderRadius: 10, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", border: "none", background: "var(--accent)", color: "#221f18", cursor: "pointer" }}
          >
            {copie ? "Copié ✓" : "Copier"}
          </button>
        </div>

        <details style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 12 }}>
          <summary style={{ cursor: "pointer", color: "var(--accent)" }}>Comment l'ajouter dans Outlook</summary>
          <p style={{ marginTop: 6, lineHeight: 1.5 }}>
            Outlook.com → Calendrier → Ajouter un calendrier → S'abonner à partir du web → colle l'adresse
            copiée ci-dessus → Importer. Dans Outlook (application de bureau), c'est sous
            Fichier → Paramètres du compte → Calendriers Internet → Nouveau.
          </p>
        </details>

        <button
          onClick={regenererFlux}
          disabled={regenerationEnCours}
          style={{ width: "100%", padding: 11, borderRadius: 12, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--danger)", fontWeight: 700, cursor: "pointer", fontSize: 13 }}
        >
          {regenerationEnCours ? "Régénération…" : "🔄 Régénérer le lien (si compromis)"}
        </button>
      </div>
      )}

      {rolesAcces && <CarteLien href="/gerant/parametres/acces" icone="utilisateurs" teinte={TEINTES.ambre} label="Rôles et accès des employés" detail="Qui voit quelle section" />}
      <CarteLien href="/gerant/administrateur/sauvegarde" icone="boite" teinte={TEINTES.bleu} label="Sauvegarde des données" detail="Télécharger ou recevoir une copie" />
    </div>
  );
}

function ChampMontant({ valeur, onChange }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 16, color: "var(--text-muted)" }}>$</span>
      <input type="number" min={0} step="0.01" required value={valeur} onChange={(e) => onChange(e.target.value)} style={{ ...champInput, fontSize: 16, fontWeight: 700 }} />
      <span style={{ fontSize: 13, color: "var(--text-muted)" }}>/h</span>
    </div>
  );
}

const labelStyle = { fontSize: 13, fontWeight: 600, color: "var(--text)", display: "block", marginBottom: 4 };
const sousTexte = { fontSize: 12.5, color: "var(--text-muted)", marginBottom: 8 };
const champInput = {
  flex: 1, width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)",
  background: "var(--bg)", color: "var(--text)", fontSize: 14, boxSizing: "border-box",
};
