import { obtenirSession, estGerantOuDev, aAccesSection } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import EnTete from "../components/EnTete";
import TachePoincon from "./TachePoincon";
import TachePhoto from "./TachePhoto";
import SectionTachesInternes from "./SectionTachesInternes";
import MonQuart from "./MonQuart";
import { quartsActif, etatQuart, fermerQuartsOublies } from "@/lib/quarts";
import { dateQuebecStr } from "@/lib/temps";
import { STATUTS_ACTIFS } from "@/lib/statutsEnvoi";
import { jobsDeplacementActif } from "@/lib/envois";
import { CLIENT } from "@/lib/client";
import { bonEstAVenir, dateBon, regrouperParJour, heureQuebec, dateCourteQuebec, libelleJour, cleJourQuebec } from "@/lib/regroupementDates";
import { TACHES_SEULEMENT } from "@/lib/piecesSoumission";
import { libelleVehicule } from "@/lib/vehicules";
import HeroAtelier from "../components/HeroAtelier";
import HeroRue from "../components/HeroRue";
import SceneDeclinaison from "../components/SceneDeclinaison";
import { VARIANTE_SECTEUR } from "../components/BandeauSection";
import { obtenirInfosEntreprise } from "@/lib/config";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { Icone, TEINTES, CarteLien, Pastille, TitreGroupe, TitrePanneau, stylePanneau, Avatar } from "../components/StyleSection";
import { ORDRE_TACHES } from "@/lib/ordreTaches";
import { inspectionActive } from "@/lib/inspections";

const VIOLET = "#9A7FC7"; // bons à venir (planifiés plus tard)

function dureeHeures(debutISO, finISO) {
  return (new Date(finISO) - new Date(debutISO)) / 3600000;
}
function fmtHeures(h) {
  const heures = Math.floor(h);
  const min = Math.round((h - heures) * 60);
  return `${heures}h${String(min).padStart(2, "0")}`;
}

export default async function EspaceMecanicien() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  const estGerant = estGerantOuDev(session);
  if (!(await aAccesSection(session, "horodateur"))) {
    // MECANICIEN était auparavant toujours autorisé ici sans exception —
    // s'il n'a plus cette section (décochée dans Rôles et accès), on ne
    // peut plus le renvoyer vers /mecanicien (boucle infinie).
    redirect(session.role === "MECANICIEN" ? "/login" : `/${session.role.toLowerCase()}`);
  }

  // Tous les mécaniciens voient tous les bons non terminés — n'importe qui
  // peut travailler sur n'importe quel bon, dépendant de la tâche.
  // (bons, tâches internes et module lus en parallèle)
  const [bons, tachesInternes, moduleDeplacement, moduleInspection] = await Promise.all([prisma.bonTravail.findMany({
    // Facture comptoir (lib/comptoir.js) : rien à faire pour l'atelier
    where: { statut: { not: "TERMINE" }, comptoir: false },
    include: {
      client: true,
      vehicule: true,
      problemes: {
        where: TACHES_SEULEMENT, orderBy: ORDRE_TACHES,
        include: {
          entreesTemps: { include: { employe: true } }, _count: { select: { photos: true } },
          // Inspection donnée en tâche (lib/inspections.js) : à ouvrir d'ici
          inspection: { select: { id: true, statut: true, points: { select: { etat: true } } } },
        },
      },
    },
    orderBy: { creeLe: "desc" },
  }), prisma.tacheInterne.findMany({
    where: { actif: true },
    include: { entreesTemps: { include: { employe: true } } },
    orderBy: { creeLe: "asc" },
  }), jobsDeplacementActif(), inspectionActive()]);
  // Module Inspection désactivé : les tâches restent, sans lien vers l'inspection
  if (!moduleInspection) for (const b of bons) for (const pr of b.problemes) pr.inspection = null;

  // Les bons planifiés pour un jour à venir sont affichés à part, sous leur
  // journée — ils rejoignent les bons actifs le jour venu.
  const bonsActifs = bons.filter((b) => !bonEstAVenir(b));
  const groupesAVenir = regrouperParJour(bons.filter((b) => bonEstAVenir(b)), dateBon);
  const nbAVenir = bons.length - bonsActifs.length;

  const poinconsActifs = bons.flatMap((b) =>
    b.problemes.flatMap((pr) =>
      pr.entreesTemps.filter((t) => !t.fin).map((t) => ({ ...t, bon: b, tache: pr }))
    )
  );

  const poinconsInternesActifs = tachesInternes.flatMap((t) =>
    t.entreesTemps.filter((e) => !e.fin).map((e) => ({ ...e, tacheInterne: t }))
  );

  const [nbMesTaches, nbAbonnements] = moduleDeplacement
    ? await Promise.all([
        prisma.envoiBon.count({ where: { employeId: session.id, statut: { in: STATUTS_ACTIFS } } }),
        prisma.abonnementPush.count({ where: { employeId: session.id } }),
      ])
    : [0, 0];

  // Pointage de quart (module) : mon quart en cours — pas pour le
  // développeur, qui n'a pas de fiche d'employé
  let monQuart = null;
  if (session.id && session.role !== "DEVELOPPEUR" && (await quartsActif())) {
    await fermerQuartsOublies(session.id);
    const { travail, coupure } = await etatQuart(session.id);
    // Un quart resté ouvert d'un autre jour ne compte pas comme celui d'aujourd'hui
    const duJour = travail && dateQuebecStr(travail.debut) === dateQuebecStr(new Date()) ? travail : null;
    monQuart = {
      travail: duJour && { debut: duJour.debut.toISOString() },
      coupure: duJour && coupure ? { type: coupure.type, debut: coupure.debut.toISOString() } : null,
    };
  }

  const mesChronos = poinconsActifs.filter((t) => t.employeId === session.id).length + poinconsInternesActifs.filter((t) => t.employeId === session.id).length;
  const nbEquipe = poinconsActifs.length + poinconsInternesActifs.length;

  // L'atelier illustré en tête (comme la Vue d'ensemble) : les bons actifs,
  // chacun monté sur le pont quand un chrono y est en marche
  const enChrono = {};
  for (const t of poinconsActifs) (enChrono[t.bon.id] ||= []).includes(t.employe.nom) || enChrono[t.bon.id].push(t.employe.nom);
  const atelier = {
    bons: bonsActifs.map((b) => ({
      id: b.id, numero: b.numero, statut: b.statut, pretLe: b.pretLe,
      vehicule: b.vehicule && { id: b.vehicule.id, marque: b.vehicule.marque, modele: b.vehicule.modele, annee: b.vehicule.annee },
      client: { nom: b.client.nom },
    })),
    enChrono,
    nomEntreprise: (await obtenirInfosEntreprise()).nomEntreprise,
    aVendre: [],
  };
  // Installation sans atelier (ex. la Ferme, sections du garage retirées) :
  // l'horodateur sert aux quarts et aux tâches internes — en tête, la scène
  // de la déclinaison, et ni bons de travail ni bons à venir
  const sansAtelier = (CLIENT.sectionsRetirees || []).includes("operations");
  const visuel = momentQuebec();
  const puce = { display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.22)", whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 700, textShadow: "none" };

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <div className="conteneur-page">
        {(() => {
          const chronos = (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                <span style={{ ...puce, background: (estGerant ? nbEquipe : mesChronos) > 0 ? "rgba(63,174,90,0.55)" : puce.background }}>
                  ⏱️ {estGerant ? `${nbEquipe} poinçonné${nbEquipe > 1 ? "s" : ""} en ce moment` : `${mesChronos} chrono${mesChronos > 1 ? "s" : ""} à moi en marche`}
                </span>
                {!sansAtelier && nbAVenir > 0 && <span style={puce}>📅 {nbAVenir} à venir</span>}
              </div>
              {!sansAtelier && (
                <p style={{ margin: "8px 0 0", fontSize: 12.5, color: "rgba(255,255,255,0.85)" }}>
                  {estGerant ? "Tous les poinçons actifs de l'équipe, par tâche." : "Poinçonne par tâche précise : tu peux avoir plusieurs tâches actives en même temps."}
                </p>
              )}
            </>
          );
          if (!sansAtelier) return <HeroAtelier nomUtilisateur={session.nom} atelier={atelier} vr={CLIENT.typeVehicules === "vr"} visuel={visuel}>{chronos}</HeroAtelier>;
          return (
            <>
              <HeroRue
                visuel={{ ...visuel, prenom: (session.nom || "").trim().split(/\s+/)[0] }} badge="⏱️ HORODATEUR"
                phrase={estGerant ? "Qui est au travail, en ce moment." : "Pointe ton quart et tes tâches de la journée."}
                scene={<SceneDeclinaison variante={VARIANTE_SECTEUR} moment={visuel.moment} saison={visuel.saison} mois={visuel.mois} nomEntreprise={atelier.nomEntreprise} hauteurMax={230} cle="horodateur" />}
              >
                {chronos}
              </HeroRue>
              <div style={{ height: 14 }} />
            </>
          );
        })()}

        {(nbMesTaches > 0 || (moduleDeplacement && nbAbonnements === 0)) && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
            {nbMesTaches > 0 && (
              <CarteLien
                href="/mes-taches" icone="presse" teinte={TEINTES.ambre}
                label={`${nbMesTaches} tâche${nbMesTaches > 1 ? "s" : ""} t'${nbMesTaches > 1 ? "ont" : "a"} été envoyée${nbMesTaches > 1 ? "s" : ""}`}
                detail="Voir mes tâches"
              />
            )}
            {moduleDeplacement && nbAbonnements === 0 && (
              <CarteLien href="/mes-taches" icone="cloche" teinte={TEINTES.bleu} label="Active les notifications" detail="Pour être averti quand un bon t'est envoyé" />
            )}
          </div>
        )}

        {monQuart && <MonQuart travail={monQuart.travail} coupure={monQuart.coupure} nbChronos={mesChronos} />}

        <div style={{ height: 8 }} />

        {estGerant && (
          <div style={stylePanneau}>
            <TitrePanneau
              icone="horloge" teinte={TEINTES.vert} titre="Poinçons actifs"
              sousTitre={nbEquipe === 0 ? "Personne n'est poinçonné actuellement." : "Qui travaille sur quoi, en ce moment."}
              droite={<Pastille couleur="var(--success)" fond="var(--success-fond)">{nbEquipe}</Pastille>}
            />
            {[...poinconsActifs.map((t) => ({ id: t.id, nom: t.employe.nom, detail: `Bon #${t.bon.numero} — ${t.tache.description}`, interne: false })),
              ...poinconsInternesActifs.map((t) => ({ id: t.id, nom: t.employe.nom, detail: sansAtelier ? t.tacheInterne.nom : `${t.tacheInterne.nom} (interne)`, interne: true }))].map((t, i) => (
              <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 2px", borderTop: i === 0 ? "none" : "1px solid var(--border)" }}>
                <Avatar nom={t.nom} taille={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{t.nom}</div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.detail}</div>
                </div>
                <Pastille couleur="var(--success)" fond="var(--success-fond)">{t.interne && !sansAtelier ? "Interne" : "En cours"}</Pastille>
              </div>
            ))}
          </div>
        )}

        <SectionTachesInternes taches={tachesInternes} monId={session.id} />

        {!sansAtelier && <>
        <TitreGroupe couleur="var(--marque)" droite={<Pastille couleur="var(--marque)" fond="color-mix(in srgb, var(--marque) 15%, transparent)">{bonsActifs.length}</Pastille>}>Bons de travail actifs</TitreGroupe>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
          {bonsActifs.map((b) => (
            <CarteBon key={b.id} b={b}>
              {CLIENT.horodateurBonsReplies ? <BonReplie b={b} monId={session.id} /> : <TachesBon b={b} monId={session.id} />}
            </CarteBon>
          ))}
          {bonsActifs.length === 0 && <p style={{ ...stylePanneau, color: "var(--text-muted)", fontSize: 13.5, textAlign: "center" }}>Aucun bon actif en ce moment.</p>}
        </div>

        {nbAVenir > 0 && (
          <div style={{ marginBottom: 24 }}>
            <TitreGroupe couleur={VIOLET} droite={<Pastille couleur={VIOLET} fond="rgba(154,127,199,0.15)">{nbAVenir}</Pastille>}>À venir</TitreGroupe>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {groupesAVenir.map((g) => (
                <div key={g.cle} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: VIOLET }}>{g.libelle}</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>({g.elements.length})</span>
                    <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
                  </div>
                  {g.elements.map((b) => (
                    <CarteBon key={b.id} b={b} couleur={VIOLET}>
                      {CLIENT.horodateurBonsReplies ? <ResumeTaches b={b} /> : (
                        <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--text-muted)" }}>
                          {b.problemes.map((pr) => <li key={pr.id}>{pr.description}</li>)}
                        </ul>
                      )}
                      {/* Le véhicule arrive d'avance : on peut poinçonner quand même,
                          ce qui fait passer le bon « En cours ». */}
                      <details style={{ marginTop: 10 }}>
                        <summary style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)", cursor: "pointer" }}>Commencer maintenant</summary>
                        <TachesBon b={b} monId={session.id} />
                      </details>
                    </CarteBon>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        </>}
      </div>
    </div>
  );
}

// Carte d'un bon : bande de couleur à gauche, en-tête, puis le contenu
function CarteBon({ b, couleur = "var(--marque)", children }) {
  // Un chrono en marche sur le bon : bande verte et halo
  const enMarche = b.problemes.some((pr) => pr.entreesTemps.some((t) => !t.fin));
  return (
    <div style={{ position: "relative", overflow: "hidden", background: "var(--surface)", border: `1px solid ${enMarche ? "var(--success)" : "var(--border)"}`, borderRadius: 16, padding: "14px 14px 14px 20px", boxShadow: enMarche ? "0 6px 18px rgba(63,174,90,0.18)" : "0 2px 6px rgba(0,0,0,0.04)" }}>
      <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: enMarche ? "var(--success)" : couleur }} />
      <EnTeteBon b={b} />
      {children}
    </div>
  );
}

function EnTeteBon({ b }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>Bon #{b.numero}</span>
          {b.datePrevue && (
            <Pastille couleur={TEINTES.bleu.couleur} fond={TEINTES.bleu.fond}>{libelleJour(cleJourQuebec(b.datePrevue))} à {heureQuebec(b.datePrevue)}</Pastille>
          )}
        </div>
        {/* Véhicule à côté du nom — année, marque, modèle, version seulement
            (pas de NIV ni de plaque) */}
        <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
          {b.client.nom}
          {libelleVehicule(b.vehicule) && <span style={{ fontWeight: 400, color: "var(--text-muted)" }}> · {libelleVehicule(b.vehicule)}</span>}
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Créé le {dateCourteQuebec(b.creeLe)}</div>
      </div>
      <Link href={`/bons/${b.id}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12.5, fontWeight: 700, color: "var(--marque)", textDecoration: "none", whiteSpace: "nowrap" }}>
        Fiche <Icone nom="chevron" taille={14} couleur="var(--marque)" />
      </Link>
    </div>
  );
}

const TACHES_RESUME = 3;

// Profil horodateurBonsReplies : les premières tâches, une ligne chacune,
// pour que chaque carte garde à peu près la même hauteur
function ResumeTaches({ b }) {
  const reste = b.problemes.length - TACHES_RESUME;
  return (
    <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: "var(--text-muted)" }}>
      {b.problemes.slice(0, TACHES_RESUME).map((pr) => (
        <li key={pr.id} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pr.description}</li>
      ))}
      {reste > 0 && <li style={{ listStyle: "none", fontStyle: "italic" }}>… et {reste} autre{reste > 1 ? "s" : ""} tâche{reste > 1 ? "s" : ""}</li>}
    </ul>
  );
}

// Bon actif replié : résumé, mon chrono en cours (avec « Arrêter ») et ceux
// des autres, puis toutes les tâches et leurs chronos sur demande
function BonReplie({ b, monId }) {
  const enCours = b.problemes.flatMap((pr) => pr.entreesTemps.filter((t) => !t.fin).map((t) => ({ ...t, tache: pr })));
  const mien = enCours.find((t) => t.employeId === monId);
  const autres = enCours.length - (mien ? 1 : 0);
  return (
    <>
      <ResumeTaches b={b} />
      {enCours.length > 0 && (
        <div style={{ fontSize: 12.5, color: "var(--success)", fontWeight: 600, marginTop: 8 }}>
          {mien && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--success-fond)", border: "1px solid var(--success)", borderRadius: 12, padding: "8px 10px", marginBottom: 6, color: "var(--text)" }}>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 700 }}>{mien.tache.description}</span>
              <TachePoincon problemeId={mien.problemeId} actif debut={mien.debut} />
            </div>
          )}
          {mien?.tache.inspection && <BoutonInspection bonId={b.id} inspection={mien.tache.inspection} />}
          {autres > 0 && <div>● {autres} autre{autres > 1 ? "s" : ""} chrono{autres > 1 ? "s" : ""} en cours</div>}
        </div>
      )}
      <details style={{ marginTop: 10 }}>
        <summary style={{ fontSize: 13, fontWeight: 700, color: "var(--accent-ombre)", cursor: "pointer" }}>
          {b.problemes.length > 1 ? `Les ${b.problemes.length} tâches et leurs chronos` : "La tâche et ses chronos"}
        </summary>
        <TachesBon b={b} monId={monId} />
      </details>
    </>
  );
}

function TachesBon({ b, monId }) {
  return (
    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
      {b.problemes.map((pr, idxTache) => {
        const monEntree = pr.entreesTemps.find((t) => t.employeId === monId && !t.fin);
        const finies = pr.entreesTemps.filter((t) => t.employeId === monId && t.fin);
        const totalFini = finies.reduce((s, t) => s + dureeHeures(t.debut, t.fin), 0);
        return (
          <div key={pr.id} style={{ background: monEntree ? "var(--success-fond)" : "var(--bg)", border: `1px solid ${monEntree ? "var(--success)" : "var(--border)"}`, borderRadius: 12, padding: 12 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <span style={{ width: 26, height: 26, borderRadius: 8, flexShrink: 0, background: TEINTES.ambre.fond, color: TEINTES.ambre.couleur, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>{idxTache + 1}</span>
              <span style={{ fontSize: 14, fontWeight: 600, paddingTop: 3 }}>{pr.description}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
                {totalFini > 0 ? `Ton temps : ${fmtHeures(totalFini)}` : "Non commencé"}
              </span>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 6, marginLeft: "auto" }}>
                <TachePhoto bonId={b.id} problemeId={pr.id} nbPhotos={pr._count.photos} />
                <TachePoincon problemeId={pr.id} actif={!!monEntree} debut={monEntree?.debut} />
              </div>
            </div>
            {pr.inspection && <BoutonInspection bonId={b.id} inspection={pr.inspection} />}
          </div>
        );
      })}
    </div>
  );
}

// Tâche qui porte une inspection (donnée en tâche sur le bon) : l'ouvrir pour
// cocher les points ; le chrono se part sur la tâche, ici ou dans l'inspection
function BoutonInspection({ bonId, inspection }) {
  const total = inspection.points.length;
  const faits = inspection.points.filter((p) => p.etat).length;
  const terminee = inspection.statut === "TERMINEE";
  return (
    <Link
      href={`/bons/${bonId}/inspection/${inspection.id}?retour=horodateur`}
      style={{
        display: "flex", alignItems: "center", gap: 10, marginTop: 8, padding: "10px 12px", borderRadius: 12, textDecoration: "none", color: "var(--text)",
        border: `1px solid ${terminee ? "var(--success)" : "var(--bleu)"}`, background: terminee ? "var(--success-fond)" : "var(--surface)",
      }}
    >
      <span style={{ fontSize: 20 }}>📋</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{terminee ? "Inspection terminée" : faits ? "Continuer l'inspection" : "Ouvrir l'inspection"}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-muted)" }}>{faits} / {total} points vérifiés</span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 800, color: terminee ? "var(--success)" : "var(--bleu)" }}>→</span>
    </Link>
  );
}
