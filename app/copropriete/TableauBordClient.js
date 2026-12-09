"use client";

import { aFaireMemos, avecRappels } from "@/lib/memosCalculs";
import { aFaireCarnet } from "@/lib/carnetCalculs";
import Link from "next/link";
import {
  argent, dateLisible, etatEcheance, budgetPourPeriode, budgetDuGroupe, groupesRepartition, seulGroupe, totalBudget, libelle, trouver, periodeLisible, libelleUnite, aFaireCopro,
  PRIORITES, STATUTS_DEMANDE, STATUTS_TRAVAIL, CATEGORIES_DOCUMENTS, TYPES_ENTRETIEN,
} from "@/lib/coproprieteCalculs";
import { CONSEILS_MOIS_COPRO, ETATS_UNITE, etatUnite, batimentsPourRue } from "@/lib/coproprieteVisuel";
import { STATUTS_ASSEMBLEE, dateAssemblee } from "@/lib/assembleesCalculs";
import { TEINTES, Icone, TitrePanneau, stylePanneau } from "../components/StyleSection";
import ListeAFaire from "../components/ListeAFaire";
import TuileVive from "../components/TuileVive";
import HeroRue, { ConseilDuMois, majuscule } from "../components/HeroRue";
import { LegendeEtats, CarreEtat } from "../immobilier/CartesImmeubles";
import { NavCopro, PastilleCode, Vide, aujourdhui } from "./ui";

// Bleu de la marque Copropriété
const TEINTE_COPRO = { couleur: "var(--copro)", fond: "var(--copro-fond)" };
const s = (n) => (n > 1 ? "s" : "");

const rangPriorite = (p) => trouver(PRIORITES, p)?.rang ?? 9;

export default function TableauBordClient({ unites, nbCoproprietaires, demandes, travaux, entretiens, budgets, documents, comptes = {}, batiments = [], duCeMois = {}, cotisationsCeMois = [], periode, percuCeMois = 0, visuel, rappelsMemos = [], rappelsFen = {}, auto = null, assemblees = [], carnets = [] }) {
  // Comptes des unités (etatCompteUnite) : même solde et même retard que
  // Charges → Comptes à recevoir
  const aRecevoir = Object.entries(comptes).filter(([, c]) => c.solde > 0.005).map(([uniteId, c]) => ({ uniteId, ...c }));
  const totalARecevoir = aRecevoir.reduce((s, x) => s + x.solde, 0);
  // Quotes-parts et budget de chaque bâtiment (100 % par bâtiment, un budget chacun)
  const seul = seulGroupe(unites);
  const moisCourant = periode || aujourdhui().slice(0, 7);
  // « Unité 301 · Le Pavillon du Canal » : le même numéro revient dans chaque bâtiment
  const nomBatiment = Object.fromEntries(batiments.map((b) => [b.id, b.nom]));
  const uniteDe = Object.fromEntries(unites.map((u) => [u.id, { numero: u.numero, batiment: { nom: nomBatiment[u.batimentId] } }]));
  const nomUniteDe = (id, options) => libelleUnite(uniteDe[id], !seul, options);
  const avecCotisation = new Set(cotisationsCeMois);
  const groupes = groupesRepartition(unites, batiments).map((g) => ({
    ...g, qp: g.unites.reduce((s, u) => s + (u.quotePart || 0), 0), budget: budgetDuGroupe(budgets, moisCourant, g.batimentId, seul),
    nbUnites: g.unites.length, cotisationsInscrites: g.unites.some((u) => avecCotisation.has(u.id)),
  }));
  const enVigueur = groupes.filter((g) => g.budget);
  // Un seul groupe : son budget, affiché en détail ; plusieurs : un total par bâtiment
  const budget = groupes.length <= 1 ? (groupes[0] ? groupes[0].budget : budgetPourPeriode(budgets, moisCourant)) : null;
  const totalAnnuel = groupes.length <= 1 ? (budget ? totalBudget(budget) : 0) : enVigueur.reduce((s, g) => s + totalBudget(g.budget), 0);
  const aVenir = entretiens.map((e) => ({ ...e, etat: etatEcheance(e.prochaineDate) })).filter((e) => e.etat.code !== "PLUS_TARD");
  const enRetard = aVenir.filter((e) => e.etat.code === "RETARD").length;
  const demandesTriees = [...demandes].sort((a, b) => rangPriorite(a.priorite) - rangPriorite(b.priorite) || new Date(b.creeLe) - new Date(a.creeLe));
  const proprietairesDe = (u) => u.proprietes.map((p) => p.coproprietaire?.nom).filter(Boolean).join(", ");

  // Rue illustrée : un immeuble par bâtiment, une fenêtre par unité
  const demandesDe = {};
  for (const d of demandes) if (d.uniteId) demandesDe[d.uniteId] = (demandesDe[d.uniteId] || 0) + 1;
  const infos = {};
  for (const u of unites) {
    const etat = etatUnite({ enRetard: comptes[u.id]?.enRetard || 0, demandes: demandesDe[u.id] || 0, proprietaires: u.proprietes.length });
    infos[u.id] = { etat, texte: [`Unité ${u.numero}`, proprietairesDe(u), ETATS_UNITE[etat].toLowerCase()].filter(Boolean).join(" · ") };
  }
  // Pastille 🔔 sur la fenêtre d'une unité avec un rappel de mémo ouvert
  Object.assign(infos, avecRappels(infos, rappelsFen));
  const rue = batimentsPourRue(batiments, unites);
  const enRetardUnites = Object.values(infos).filter((i) => i.etat === "RETARD").length;
  const attendu = Object.values(duCeMois).reduce((t, x) => t + x, 0);
  const encaisse = attendu > 0 ? Math.min(1, percuCeMois / attendu) : 0;
  const mois = periodeLisible(moisCourant).split(" ")[0];

  // Tout ce qui demande une action (lib/coproprieteCalculs.js, aFaireCopro),
  // après les rappels des mémos dus (lib/memosCalculs.js)
  const unitesParId = Object.fromEntries(unites.map((u) => [u.id, u]));
  const aFaire = [
    ...aFaireMemos(rappelsMemos, { module: "COPRO" }),
    ...aFaireCopro({
      groupes, periode: moisCourant, cotisationsAuto: Boolean(auto?.cotisationsAuto),
      comptes: Object.entries(comptes).map(([uniteId, c]) => ({ uniteId, ...c, libelle: nomUniteDe(uniteId), proprietaires: unitesParId[uniteId] ? proprietairesDe(unitesParId[uniteId]) : "" })),
      sansProprietaire: unites.filter((u) => u.proprietes.length === 0 && (u.type === "LOGEMENT" || u.type === "COMMERCIAL")).map((u) => ({ id: u.id, libelle: nomUniteDe(u.id) })),
      demandes: demandes.map((d) => ({ ...d, lieu: d.uniteId ? nomUniteDe(d.uniteId) : d.emplacement || "Parties communes" })),
      entretiens,
    }),
    // Assemblées : ordre du jour, avis de convocation, procès-verbal (lib/assembleesCalculs.js)
    ...(carnets || []).flatMap((c) => aFaireCarnet(c.carnet, { nom: c.nom, maintenant: new Date() }).map((x) => ({ cle: `carnet:${c.batimentId || "copro"}:${x.cle}`, niveau: x.niveau, href: `/copropriete/carnet${c.batimentId ? `?batiment=${c.batimentId}` : ""}`, quoi: x.quoi, detail: x.detail }))),
    ...assemblees.flatMap((a) => a.aFaire.map((x) => ({ cle: `assemblee:${a.id}:${x.cle}`, niveau: x.niveau, href: `/copropriete/assemblees/${a.id}`, quoi: x.quoi, lieu: a.titre, detail: x.detail }))),
  ].sort((a, b) => a.niveau - b.niveau);

  return (
    <div className="conteneur-page">
      <HeroCopro
        visuel={visuel} rue={rue} infos={infos} mois={mois} attendu={attendu} percu={percuCeMois} encaisse={encaisse}
        nbUnites={unites.length} nbCoproprietaires={nbCoproprietaires} nbDemandes={demandes.length} totalAnnuel={totalAnnuel}
      />
      {rue.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "6px 14px", margin: "0 4px 14px" }}>
          <LegendeEtats infos={infos} libelles={ETATS_UNITE} />
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Une fenêtre par unité · touche un bâtiment pour l'ouvrir</span>
        </div>
      )}
      <NavCopro actif="/copropriete" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 10, marginBottom: 16 }}>
        <TuileVive
          href="/copropriete/finances?onglet=COTISATIONS" icone="banque" teinte={TEINTES.vert} label={`Encaissé en ${mois}`} valeur={argent(percuCeMois)}
          note={attendu > 0 ? `sur ${argent(attendu)} de cotisations du mois` : "aucune cotisation inscrite ce mois-ci"} jauge={attendu > 0 ? encaisse : null}
        />
        <TuileVive
          href="/copropriete/finances?onglet=SOLDES" icone="alerte" teinte={totalARecevoir > 0.005 ? TEINTES.rouge : TEINTES.vert} label="À recevoir" valeur={argent(totalARecevoir)}
          couleur={enRetardUnites > 0 ? "var(--danger)" : undefined}
          note={aRecevoir.length === 0 ? "toutes les unités sont à jour" : `${aRecevoir.length} unité${s(aRecevoir.length)}${enRetardUnites ? ` · ${enRetardUnites} en retard` : ""}`}
        />
        <TuileVive href="/copropriete/entretien" icone="outils" teinte={demandes.some((d) => d.priorite === "URGENTE") ? TEINTES.rouge : TEINTE_COPRO} label="Demandes ouvertes" valeur={String(demandes.length)} note={`${travaux.length} bon${s(travaux.length)} de travail ouvert${s(travaux.length)}`} />
        <TuileVive href="/copropriete/entretien?onglet=PREVENTIF" icone="calendrier" teinte={enRetard > 0 ? TEINTES.rouge : TEINTES.bleu} label="Entretiens" valeur={String(aVenir.length)} note={enRetard > 0 ? `${enRetard} en retard` : "d'ici 30 jours"} />
      </div>

      <ConseilDuMois conseil={visuel ? CONSEILS_MOIS_COPRO[visuel.mois - 1] : null} etiquette={`En ${mois}, au syndicat`} couleur="var(--copro)" fond="var(--copro-fond)" />

      {unites.length === 0 ? (
        <Panneau icone="drapeau" teinte={TEINTE_COPRO} titre="Pour commencer">
          <ol style={{ fontSize: 13.5, margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>Ajoute le ou les bâtiments, puis les <Link href="/copropriete/unites" style={{ color: "var(--accent)" }}>unités</Link> avec leur quote-part (déclaration de copropriété).</li>
            <li>Inscris les <Link href="/copropriete/coproprietaires" style={{ color: "var(--accent)" }}>copropriétaires</Link> et relie-les à leurs unités.</li>
            <li>Entre le budget de l'exercice dans <Link href="/copropriete/finances" style={{ color: "var(--accent)" }}>Charges</Link> : la répartition se calcule toute seule.</li>
            <li>Planifie l'entretien préventif et les inspections, et dépose les documents du syndicat.</li>
            <li>Active le portail de chaque copropriétaire : il y verra ses documents et pourra faire ses demandes.</li>
          </ol>
        </Panneau>
      ) : (
        <ListeAFaire items={aFaire} sujets="cotisations, budget, demandes, entretien, assemblées, rappels" couleurLien="var(--accent)" />
      )}

      {/* Deux colonnes au bureau (les panneaux se répartissent d'eux-mêmes), une au téléphone */}
      <div className="colonnes-tableau">
        <Panneau
          icone="alerte" teinte={enRetardUnites > 0 ? TEINTES.rouge : aRecevoir.length ? TEINTES.ambre : TEINTES.vert} titre="Comptes à recevoir"
          sousTitre={aRecevoir.length ? `${argent(totalARecevoir)} au total${enRetardUnites ? ` · ${enRetardUnites} en retard` : ""}` : "Toutes les unités sont à jour"}
          droite={<LienPanneau href="/copropriete/finances?onglet=SOLDES">Tout voir</LienPanneau>}
        >
          {aRecevoir.length === 0 ? <Vide>Rien à recevoir.</Vide> : [...aRecevoir].sort((a, b) => b.enRetard - a.enRetard || b.solde - a.solde).slice(0, 6).map((c) => {
            const retard = c.enRetard > 0.005;
            return (
              <Link key={c.uniteId} href={`/copropriete/unites/${c.uniteId}`} style={ligneLien}>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: "block", fontWeight: 700 }}>{nomUniteDe(c.uniteId)}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[unitesParId[c.uniteId] && proprietairesDe(unitesParId[c.uniteId]), retard ? `en retard · ${c.joursRetard} j` : "pas encore échu"].filter(Boolean).join(" · ")}</span>
                </span>
                <span style={{ fontWeight: 800, color: retard ? "var(--danger)" : "var(--text)", flexShrink: 0 }}>{argent(c.solde)}</span>
              </Link>
            );
          })}
        </Panneau>

        <Panneau
          icone="outils" teinte={demandes.some((d) => d.priorite === "URGENTE") ? TEINTES.rouge : TEINTE_COPRO} titre="Demandes à traiter"
          sousTitre={demandes.length ? `${demandes.length} ouverte${s(demandes.length)}` : "Aucune demande ouverte"}
          droite={<LienPanneau href="/copropriete/entretien">Tout voir</LienPanneau>}
        >
          {demandesTriees.length === 0 ? <Vide>Aucune demande ouverte.</Vide> : demandesTriees.slice(0, 6).map((d) => (
            <Link key={d.id} href={`/copropriete/demandes/${d.id}`} style={{ ...ligneLien, alignItems: "flex-start" }}>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: "block", fontWeight: 700 }}>{d.numero} — {d.titre}</span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)", margin: "1px 0 5px" }}>{d.uniteId ? nomUniteDe(d.uniteId) : d.emplacement || "Parties communes"}{d.source === "PORTAIL" && " · 🌐 portail"}</span>
                <span style={{ display: "flex", gap: 4, flexWrap: "wrap" }}><PastilleCode liste={PRIORITES} code={d.priorite} /><PastilleCode liste={STATUTS_DEMANDE} code={d.statut} /></span>
              </span>
            </Link>
          ))}
        </Panneau>

        <Panneau
          icone="presse" teinte={TEINTES.bleu} titre="Travaux en cours" sousTitre={travaux.length ? `${travaux.length} bon${s(travaux.length)} de travail ouvert${s(travaux.length)}` : "Aucun bon de travail ouvert"}
          droite={<LienPanneau href="/copropriete/entretien?onglet=TRAVAUX">Tout voir</LienPanneau>}
        >
          {travaux.length === 0 ? <Vide>Aucun bon de travail ouvert.</Vide> : travaux.slice(0, 6).map((t) => (
            <Link key={t.id} href={`/copropriete/travaux/${t.id}`} style={ligneLien}>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: "block", fontWeight: 700 }}>{t.numero} — {t.titre}</span>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[t.fournisseur?.nom, t.datePrevue && dateLisible(t.datePrevue)].filter(Boolean).join(" · ") || "à planifier"}</span>
              </span>
              <PastilleCode liste={STATUTS_TRAVAIL} code={t.statut} />
            </Link>
          ))}
        </Panneau>

        <Panneau
          icone="calendrier" teinte={enRetard > 0 ? TEINTES.rouge : TEINTES.bleu} titre="Entretiens et inspections" sousTitre="Échus et prévus d'ici 30 jours"
          droite={<LienPanneau href="/copropriete/entretien?onglet=PREVENTIF">Calendrier</LienPanneau>}
        >
          {aVenir.length === 0 ? <Vide>Rien d'échu ni de prévu d'ici 30 jours.</Vide> : aVenir.map((e) => (
            <div key={e.id} style={{ ...ligneLien, cursor: "default" }}>
              <span style={{ minWidth: 0, flex: 1 }}>{trouver(TYPES_ENTRETIEN, e.type)?.icone} {e.titre}{e.obligatoire && " ⚖️"}</span>
              <span style={{ color: e.etat.couleur, fontWeight: 700, fontSize: 12.5, flexShrink: 0, textAlign: "right" }}>{dateLisible(e.prochaineDate)}<span style={{ display: "block", fontWeight: 600 }}>{e.etat.label}</span></span>
            </div>
          ))}
        </Panneau>

        {rue.length > 0 && (
          <Panneau
            icone="immeuble" teinte={TEINTE_COPRO} titre={rue.length > 1 ? "Mes bâtiments" : "Mon immeuble"} sousTitre={`${unites.length} unité${s(unites.length)} · ${nbCoproprietaires} copropriétaire${s(nbCoproprietaires)}`}
            droite={<LienPanneau href="/copropriete/unites?onglet=BATIMENTS">Bâtiments</LienPanneau>}
          >
            {rue.map((b) => <LigneBatiment key={b.id} batiment={b} infos={infos} duCeMois={duCeMois} demandesDe={demandesDe} />)}
          </Panneau>
        )}

        <Panneau icone="calculatrice" teinte={TEINTES.vert} titre={budget ? `Budget ${budget.annee}` : groupes.length > 1 ? "Budgets des bâtiments" : "Budget"} sousTitre={totalAnnuel > 0 ? `${argent(totalAnnuel)} par année` : "Aucun budget en vigueur"} droite={<LienPanneau href="/copropriete/finances">Charges</LienPanneau>}>
          {groupes.length > 1 ? (
            <>
              {groupes.map((g) => (
                <div key={g.batimentId || "copro"} className="ligne-info"><span>{g.nom || "Sans bâtiment"}{g.budget && <span style={{ color: "var(--text-muted)", fontSize: 12 }}> · {g.budget.annee}</span>}</span><span style={g.budget ? undefined : { color: "var(--danger)" }}>{g.budget ? argent(totalBudget(g.budget)) : "aucun budget"}</span></div>
              ))}
              <div className="ligne-info" style={{ fontWeight: 700 }}><span>Total annuel</span><span>{argent(totalAnnuel)}</span></div>
            </>
          ) : budget ? (
            <>
              <div className="ligne-info"><span>Charges courantes</span><span>{argent(budget.chargesCourantes)}</span></div>
              <div className="ligne-info"><span>Fonds de prévoyance</span><span>{argent(budget.fondsPrevoyance)}</span></div>
              {budget.fondsAutoAssurance > 0 && <div className="ligne-info"><span>Fonds d'autoassurance</span><span>{argent(budget.fondsAutoAssurance)}</span></div>}
              <div className="ligne-info" style={{ fontWeight: 700 }}><span>Total annuel</span><span>{argent(totalBudget(budget))}</span></div>
            </>
          ) : <Vide>Aucun budget en vigueur.</Vide>}
        </Panneau>

        {unites.length > 0 && <ProchaineAssemblee a={assemblees[0]} autres={assemblees.length - 1} />}

        <Panneau icone="document" teinte={TEINTES.neutre} titre="Derniers documents" sousTitre="Déposés au dossier du syndicat" droite={<LienPanneau href="/copropriete/documents">Tous</LienPanneau>}>
          {documents.length === 0 ? <Vide>Aucun document déposé.</Vide> : documents.map((d) => (
            <a key={d.id} href={`/api/copropriete/documents/${d.id}`} target="_blank" rel="noreferrer" style={ligneLien}>
              <span style={{ minWidth: 0, flex: 1 }}>{trouver(CATEGORIES_DOCUMENTS, d.categorie)?.icone} {d.titre}</span>
              <span style={{ color: "var(--text-muted)", fontSize: 12, flexShrink: 0 }}>{libelle(CATEGORIES_DOCUMENTS, d.categorie).split(" ")[0]}</span>
            </a>
          ))}
        </Panneau>

        {auto && <Automatisations auto={auto} />}
      </div>
    </div>
  );
}

const ligneLien = { display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", borderTop: "1px solid var(--border)", textDecoration: "none", color: "inherit", fontSize: 13.5 };

function LienPanneau({ href, children }) {
  return <Link href={href} style={{ fontSize: 12.5, fontWeight: 700, color: "var(--accent)", textDecoration: "none", whiteSpace: "nowrap" }}>{children}</Link>;
}

// Panneau blanc avec sa tuile d'icône (comme les tableaux de bord des autres sections)
function Panneau({ icone, teinte, titre, sousTitre, droite, children }) {
  return (
    <div style={stylePanneau}>
      <TitrePanneau icone={icone} teinte={teinte} titre={titre} sousTitre={sousTitre} droite={droite} />
      {children}
    </div>
  );
}

const dateHeure = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d));

// Prochaine assemblée des copropriétaires (Copropriété → Assemblées)
function ProchaineAssemblee({ a, autres }) {
  if (!a) {
    return (
      <Panneau icone="urne" teinte={TEINTE_COPRO} titre="Assemblées" sousTitre="Aucune assemblée prévue" droite={<LienPanneau href="/copropriete/assemblees">Préparer</LienPanneau>}>
        <Vide>L'assemblée annuelle des copropriétaires se tient dans les six mois qui suivent la fin de l'exercice financier.</Vide>
      </Panneau>
    );
  }
  const statut = trouver(STATUTS_ASSEMBLEE, a.statut);
  const quand = a.reste === 0 ? "aujourd'hui" : a.reste > 0 ? `dans ${a.reste} jour${s(a.reste)}` : `il y a ${-a.reste} jour${s(-a.reste)}`;
  return (
    <Panneau
      icone="urne" teinte={TEINTE_COPRO} titre="Prochaine assemblée" sousTitre={`${majuscule(dateAssemblee(a))} · ${quand}`}
      droite={<LienPanneau href="/copropriete/assemblees">{autres > 0 ? `+${autres} autre${s(autres)}` : "Toutes"}</LienPanneau>}
    >
      <Link href={`/copropriete/assemblees/${a.id}`} style={{ ...ligneLien, borderTop: "none", paddingTop: 2 }}>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ fontWeight: 700 }}>{a.titre}</span>
          <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{[a.lieu, a.batiment?.nom, `${a.nbPoints} point${s(a.nbPoints)} à l'ordre du jour`].filter(Boolean).join(" · ")}</span>
        </span>
        {statut && <PastilleCode liste={STATUTS_ASSEMBLEE} code={a.statut} />}
      </Link>
      {a.aFaire.map((x) => (
        <div key={x.cle} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12.5, padding: "3px 2px" }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, background: x.niveau === 0 ? "var(--danger)" : x.niveau === 1 ? "var(--avertissement)" : "var(--bleu)" }} />
          <span><strong>{x.quoi}</strong> <span style={{ color: "var(--text-muted)" }}>— {x.detail}</span></span>
        </div>
      ))}
    </Panneau>
  );
}

// État des automatisations (lib/coproprieteAuto.js)
function Automatisations({ auto }) {
  const lignes = [
    [auto.cotisationsAuto, "Cotisations générées toutes seules le 1er du mois"],
    [auto.rappelRetard && auto.courriel, `Avis de retard par courriel aux copropriétaires (${auto.joursRappel} j après l'échéance)`],
    [auto.avisGestion, "Avis aux gestionnaires dans la cloche"],
  ];
  return (
    <Panneau
      icone="reglages" teinte={TEINTES.neutre} titre="Automatisations"
      sousTitre={auto.dernier ? `Dernière vérification : ${dateHeure(auto.dernier)}` : "Une vérification par jour, entre 8 h et 18 h"}
      droite={<LienPanneau href="/copropriete/automatisations">Régler</LienPanneau>}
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

// En-tête : ciel, salutation, cotisations du mois et rue des bâtiments
function HeroCopro({ visuel, rue, infos, mois, attendu, percu, encaisse, nbUnites, nbCoproprietaires, nbDemandes, totalAnnuel }) {
  if (!visuel) return null;
  const tout = attendu > 0 && encaisse >= 0.999;
  const phrase = nbUnites === 0
    ? "Bienvenue ! Ajoute les unités de l'immeuble : elles s'allumeront ici, une fenêtre par unité."
    : tout
      ? `Toutes les cotisations de ${mois} sont encaissées. Beau travail ! 🎉`
      : attendu > 0
        ? `${majuscule(mois)} : ${argent(percu)} de cotisations encaissées sur ${argent(attendu)}`
        : `Aucune cotisation inscrite pour ${mois} pour le moment.`;
  return (
    <HeroRue
      visuel={visuel} badge="🏢 COPROPRIÉTÉ" phrase={phrase}
      jauge={attendu > 0 ? { valeur: encaisse, tout, libelle: `Cotisations de ${mois} encaissées` } : null}
      puces={nbUnites > 0 ? [
        ...(rue.length > 1 ? [`🏢 ${rue.length} bâtiments`] : []),
        `🚪 ${nbUnites} unité${s(nbUnites)}`, `👥 ${nbCoproprietaires} copropriétaire${s(nbCoproprietaires)}`,
        `🛠️ ${nbDemandes} demande${s(nbDemandes)} ouverte${s(nbDemandes)}`,
        ...(totalAnnuel > 0 ? [`💰 ${argent(totalAnnuel)} / an`] : []),
      ] : []}
      immeubles={rue} infos={infos} hrefDe={hrefBatiment} plus="/copropriete/unites?onglet=BATIMENTS"
    />
  );
}

// Fiche d'un bâtiment et son plan par étages ; les unités sans bâtiment : la liste des unités
const hrefBatiment = (b) => (b.id === "sans-batiment" ? "/copropriete/unites" : `/copropriete/batiments/${b.id}`);

// Ligne d'un bâtiment : une case par unité de la couleur de son état,
// unités à jour, demandes ouvertes et cotisations du mois (la façade est
// déjà dessinée dans la rue en tête)
function LigneBatiment({ batiment: b, infos, duCeMois, demandesDe }) {
  const unites = b.logements.filter((u) => u.type === "LOGEMENT" || u.type === "COMMERCIAL");
  const aJour = unites.filter((u) => infos[u.id]?.etat !== "RETARD").length;
  const cotisations = b.logements.reduce((t, u) => t + (duCeMois[u.id] || 0), 0);
  const demandes = b.logements.reduce((t, u) => t + (demandesDe[u.id] || 0), 0);
  return (
    <Link href={hrefBatiment(b)} style={{ ...ligneLien, alignItems: "flex-start" }}>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontWeight: 700 }}>{b.nom}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)", margin: "1px 0 6px" }}>{[b.adresse, `${aJour} / ${unites.length} à jour`, demandes ? `🛠️ ${demandes}` : null].filter(Boolean).join(" · ")}</span>
        {unites.length > 0 && (
          <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }} aria-label="État des unités">
            {unites.map((u) => <CarreEtat key={u.id} etat={infos[u.id]?.etat || "SANS"} titre={infos[u.id]?.texte} taille={12} />)}
          </span>
        )}
      </span>
      <span style={{ fontWeight: 800, fontSize: 14, flexShrink: 0, textAlign: "right" }}>{argent(cotisations)}<span style={{ display: "block", fontWeight: 500, fontSize: 11.5, color: "var(--text-muted)" }}>ce mois</span></span>
    </Link>
  );
}
