import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { pageAccueil } from "@/lib/accueil";
import { prisma } from "@/lib/prisma";
import { dateCourte, dateHeure } from "@/lib/datesCourtes";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { liensReglages } from "@/lib/menuReglages";
import { heureCourte } from "@/lib/notificationsVisuel";
import { libelleJour } from "@/lib/regroupementDates";
import { heuresMinutes } from "@/lib/reglagesVisuel";
import { dateAujourdhuiQuebec, limitesJourQuebec, dateQuebecStr } from "@/lib/temps";
import CarteBarres from "../../../../components/CarteBarres";
import EnTete from "../../../../components/EnTete";
import { Page, Rang, RienIci, Tuiles } from "../../../../components/CadrePage";
import { Champ, Section } from "../../../../components/PiecesPage";
import { Parts } from "../../../../components/TableauPage";
import { Avatar, Icone } from "../../../../components/StyleSection";

// Les heures pointées sur les tâches internes. Consultation seulement : ces
// poinçons ne créent ni écriture comptable ni facture. Coût = heures × coût
// horaire du garage. Un poinçon ajusté dans Productivité montre ses heures
// d'origine.

const DATE_VALIDE = /^\d{4}-\d{2}-\d{2}$/, AMBRE = "#b7791f", BLEU = "#2563a8", ROUGE = "#c0392b", VERT = "#2f8f4f", ADRESSE = "/gerant/parametres/taches-internes/historique";

export default async function HistoriqueTachesInternes(props) {
  const q = (await props.searchParams) || {};
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "parametres"))) redirect(await pageAccueil(session));

  const aujourdhui = dateAujourdhuiQuebec();
  const debut = DATE_VALIDE.test(q.debut || "") ? q.debut : `${aujourdhui.slice(0, 7)}-01`, fin = DATE_VALIDE.test(q.fin || "") ? q.fin : aujourdhui;
  const tacheId = q.tache || "", employeId = q.employe || "";
  const [taches, entrees, parametreCout, employes, liens] = await Promise.all([
    prisma.tacheInterne.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }] }),
    prisma.entreeTempsInterne.findMany({
      where: { debut: { gte: limitesJourQuebec(debut).debut, lte: limitesJourQuebec(fin).fin }, ...(tacheId && { tacheInterneId: tacheId }), ...(employeId && { employeId }) },
      include: { employe: { select: { id: true, nom: true } }, tacheInterne: { select: { id: true, nom: true } } },
      orderBy: { debut: "desc" },
    }),
    prisma.parametre.findUnique({ where: { cle: "cout_horaire_mecanicien" } }),
    // Ceux qui ont déjà pointé une tâche interne, même désactivés depuis
    prisma.user.findMany({ where: { entreesTempsInternes: { some: {} } }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
    liensReglages(session),
  ]);
  const taux = Number(parametreCout?.valeur || 95), cout = (h) => argent(h * taux), maintenant = new Date();
  const duree = (a, b) => (new Date(b || maintenant) - new Date(a)) / 3600000;
  const lignes = entrees.map((e) => ({ ...e, heures: duree(e.debut, e.fin), jour: dateQuebecStr(new Date(e.debut)) }));
  const total = lignes.reduce((s, l) => s + l.heures, 0);
  const totaux = (cle) => {
    const compte = new Map();
    for (const l of lignes) { const t = compte.get(l[cle].id) || { ...l[cle], heures: 0 }; t.heures += l.heures; compte.set(t.id, t); }
    return [...compte.values()].sort((a, b) => b.heures - a.heures);
  };
  const parTache = totaux("tacheInterne"), parEmploye = totaux("employe"), jours = [...new Set(lignes.map((l) => l.jour))], enCours = lignes.filter((l) => !l.fin).length;
  const avec = (x) => `${ADRESSE}?${new URLSearchParams(Object.entries({ debut, fin, tache: tacheId, employe: employeId, ...x }).filter(([, v]) => v))}`;
  const periode = debut === fin ? `le ${dateCourte(debut)}` : `du ${dateCourte(debut)} au ${dateCourte(fin)}`;
  const note = (l) => [l.ajouteLe && `Ajouté à la main${l.ajoutePar ? ` par ${l.ajoutePar}` : ""} le ${dateHeure(l.ajouteLe)}`, l.modifieLe && `Ajusté${l.modifiePar ? ` par ${l.modifiePar}` : ""} le ${dateHeure(l.modifieLe)} ; à l'origine, ${heureCourte(l.debutOriginal)} à ${l.finOriginal ? heureCourte(l.finOriginal) : "en cours"}`].filter(Boolean).join(". ");
  const papiers = parTache.slice(0, 3).map((t) => ({ id: t.id, genre: "planchette", href: avec({ tache: t.id }), entete: "Interne", nom: t.nom, detail: `${Math.round((t.heures / total) * 100)} % du temps`, montant: heuresMinutes(t.heures), texte: `${t.nom} : ${heuresMinutes(t.heures)}` }));
  const liste = (titre, icone, items, cle, choisi) => !choisi && items.length > 0 && (
    <Section icone={icone} titre={titre}><Parts lignes={items.map((t) => ({ cle: t.id, href: avec({ [cle]: t.id }), nom: t.nom, valeur: heuresMinutes(t.heures), note: cout(t.heures), part: t.heures / items[0].heures }))} /></Section>
  );

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <Page bandeau={{ decor: "bons", titre: "Tâches internes", phrase: total ? `${heuresMinutes(total)} à l'interne ${periode}${parTache[1] ? `, surtout « ${parTache[0].nom} »` : ""}. Ces heures sont payées, jamais facturées.` : `Aucun poinçon à l'interne ${periode}.`, papiers }}
        boutons={<Link className="bouton-bandeau" href="/gerant/parametres#taches"><Icone nom="reglages" taille={17} /><span>Les tâches</span></Link>}
        menu={<Tuiles nom="Configuration" actif={ADRESSE} liens={liens} />}
        cartes={<>
          <CarteBarres icone="horloge" teinte={BLEU} titre="Heures" valeur={total ? heuresMinutes(total) : "0 h"} note={periode} barres={[]} />
          <CarteBarres icone="monnaie" teinte={ROUGE} titre="Coût" valeur={cout(total)} note={`à ${argent(taux)} l'heure`} barres={[]} />
          <CarteBarres icone="outils" teinte={AMBRE} titre="Poinçons" valeur={lignes.length} note={enCours ? `${enCours} en cours` : `en ${pluriel(jours.length, "journée")}`} barres={[]} />
          <CarteBarres icone="utilisateurs" teinte={VERT} titre="Employés" valeur={parEmploye.length} note={parEmploye[0] ? `${parEmploye[0].nom} en premier` : "personne"} barres={[]} />
        </>}>
        <div className="cadre-deux">
          <section className="factures-liste bons-liste" aria-label="Poinçons">
            {jours.map((jour) => {
              const duJour = lignes.filter((l) => l.jour === jour);
              return (
                <div key={jour}>
                  <h3 className="jour-liste">{libelleJour(jour, aujourdhui)}<span>{heuresMinutes(duJour.reduce((s, l) => s + l.heures, 0))}</span></h3>
                  {duJour.map((l) => <Rang key={l.id} image={<Avatar nom={l.employe.nom} taille={38} />} titre={l.employe.nom} sous={<>{l.tacheInterne.nom}{note(l) && <> · {note(l)}</>}</>} etat={!l.fin && "En cours"} etatCouleur={VERT} montant={heuresMinutes(l.heures)} montantSous={`${heureCourte(l.debut)} à ${l.fin ? heureCourte(l.fin) : "…"}`} />)}
                </div>
              );
            })}
            {!lignes.length && <RienIci icone="horloge">Aucun poinçon pour ces choix.</RienIci>}
          </section>
          <div>
            <Section icone="loupe" titre="Choisir">
              <form method="get" key={JSON.stringify(q)}>
                <div className="abo-champs deux">
                  <Champ label="Du"><input className="champ" type="date" name="debut" max="9999-12-31" defaultValue={debut} /></Champ>
                  <Champ label="Au"><input className="champ" type="date" name="fin" max="9999-12-31" defaultValue={fin} /></Champ>
                  <Champ label="Tâche" large><select className="champ" name="tache" defaultValue={tacheId}><option value="">Toutes</option>{taches.map((t) => <option key={t.id} value={t.id}>{t.nom}{t.actif ? "" : " (retirée)"}</option>)}</select></Champ>
                  <Champ label="Employé" large><select className="champ" name="employe" defaultValue={employeId}><option value="">Tous</option>{employes.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></Champ>
                </div>
                <div className="bon-boutons"><button type="submit" className="bon-bouton plein">Afficher</button>{(tacheId || employeId || q.debut || q.fin) && <Link className="bon-bouton" href={ADRESSE}>Ce mois-ci, tout</Link>}</div>
              </form>
            </Section>
            {liste("Par tâche", "outils", parTache, "tache", tacheId)}
            {liste("Par employé", "utilisateurs", parEmploye, "employe", employeId)}
            <p className="abo-pied">Pour corriger un poinçon : <Link href="/gerant/rapports">Productivité</Link>.</p>
          </div>
        </div>
      </Page>
    </div>
  );
}
