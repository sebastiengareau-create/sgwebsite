"use client";

// Banque : les transactions du relevé à relier aux livres. L'appli propose
// l'écriture du même montant, ou le même poste que la dernière fois ; on
// accepte, on choisit autre chose ou on ignore. En bas, les fichiers importés et
// ce que l'appli a retenu.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { propositionBanque, rond, texteEcriture } from "@/lib/comptaVisuel";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";
import { ChampRecherche } from "../../../components/BarreListe";
import CarteBarres from "../../../components/CarteBarres";
import { Liste, Rang, RienIci, Suite, clic } from "../../../components/CadrePage";
import Panneau from "../../../components/PanneauApercu";
import { Icone, Link, Section, dateCourte, dateHeure, envoyer, useAgir } from "../../../components/PiecesPage";
import PageCompta from "../PageCompta";
import Importation from "./Importation";
import { PanneauAjouter, PanneauTransfert, PanneauTrouver, accepterSuggestion, formaterMontant } from "./PanneauxTransaction";

const VERT = "#2f8f4f", ROUGE = "#c0392b", AMBRE = "#b7791f", BLEU = "#2563a8", GRIS = "#7a828e", C = "/gerant/comptabilite", T = "/api/comptabilite/transactions-bancaires", PAR = 50;
const CREE = { DEPENSE: "Dépense ajoutée", ECRITURE: "Écriture ajoutée", PAIEMENT_DEPENSE: "Facture payée", PAIEMENT_FACTURE: "Facture encaissée" };
const GESTES = { ...CREE, ASSOCIEE: "Reliée", EXCLUE: "Ignorée", ANNULEE: "Remise à classer", DETACHEE: "Remise à classer : son écriture a été supprimée" };
const nomDe = (t) => t.description.replace(/\s+/g, " ").trim();

export default function TransactionsBancairesClient({ comptesTresorerie, compte, aExaminer, examinees, exclues, nbExaminees, totalDoublons, imports, regles, ongletDepart, ...classer }) {
  const router = useRouter();
  const [vue, setVue] = useState(ongletDepart === "examinees" ? "classees" : "aClasser");
  const [recherche, setRecherche] = useState("");
  const [choix, setChoix] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [nb, setNb] = useState(PAR);
  const [importer, setImporter] = useState(!imports.length);
  const outils = useAgir(), { agir, occupe, message, setMessage } = outils;
  const haut = useRef(null), demande = useRef(false);
  useEffect(() => { if (importer && demande.current) haut.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [importer]);

  const sures = aExaminer.filter((t) => t.suggestion?.certitude === "SURE"), apprises = aExaminer.filter((t) => t.suggestion?.type === "REGLE"), reconnues = aExaminer.filter((t) => t.suggestion);
  const VUES = { aClasser: aExaminer, reconnues, classees: examinees, ignorees: exclues }, mots = motsRecherche(recherche);
  const liste = VUES[vue].filter((t) => !mots.length || correspondRecherche(mots, t.description, t.reference, t.date, String(Math.abs(t.montant)), argent(Math.abs(t.montant)))), affiche = liste.find((t) => t.id === choix) || liste[0];
  const changerVue = (v) => { setVue(v); setChoix(null); setOuvert(false); setNb(PAR); };
  const ouvrir = (id) => { setChoix(id); setOuvert(true); setMessage(null); };
  const montrer = (t) => { setRecherche(""); setVue("aClasser"); ouvrir(t.id); };

  // Confirme d'un coup celles qui sont sûres ou déjà classées une fois ; les
  // « à vérifier » se confirment une à une
  const toutAccepter = (l, question) => window.confirm(question) && agir("tout", () => envoyer(`${T}/associer-tout`, "POST", { suggestions: l.map((t) => ({ transactionId: t.id, ...t.suggestion })) }), (d) => `${pluriel(d.acceptees, "transaction classée", "transactions classées")}.${d.erreurs.length ? ` ${d.erreurs.length} à voir : ${d.erreurs[0]}` : ""}`);

  const papiers = aExaminer.slice(0, 3).map((t) => ({ id: t.id, href: "#transactions", entete: "Relevé", numero: dateCourte(t.date).replace(/ \d{4}$/, ""), nom: nomDe(t), montant: `${t.montant < 0 ? "−" : "+"}${rond(Math.abs(t.montant))}`, tampon: t.suggestion ? "Reconnue" : "À classer", couleur: t.suggestion ? "#1f7a3d" : "#8a5a10", texte: `${nomDe(t)}, ${formaterMontant(t.montant)}`, onClick: clic(() => montrer(t)) }));
  const ecart = compte.soldeReleve === null ? null : compte.soldeReleve - compte.soldeLivres;
  return (
    <PageCompta actif="transactions-bancaires" message={message}
      bandeau={{ decor: "releves", titre: compte.nom, phrase: aExaminer.length ? `${pluriel(aExaminer.length, "transaction")} à classer${reconnues.length ? `, dont ${reconnues.length} déjà reconnue${reconnues.length > 1 ? "s" : ""}` : ""}.` : imports.length ? "Tout est classé. Il reste à concilier avec ton relevé." : "Importe le fichier de ta banque : l'appli reconnaît ce qui est déjà dans tes livres.", papiers }}
      boutons={<>
        <button type="button" className="bouton-bandeau" onClick={() => { demande.current = true; setImporter(true); }}><Icone nom="document" taille={17} /><span>Importer le relevé</span></button>
        <Link className="bouton-bandeau second" href={`${C}/rapprochement?compte=${compte.id}`}><Icone nom="crochet" taille={17} /><span>Concilier</span></Link>
      </>}
      cartes={<>
        <CarteBarres icone="echange" teinte={aExaminer.length ? ROUGE : VERT} titre="À classer" valeur={aExaminer.length} note={`${nbExaminees} déjà classées`} actif={vue === "aClasser"} onClick={() => changerVue("aClasser")} barres={[]} />
        <CarteBarres icone="crochet" teinte={VERT} titre="Reconnues" valeur={reconnues.length} note="un clic pour accepter" actif={vue === "reconnues"} onClick={() => changerVue("reconnues")} barres={[]} />
        <CarteBarres icone="banque" teinte={BLEU} titre={compte.categorie === "CARTE_CREDIT" ? "Dû selon la banque" : "Selon la banque"} valeur={compte.soldeReleve === null ? "À venir" : argent(compte.soldeReleve)} note={compte.soldeReleveLe ? `au ${dateCourte(compte.soldeReleveLe)}` : "avec un fichier OFX"} barres={[]} />
        <CarteBarres icone="livre" teinte={AMBRE} titre="Selon tes livres" valeur={argent(compte.soldeLivres)} note={ecart !== null && Math.abs(ecart) >= 0.01 ? `écart de ${argent(Math.abs(ecart))}` : compte.compteGl.replace(" · ", ", ")} barres={[]} />
      </>}>
      <div ref={haut}>{importer && <Importation compte={compte} onFermer={() => setImporter(false)} onFini={(texte) => { setImporter(false); changerVue("aClasser"); setMessage({ texte }); }} />}</div>
      {aExaminer.length > 0 && (sures.length > 1 || apprises.length > 1) && (
        <div className="bon-boutons cpt-tout">
          {sures.length > 1 && <button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={() => toutAccepter(sures, `Relier ces ${sures.length} transactions à leur écriture ?`)}><Icone nom="crochet" taille={16} />{occupe === "tout" ? "Un instant…" : `Accepter les ${sures.length} déjà aux livres`}</button>}
          {apprises.length > 1 && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => toutAccepter(apprises, `Classer ces ${apprises.length} transactions comme la dernière fois ? Une dépense ou une écriture s'ajoute pour chacune.`)}>Classer les {apprises.length} comme la dernière fois</button>}
        </div>
      )}
      <div id="transactions" className="adm-ancre">
        <Liste nom="Transactions" vue={vue} onVue={changerVue} vues={[["aClasser", "À classer", aExaminer.length], ["reconnues", "Reconnues", reconnues.length], ["classees", "Classées", nbExaminees], ["ignorees", "Ignorées", exclues.length]]}
          recherche={<ChampRecherche valeur={recherche} onChange={(r) => { setRecherche(r); setChoix(null); }} placeholder="Nom, montant…" label="Chercher une transaction" />}
          puces={comptesTresorerie.length > 1 && <div className="puces">{comptesTresorerie.map((c) => <button key={c.id} type="button" aria-pressed={c.id === compte.id} onClick={() => router.push(`${C}/transactions-bancaires?compte=${c.id}`)}>{c.nom}</button>)}</div>}
          apercu={affiche && <Apercu key={`${affiche.id}-${vue}`} t={affiche} {...{ vue, classer, outils, ouvert }} autres={comptesTresorerie.filter((c) => c.id !== compte.id)} onFermer={() => setOuvert(false)} />}>
          {liste.slice(0, nb).map((t) => {
            const p = propositionBanque(t.suggestion), fait = vue === "classees" ? [t.creeType ? CREE[t.creeType] : "Reliée", VERT] : vue === "ignorees" ? ["Ignorée", GRIS] : p ? [p.sure ? "Reconnue" : "À vérifier", p.sure ? VERT : AMBRE] : ["À classer", ROUGE];
            return <Rang key={t.id} choisi={t.id === affiche.id} onClick={() => ouvrir(t.id)} icone={t.montant >= 0 ? "tendance" : "etiquette"} couleur={t.montant >= 0 ? VERT : GRIS} titre={nomDe(t)} sous={`${dateCourte(t.date)}${t.reference ? `, réf. ${t.reference}` : ""}${p && vue !== "classees" ? `. ${p.titre}` : t.liens?.length ? `. ${texteEcriture(t.liens[0].description)}` : ""}`} etat={fait[0]} etatCouleur={fait[1]} montant={formaterMontant(t.montant)} />;
          })}
          <Suite total={liste.length} montrees={Math.min(nb, liste.length)} onPlus={() => setNb(nb + PAR)} />
          {vue === "classees" && nbExaminees > examinees.length && liste.length <= nb && <p className="cpt-reste">Les {examinees.length} plus récentes. Les autres sont dans le <Link href={`${C}/journal`}>journal</Link>.</p>}
          {!liste.length && <RienIci icone={mots.length ? "loupe" : "crochet"}>{mots.length ? "Aucune transaction ne correspond." : vue === "aClasser" ? (imports.length ? "Tout est classé." : "Importe d'abord le fichier de ta banque.") : "Rien ici pour l'instant."}</RienIci>}
        </Liste>
      </div>
      {(imports.length > 0 || regles.length > 0) && (
        <div className="abo-colonnes">
          <div><Imports {...{ imports, totalDoublons, agir, occupe }} /></div>
          <div><Regles {...{ regles, agir, occupe }} /></div>
        </div>
      )}
    </PageCompta>
  );
}

function Apercu({ t, vue, classer, autres, outils: { agir, occupe, message }, ouvert, onFermer }) {
  const [mode, setMode] = useState("");
  const p = propositionBanque(t.suggestion), aFaire = vue === "aClasser" || vue === "reconnues", nom = nomDe(t);
  const faire = (corps, fait) => agir(t.id, () => envoyer(`${T}/${t.id}`, "POST", corps), `${nom} : ${fait}`);
  const suite = t.creeType === "DEPENSE" || t.creeType === "ECRITURE" ? " Ce qui a été ajouté pour elle sera supprimé." : t.creeType ? " La facture redeviendra impayée." : "";
  const remettre = () => (vue !== "classees" || window.confirm(`Remettre cette transaction à classer ?${suite}`)) && faire({ action: "annuler" }, "remise à classer.");
  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={nom} sous={`${dateCourte(t.date)}${t.reference ? `, réf. ${t.reference}` : ""}`} couleur={t.montant >= 0 ? VERT : GRIS} classe="abo-apercu">
      <div className="corps" aria-busy={occupe === t.id}>
        <section><div className="abo-solde"><b>{formaterMontant(t.montant)}</b><span>{t.montant >= 0 ? "reçu" : "payé"}</span></div></section>
        {ouvert && message?.alerte && <section><p className="abo-refus">{message.texte}</p></section>}
        {aFaire ? (
          <section className="cpt-tx">
            {p ? <div className={`propose${p.sure ? "" : " doute"}`}><i><Icone nom={p.sure ? "crochet" : "loupe"} taille={19} /></i><span>{p.titre}</span><small>{p.sous}</small></div> : <div className="propose rien"><i><Icone nom="crayon" taille={19} /></i><span>Pas encore reconnue</span><small>Dis à quoi elle correspond : la prochaine le sera.</small></div>}
            <div className="choix">
              {p && <button type="button" className="oui" disabled={!!occupe} onClick={() => faire(accepterSuggestion(t.suggestion), "c'est classé.")}>{occupe === t.id && !mode ? "Un instant…" : "C'est ça"}</button>}
              <button type="button" className={p ? undefined : "plein"} aria-expanded={!!mode} disabled={!!occupe} onClick={() => setMode(mode ? "" : "ajouter")}>{p ? "Autre poste" : "Choisir le poste"}</button>
              <button type="button" disabled={!!occupe} onClick={() => faire({ action: "exclure" }, "ignorée.")}>Ignorer</button>
            </div>
            {mode && (
              <div className="autre">
                <div className="genres" role="group" aria-label="Comment la classer">{[["ajouter", "Un poste"], ["trouver", "Déjà aux livres"], autres.length && ["transfert", "Un transfert"]].filter(Boolean).map(([cle, texte]) => <button key={cle} type="button" aria-pressed={mode === cle} onClick={() => setMode(cle)}>{texte}</button>)}</div>
                {mode === "ajouter" && <PanneauAjouter t={t} {...classer} enCours={!!occupe} onEnvoyer={(corps) => faire(corps, "c'est classé.")} />}
                {mode === "trouver" && <PanneauTrouver t={t} enCours={!!occupe} onEnvoyer={(corps) => faire(corps, "reliée à tes livres.")} />}
                {mode === "transfert" && <PanneauTransfert t={t} autresComptes={autres} enCours={!!occupe} onEnvoyer={(corps) => faire(corps, "transfert noté.")} />}
              </div>
            )}
          </section>
        ) : (
          <section>
            <p><b>{vue === "ignorees" ? "Ignorée" : t.creeType ? CREE[t.creeType] : "Reliée à tes livres"}</b>{t.examinePar && ` par ${t.examinePar}`}</p>
            {t.liens?.map((l, i) => <p key={i} className="doux">{l.numero} : {texteEcriture(l.description)}</p>)}
          </section>
        )}
        {t.journal?.length > 0 && <section><details className="cpt-aide"><summary>Ce qui s&apos;est passé ({t.journal.length})</summary>{t.journal.map((j, i) => <p key={i}>{dateHeure(j.le)} : {GESTES[j.action] || j.action}{j.par && `, par ${j.par}`}</p>)}</details></section>}
      </div>
      {!aFaire && <div className="pied"><button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={remettre}>{occupe === t.id ? "Un instant…" : "Remettre à classer"}</button></div>}
    </Panneau>
  );
}

function Imports({ imports, totalDoublons, agir, occupe }) {
  const annuler = (i) => window.confirm(`Retirer les ${i.aExaminer} transactions de « ${i.nomFichier} » encore à classer ? L'import reste dans la liste.`) && agir(i.id, () => envoyer(`${T}/imports/${i.id}`, "DELETE"), "Import annulé.");
  return (
    <Section icone="document" titre="Fichiers importés" sous={totalDoublons ? `${pluriel(totalDoublons, "doublon")} sauté${totalDoublons > 1 ? "s" : ""} en tout.` : undefined}>
      {imports.map((i) => (
        <div key={i.id} className="cpt-fichier">
          <span><a href={`${T}/imports/${i.id}`} title="Télécharger le fichier">{i.nomFichier}</a><small>{i.debut && `Du ${dateCourte(i.debut)} au ${dateCourte(i.fin)}, `}{pluriel(i.nbImportees, "transaction")}{i.nbDoublons ? `, ${pluriel(i.nbDoublons, "doublon")}` : ""}. Importé le {dateHeure(i.importeLe)}{i.importePar && ` par ${i.importePar}`}{i.annuleLe && `. Annulé le ${dateHeure(i.annuleLe)}${i.annulePar ? ` par ${i.annulePar}` : ""}`}</small></span>
          {!i.annuleLe && i.aExaminer > 0 && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => annuler(i)}>Annuler</button>}
        </div>
      ))}
      {!imports.length && <p className="doux">Aucun fichier encore.</p>}
    </Section>
  );
}

function Regles({ regles, agir, occupe }) {
  const oublier = (r) => window.confirm(`Oublier « ${r.signature} » ? L'appli le réapprendra la prochaine fois.`) && agir(r.id, () => envoyer(`${T}/regles/${r.id}`, "DELETE"), "C'est oublié.");
  return (
    <Section icone="livre" titre="Ce que l'appli a retenu" sous="Une transaction qui ressemble est proposée au même poste. Rien ne s'inscrit sans toi.">
      {regles.map((r) => <div key={r.id} className="cpt-fichier"><span><b>{r.signature}</b><small>{r.classement.replaceAll(" · ", ", ")}, {r.sens > 0 ? "argent reçu" : "argent payé"}, {r.utilisations} fois</small></span><button type="button" className="bon-bouton" disabled={!!occupe} onClick={() => oublier(r)}>Oublier</button></div>)}
      {!regles.length && <p className="doux">Rien encore : ça s&apos;apprend en classant.</p>}
    </Section>
  );
}
