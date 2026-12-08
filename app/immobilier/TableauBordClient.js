"use client";

import { aFaireMemos, avecRappels } from "@/lib/memosCalculs";
import Link from "next/link";
import { Icone, TEINTES } from "../components/StyleSection";
import {
  argent, dateLisible, trouver, periodeLisible, bailActuel, bailSuivant, nomsLocataires, etatExpiration, rendement, tauxOccupation, loyerDuMois, echeanceReleve31,
  aSurveillerBail, aSurveillerEntretien, etatRetard, libelle, CATEGORIES_DOCUMENTS, TYPES_IMMEUBLE, STATUTS_REPARATION, PRIORITES,
  saisonRenouvellements, ETAPES_RENOUVELLEMENT,
} from "@/lib/immobilierCalculs";
import { NavImmo, Panneau, Vide, PastilleEtat, nomLogement, lien, TableauRendement, TEINTE_IMMO } from "./ui";
import LoyersParMois from "./LoyersParMois";
import TuileVive from "../components/TuileVive";
import ListeAFaire from "../components/ListeAFaire";
import HeroRue, { ConseilDuMois, majuscule } from "../components/HeroRue";
import { LigneImmeuble, LegendeEtats, infosLogements } from "./CartesImmeubles";
import { CONSEILS_MOIS } from "@/lib/immobilierVisuel";

export default function TableauBordClient({ releve31, courriel, visuel, vueRue, immeubles, comptes, reparations, documents, bauxFactures, nbLocataires, donnees, periode, serie, reglagesAuto, dernierAuto, entretiens = [], bauxOfficiels = {}, rappelsMemos = [], rappelsFen = {}, annoncesEnLigne = [] }) {
  const logements = immeubles.flatMap((i) => i.logements.map((l) => ({ ...l, immeuble: i })));
  const vacants = logements.filter((l) => !bailActuel(l));
  // suivant : bail suivant d'un logement reloué avant le départ du locataire
  const baux = logements.filter((l) => bailActuel(l)).map((l) => ({ ...bailActuel(l), logement: l, compte: comptes[bailActuel(l).id], bailOfficiel: bauxOfficiels[bailActuel(l).id], suivant: bailSuivant(l) }));
  const revenuMensuel = baux.reduce((s, b) => s + b.loyer, 0);
  const manqueAGagner = vacants.reduce((s, l) => s + (l.loyerVise || 0), 0);

  // Retards : seulement les montants dont l'échéance est passée (baux terminés compris)
  const enRetard = Object.entries(comptes).filter(([, c]) => c.enRetard > 0.005).map(([id, c]) => ({ id, compte: c, bail: baux.find((b) => b.id === id) }));
  const totalRetard = enRetard.reduce((s, r) => s + r.compte.enRetard, 0);
  const plusDeTroisSemaines = enRetard.filter((r) => r.compte.tal).length;
  const bauxEnRetard = baux.filter((b) => b.compte?.enRetard > 0.005).sort((a, b) => b.compte.joursRetard - a.compte.joursRetard);
  const anciensEnRetard = enRetard.length - bauxEnRetard.length;

  // Ce mois-ci : loyers attendus et paiements reçus
  const ceMois = serie[serie.length - 1] || { facture: 0, percu: 0 };
  const attendu = ceMois.facture || baux.reduce((s, b) => s + loyerDuMois(b, periode), 0);
  const encaisse = Math.min(1, attendu > 0 ? ceMois.percu / attendu : 0);
  const aFacturer = baux.filter((b) => loyerDuMois(b, periode) > 0 && !bauxFactures.includes(b.id));
  const urgentes = reparations.filter((r) => r.priorite === "URGENTE");

  const aFaire = listeAFaire({ baux, aFacturer, periode, releve31, urgentes, documents, entretiens, loyersAuto: reglagesAuto.loyersAuto, rappelsMemos, annoncesEnLigne });

  const { lignes, total } = rendement({ immeubles, ...donnees });
  const annee = periode.slice(0, 4);
  const valeur = immeubles.reduce((s, i) => s + (i.valeurEstimee || 0), 0);
  const dette = immeubles.reduce((s, i) => s + (i.soldeHypotheque || 0), 0);
  const moisLisible = periodeLisible(periode).split(" ")[0];
  // Pastille 🔔 sur la fenêtre d'un logement avec un rappel de mémo ouvert
  const infos = avecRappels(infosLogements(immeubles, comptes), rappelsFen);
  const netDe = Object.fromEntries(lignes.map((l) => [l.id, l.net]));
  const reparationsDe = {};
  for (const r of reparations) reparationsDe[r.immeubleId] = (reparationsDe[r.immeubleId] || 0) + 1;

  return (
    <div className="conteneur-page">
      <HeroImmo
        visuel={visuel} immeubles={immeubles} infos={infos} nbLogements={logements.length} nbLocataires={nbLocataires}
        percu={ceMois.percu} attendu={attendu} encaisse={encaisse} moisLisible={moisLisible} totalRetard={totalRetard} occupation={tauxOccupation(logements)}
      />
      {immeubles.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "6px 14px", margin: "0 4px 14px" }}>
          <LegendeEtats infos={infos} />
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Une fenêtre par logement · touche un immeuble pour l'ouvrir</span>
        </div>
      )}
      <NavImmo actif="/immobilier" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 10, marginBottom: 16 }}>
        <TuileVive
          href="/immobilier/loyers?onglet=PAIEMENTS" icone="banque" teinte={TEINTES.vert} label={`Encaissé en ${moisLisible}`} valeur={argent(ceMois.percu)}
          note={attendu > 0 ? `sur ${argent(attendu)} de loyers du mois` : "aucun loyer inscrit ce mois-ci"}
          jauge={attendu > 0 ? encaisse : null}
        />
        <TuileVive
          href="/immobilier/loyers?onglet=RETARDS" icone="alerte" teinte={totalRetard > 0 ? TEINTES.rouge : TEINTES.vert} label="En retard" valeur={argent(totalRetard)}
          couleur={totalRetard > 0 ? "var(--danger)" : undefined}
          note={enRetard.length === 0 ? "tout est payé à temps" : `${enRetard.length} ${enRetard.length > 1 ? "baux" : "bail"}${plusDeTroisSemaines ? ` · ${plusDeTroisSemaines} depuis plus de 3 sem.` : ""}`}
        />
        <TuileVive
          href="#vacants" icone="maison" teinte={vacants.length > 0 ? TEINTES.ambre : TEINTES.bleu} label="Occupation" valeur={`${String(tauxOccupation(logements)).replace(".", ",")} %`}
          note={vacants.length === 0 ? "aucun logement vacant" : `${vacants.length} vacant${vacants.length > 1 ? "s" : ""}${manqueAGagner > 0 ? ` · ${argent(manqueAGagner)} / mois` : ""}`}
        />
        <TuileVive
          href="/immobilier/reparations" icone="outils" teinte={urgentes.length > 0 ? TEINTES.rouge : TEINTE_IMMO} label="Réparations ouvertes" valeur={String(reparations.length)}
          note={urgentes.length > 0 ? `${urgentes.length} urgente${urgentes.length > 1 ? "s" : ""}` : "aucune urgente"}
        />
      </div>

      {immeubles.length === 0 && (
        <Panneau icone="drapeau" titre="Pour commencer">
          <ol style={{ fontSize: 13.5, margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>Ajoute tes <Link href="/immobilier/immeubles" style={lien}>immeubles</Link>, puis leurs logements et locaux.</li>
            <li>Sur la fiche de chaque logement loué, crée le bail : locataires, loyer, durée, services inclus.</li>
            <li>Chaque mois, les loyers s'inscrivent dans <Link href="/immobilier/loyers" style={lien}>Loyers</Link> (à la main ou tout seuls : <Link href="/immobilier/automatisations" style={lien}>Automatisations</Link>) ; inscris les paiements reçus.</li>
            <li>Note les <Link href="/immobilier/depenses" style={lien}>dépenses</Link> (taxes, assurance, intérêts…) pour suivre le rendement de chaque immeuble.</li>
            <li>Dépose les baux signés, avis et polices d'assurance dans <Link href="/immobilier/documents" style={lien}>Documents</Link>.</li>
          </ol>
        </Panneau>
      )}

      <ConseilDuMois conseil={CONSEILS_MOIS[visuel.mois - 1]} etiquette={`En ${moisLisible}, chez les proprios`} />

      <ListeAFaire items={aFaire} sujets="baux, loyers, réparations, entretien, assurances, rappels" />

      {immeubles.length > 0 && (
        <Panneau icone="graphique" teinte={TEINTES.bleu} titre="Loyers des 12 derniers mois" sousTitre="Loyers inscrits pour chaque mois et paiements reçus pendant le mois">
          <LoyersParMois mois={serie} />
        </Panneau>
      )}

      {/* Deux colonnes au bureau (les panneaux se répartissent d'eux-mêmes), une au téléphone */}
      <div className="colonnes-tableau">
        {immeubles.length > 0 && (
          <Panneau
            icone="immeuble" teinte={TEINTE_IMMO} titre="Mes immeubles"
            sousTitre={`${argent(revenuMensuel)} de loyers par mois · ${nbLocataires} locataire${nbLocataires > 1 ? "s" : ""}`}
            droite={<Link href="/immobilier/immeubles" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Tous</Link>}
          >
            {immeubles.map((i) => <LigneImmeuble key={i.id} immeuble={i} infos={infos} comptes={comptes} reparations={reparationsDe[i.id]} />)}
          </Panneau>
        )}
        <Panneau
          icone="alerte" teinte={bauxEnRetard.length > 0 ? TEINTES.rouge : TEINTES.vert} titre="Loyers en retard"
          sousTitre={enRetard.length ? `${argent(totalRetard)} au total` : "Échéance passée et impayée"}
          droite={<Link href="/immobilier/loyers?onglet=RETARDS" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Détail</Link>}
        >
          {enRetard.length === 0 ? <Vide>Tous les loyers échus sont payés.</Vide> : (
            <>
              {bauxEnRetard.slice(0, 6).map((b) => (
                <Link key={b.id} href={`/immobilier/baux/${b.id}`} style={{ ...ligneLien, alignItems: "flex-start" }}>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: "block", fontWeight: 700 }}>{nomsLocataires(b)}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)", margin: "1px 0 5px" }}>{b.logement.immeuble.nom} · {nomLogement(b.logement)} · depuis le {dateLisible(b.compte.depuis)}</span>
                    <PastilleEtat etat={etatRetard(b.compte)} />
                  </span>
                  <span style={{ fontWeight: 800, color: "var(--danger)", flexShrink: 0 }}>{argent(b.compte.enRetard)}</span>
                </Link>
              ))}
              {anciensEnRetard > 0 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>et {anciensEnRetard > 1 ? `${anciensEnRetard} anciens baux (terminés)` : "un ancien bail (terminé)"} avec un montant en retard.</p>}
            </>
          )}
        </Panneau>
        <Renouvellements baux={baux} />
        <Panneau
          id="vacants" icone="maison" teinte={vacants.length > 0 ? TEINTES.ambre : TEINTES.vert} titre="Logements vacants"
          sousTitre={vacants.length ? `Manque à gagner : ${argent(manqueAGagner)} par mois` : "Tout est loué"}
        >
          {vacants.length === 0 ? <Vide>Aucun logement vacant.</Vide> : vacants.map((l) => (
            <div key={l.id} style={ligneLien}>
              <Link href={`/immobilier/logements/${l.id}`} style={{ minWidth: 0, flex: 1, textDecoration: "none", color: "inherit" }}>
                <span style={{ display: "block", fontWeight: 700 }}>{nomLogement(l)}</span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{l.immeuble.nom} · {l.loyerVise ? `${argent(l.loyerVise)} / mois` : "loyer à fixer"}</span>
              </Link>
              <Link href={`/immobilier/location?logement=${l.id}`} style={{ fontSize: 12.5, fontWeight: 700, flexShrink: 0, ...lien }}>📌 Louer</Link>
            </div>
          ))}
        </Panneau>
        <ReparationsAFaire reparations={reparations} />
        <Automatisations reglages={reglagesAuto} dernier={dernierAuto} courriel={courriel} />
      </div>

      <Panneau icone="tendance" teinte={TEINTES.vert} titre={`Rendement ${annee}`} sousTitre="Loyers perçus moins dépenses et réparations" droite={<Link href="/immobilier/depenses" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Dépenses</Link>}>
        {lignes.length === 0 ? <Vide>Aucun immeuble.</Vide> : (
          <TableauRendement lignes={lignes} total={total} icones={Object.fromEntries(immeubles.map((i) => [i.id, trouver(TYPES_IMMEUBLE, i.type)?.icone]))} />
        )}
        {valeur > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", fontSize: 12.5, color: "var(--text-muted)", marginTop: 10 }}>
            <span>Valeur estimée du parc : <strong style={{ color: "var(--text)" }}>{argent(valeur)}</strong></span>
            <span>Hypothèques : <strong style={{ color: "var(--text)" }}>{argent(dette)}</strong></span>
            <span>Avoir net : <strong style={{ color: "var(--text)" }}>{argent(valeur - dette)}</strong></span>
            <span>Chiffres tirés des loyers, dépenses et réparations inscrits ici (sans lien avec la comptabilité).</span>
          </div>
        )}
      </Panneau>
    </div>
  );
}

const ligneLien = { display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", borderTop: "1px solid var(--border)", textDecoration: "none", color: "inherit", fontSize: 13.5 };

// Tout ce qui demande une action, du plus urgent au moins pressé
function listeAFaire({ baux, aFacturer, periode, releve31, urgentes, documents, entretiens, loyersAuto, rappelsMemos = [], annoncesEnLigne = [] }) {
  // Rappels des mémos internes dus aujourd'hui ou en retard (lib/memosCalculs.js)
  const items = aFaireMemos(rappelsMemos, { module: "IMMO" });
  // Nouvelles demandes de location (À louer, lib/relocation.js)
  for (const a of annoncesEnLigne) {
    const n = a.candidats.length;
    items.push({
      cle: `annonce:${a.id}`, niveau: 1, href: `/immobilier/location/${a.id}#demandes`, quoi: `📌 ${n} nouvelle${n > 1 ? "s" : ""} demande${n > 1 ? "s" : ""} de location`,
      lieu: `${a.logement.immeuble.nom} · ${nomLogement(a.logement)}`, detail: `${a.titre} — la plus ancienne reçue le ${dateLisible(a.candidats.reduce((m, c) => (new Date(c.creeLe) < new Date(m) ? c.creeLe : m), a.candidats[0].creeLe))}`,
    });
  }
  if (aFacturer.length > 0) {
    items.push({
      cle: "loyers", niveau: 1, href: "/immobilier/loyers", quoi: `Loyers de ${periodeLisible(periode)} à inscrire`,
      detail: `${aFacturer.length} ${aFacturer.length > 1 ? "baux" : "bail"}${loyersAuto ? "" : " — ou laisse-les s'inscrire tout seuls le 1er (Automatisations)"}`,
    });
  }
  if (releve31 && releve31.aProduire > 0) {
    items.push({
      cle: "releve31", niveau: Number(periode.slice(5, 7)) === 2 ? 0 : 1, href: `/immobilier/releve-31?annee=${releve31.annee}`, quoi: `Relevés 31 de ${releve31.annee} à produire`,
      detail: `${releve31.aProduire} sur ${releve31.total}, à remettre aux locataires d'ici le ${dateLisible(echeanceReleve31(releve31.annee))}`,
    });
  }
  for (const b of baux) {
    for (const s of aSurveillerBail(b, b.compte)) items.push({ ...s, lieu: `${b.logement.immeuble.nom} · ${nomLogement(b.logement)} — ${nomsLocataires(b)}` });
  }
  for (const r of urgentes) {
    items.push({
      cle: `rep:${r.id}`, niveau: 0, href: `/immobilier/reparations/${r.id}`, quoi: `Réparation urgente : ${r.titre}`,
      lieu: `${r.immeuble?.nom || ""}${r.logement ? ` · ${nomLogement(r.logement)}` : " · parties communes"}`, detail: `${r.numero} · ${libelle(STATUTS_REPARATION, r.statut).toLowerCase()}${r.entrepreneur ? ` · ${r.entrepreneur}` : ""}`,
    });
  }
  for (const en of entretiens) {
    const s = aSurveillerEntretien(en);
    if (s) items.push({ ...s, lieu: en.immeuble?.nom });
  }
  for (const d of documents) {
    const e = etatExpiration(d.expireLe);
    if (!e || e.code === "OK") continue;
    items.push({
      cle: `doc:${d.id}`, niveau: e.code === "EXPIRE" ? 0 : 1, href: "/immobilier/documents", quoi: `${trouver(CATEGORIES_DOCUMENTS, d.categorie)?.icone || "📄"} ${d.titre}`,
      lieu: d.immeuble?.nom, detail: e.label,
    });
  }
  return items.sort((a, b) => a.niveau - b.niveau);
}

const dateHeure = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d));

// Saison des renouvellements en bref (Baux → Renouvellements) : ce qui
// demande une action, du plus pressé au moins pressé
const QUOI_FAIRE = {
  A_ENVOYER: (l) => `Avis à envoyer — reste ${l.etat.reste} j`,
  REPUTE: () => "Sans réponse : inscrire « Accepte »",
  EN_ATTENTE: (l) => `Réponse attendue d'ici le ${dateLisible(l.finReponse)}`,
  QUITTE: (l) => `Quitte le ${dateLisible(l.bail.dateFin)} : à relouer`,
  REFUSE: (l) => `Refus : demande au TAL d'ici le ${dateLisible(l.limiteRefus)}`,
};
function Renouvellements({ baux }) {
  const { lignes, parEtape, renouvelables } = saisonRenouvellements(baux);
  // Un départ déjà reloué (bail suivant signé) ne demande plus rien
  const rang = (l) => (l.renouvelable && l.code !== "QUITTE" ? 0 : l.code === "QUITTE" && l.bail.suivant ? 9 : { A_ENVOYER: 1, REPUTE: 2, REFUSE: 3, QUITTE: 4, EN_ATTENTE: 5 }[l.code] ?? 9);
  const actions = lignes.filter((l) => rang(l) < 9).sort((a, b) => rang(a) - rang(b));
  const aPreparer = parEtape.A_PREPARER || 0;
  return (
    <Panneau
      icone="echange" teinte={actions.length ? TEINTES.ambre : TEINTES.bleu} titre="Renouvellements"
      sousTitre={lignes.length ? `${lignes.length} ${lignes.length > 1 ? "baux" : "bail"} dans la saison${renouvelables ? ` · ${renouvelables} à renouveler` : ""}` : "Aucune fin de bail d'ici 4 mois"}
      droite={<Link href="/immobilier/baux" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Saison</Link>}
    >
      {actions.length === 0 && <Vide>{aPreparer ? `La période d'avis s'ouvre bientôt pour ${aPreparer} ${aPreparer > 1 ? "baux" : "bail"} : les nouveaux loyers peuvent s'inscrire d'avance.` : "Rien à faire pour le moment."}</Vide>}
      {actions.slice(0, 6).map((l) => {
        const e = ETAPES_RENOUVELLEMENT.find((x) => x.code === l.code);
        const texte = l.renouvelable && l.code !== "QUITTE" ? `À renouveler : bail suivant à ${argent(l.loyerSuivant)}` : QUOI_FAIRE[l.code](l);
        return (
          <Link key={l.bail.id} href={l.code === "QUITTE" ? `/immobilier/location?logement=${l.bail.logement.id}` : "/immobilier/baux"} style={{ ...ligneLien, alignItems: "flex-start" }}>
            <span style={{ width: 9, height: 9, borderRadius: 99, background: e?.couleur, flexShrink: 0, marginTop: 5 }} aria-hidden="true" />
            <span style={{ minWidth: 0, flex: 1 }}>
              <span style={{ display: "block", fontWeight: 700 }}>{nomsLocataires(l.bail) || nomLogement(l.bail.logement)}</span>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{l.bail.logement.immeuble.nom} · {nomLogement(l.bail.logement)} · {texte}</span>
            </span>
          </Link>
        );
      })}
      {actions.length > 6 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>et {actions.length - 6} autres dans la saison.</p>}
      {actions.length > 0 && aPreparer > 0 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>Période d'avis à venir : {aPreparer} {aPreparer > 1 ? "baux" : "bail"}.</p>}
    </Panneau>
  );
}

// Réparations ouvertes, les urgentes d'abord
function ReparationsAFaire({ reparations }) {
  const rang = (r) => trouver(PRIORITES, r.priorite)?.rang ?? 2;
  const liste = [...reparations].sort((a, b) => rang(a) - rang(b) || new Date(a.creeLe) - new Date(b.creeLe));
  return (
    <Panneau
      icone="outils" teinte={liste.some((r) => r.priorite === "URGENTE") ? TEINTES.rouge : TEINTE_IMMO} titre="Réparations à faire"
      sousTitre={liste.length ? `${liste.length} ouverte${liste.length > 1 ? "s" : ""}` : "Aucune réparation ouverte"}
      droite={<Link href="/immobilier/reparations" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Toutes</Link>}
    >
      {liste.length === 0 ? <Vide>Rien à réparer pour le moment.</Vide> : liste.slice(0, 5).map((r) => (
        <Link key={r.id} href={`/immobilier/reparations/${r.id}`} style={{ ...ligneLien, alignItems: "flex-start" }}>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700 }}>{r.priorite === "URGENTE" && <span style={{ color: "var(--danger)" }}>⚠ </span>}{r.titre}</span>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>
              {[r.immeuble?.nom, r.logement ? nomLogement(r.logement) : null, libelle(STATUTS_REPARATION, r.statut), r.datePrevue ? `prévue le ${dateLisible(r.datePrevue)}` : null, r.entrepreneur].filter(Boolean).join(" · ")}
            </span>
          </span>
          {r.priorite && r.priorite !== "NORMALE" && <PastilleEtat etat={trouver(PRIORITES, r.priorite)} />}
        </Link>
      ))}
      {liste.length > 5 && <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "8px 0 0" }}>et {liste.length - 5} autres.</p>}
    </Panneau>
  );
}

// État des automatisations (lib/immobilierAuto.js)
function Automatisations({ reglages, dernier, courriel }) {
  const lignes = [
    [reglages.loyersAuto, "Loyers inscrits tout seuls le 1er du mois"],
    [reglages.paiementsAuto, "Prélèvements et chèques postdatés inscrits le jour de l'échéance"],
    [reglages.rappelRetard && courriel, `Rappel par courriel aux locataires en retard (${reglages.joursRappel} j après l'échéance)`],
    [reglages.avisProprio, "Avis au propriétaire (cloche et téléphone)"],
  ];
  return (
    <Panneau
      icone="reglages" teinte={TEINTES.neutre} titre="Automatisations"
      sousTitre={dernier?.le ? `Dernière vérification : ${dateHeure(dernier.le)}` : "Une vérification par jour, entre 8 h et 18 h"}
      droite={<Link href="/immobilier/automatisations" style={{ fontSize: 12.5, fontWeight: 700, ...lien }}>Régler</Link>}
    >
      {lignes.map(([actif, texte]) => (
        <div key={texte} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "4px 0", color: actif ? "var(--text)" : "var(--text-muted)" }}>
          <Icone nom={actif ? "crochet" : "bloque"} taille={16} couleur={actif ? "var(--success)" : "var(--text-muted)"} />
          <span>{texte}{actif ? "" : " — inactif"}</span>
        </div>
      ))}
    </Panneau>
  );
}

// En-tête du tableau de bord : ciel, salutation, loyers du mois et rue du parc
function HeroImmo({ visuel, immeubles, infos, nbLogements, nbLocataires, percu, attendu, encaisse, moisLisible, totalRetard, occupation }) {
  const tout = attendu > 0 && encaisse >= 0.999;
  const phrase = immeubles.length === 0
    ? "Bienvenue ! Ajoute ton premier immeuble : il apparaîtra ici, dans ta rue."
    : tout
      ? `Tous les loyers de ${moisLisible} sont encaissés. Beau travail ! 🎉`
      : attendu > 0
        ? `${majuscule(moisLisible)} : ${argent(percu)} encaissés sur ${argent(attendu)}${totalRetard > 0.005 ? ` · ${argent(totalRetard)} en retard` : ""}`
        : `Aucun loyer inscrit pour ${moisLisible} pour le moment.`;
  const s = (n) => (n > 1 ? "s" : "");
  return (
    <HeroRue
      visuel={visuel} badge="🏘️ IMMOBILIER" phrase={phrase}
      jauge={attendu > 0 ? { valeur: encaisse, tout, libelle: `Loyers de ${moisLisible} encaissés` } : null}
      puces={immeubles.length > 0 ? [`🏘️ ${immeubles.length} immeuble${s(immeubles.length)}`, `🚪 ${nbLogements} logement${s(nbLogements)}`, `👥 ${nbLocataires} locataire${s(nbLocataires)}`, `✨ ${String(occupation).replace(".", ",")} % occupé`] : []}
      immeubles={immeubles} infos={infos} hrefDe={(i) => `/immobilier/immeubles/${i.id}`} plus="/immobilier/immeubles"
    />
  );
}
