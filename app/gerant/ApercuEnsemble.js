"use client";

// L'aperçu à côté de la Vue d'ensemble (par-dessus la page au téléphone et à
// la tablette) : de quoi agir tout de suite sur ce qui est choisi — appeler un
// client qui doit de l'argent, corriger une sortie oubliée, voir les factures à
// payer et ce qu'il restera en banque… —, un travail en cours, ou un mois avec
// son seuil de rentabilité. Les boutons ne mènent qu'où la personne a accès.
// Styles : .facture-apercu et .ens-apercu, globals.css.

import { useState } from "react";
import Link from "next/link";
import { depuisLisible, momentLisible, numeroCourt } from "@/lib/bonsVisuel";
import { libelleDuree as duree, minutesRetard } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { trancheDepense } from "@/lib/comptesAPayerVisuel";
import { jourDePaie } from "@/lib/employesVisuel";
import {
  NIVEAUX, TONS, aPayerBientot, attenduA, benefice, echeanceLisible, facturesEnRetard, libelleRetard, chronoLong, majuscule, nomDuMois, textePaie, texteRetard, textePoincon, totalSoldes,
} from "@/lib/ensembleVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { dateFacture, soldeFacture } from "@/lib/facturesVisuel";
import { argent as vraiMontant, nombre } from "@/lib/format";
import { nomClientBon } from "@/lib/nomClient";
import { MESSAGES_TEXTO, numeroTexto } from "@/lib/textos";
import { formaterQte } from "@/lib/quantites";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import BoutonTexto from "../components/BoutonTexto";
import { useMontants } from "../components/Montants";
import { Icone } from "../components/StyleSection";
import { usePanneauApercu } from "../components/usePanneauApercu";
import SortieOubliee, { useSortieOubliee } from "./employes/SortieOubliee";
import { ImagePiece } from "../secretaire/inventaire/VisuelPiece";
import { initiales } from "./employes/VisuelEmploye";

const MAX_LIGNES = 5;
const COMPTES = "/gerant/comptabilite/comptes-a-payer", RAPPORTS = "/gerant/comptabilite/rapports";
const lienTel = (telephone) => telephone?.replace(/[^\d+]/g, "") || null;

// lien : { href, icone, texte, nouvelle (s'ouvre à côté) }, ou un bouton déjà fait
const Lien = ({ lien, principal }) => (lien.href
  ? <Link href={lien.href} className={principal ? "principal" : undefined} {...(lien.nouvelle && { target: "_blank" })}><Icone nom={lien.icone} taille={principal ? 18 : 16} />{lien.texte}</Link>
  : lien);
const appeler = (telephone, texte = "Appeler") => (lienTel(telephone) ? <a key="tel" href={`tel:${lienTel(telephone)}`}><Icone nom="telephone" taille={16} />{texte}</a> : null);
const ecrire = (telephone, props) => (numeroTexto(telephone) ? <BoutonTexto key="texto" telephone={telephone} type="MESSAGE" {...props} libelle={<><Icone nom="bulle" taille={16} />Texto</>} /> : null);

// statut : { classe, icone, texte } ; principal : le gros bouton, ou null ;
// autres : deux au plus, les vides sont écartés
function Cadre({ titre, sous, statut, message, ouvert, fermer: onFermer, principal, autres = [], children }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer);
  const montres = autres.filter(Boolean).slice(0, 2);
  return (
    <>
      {superpose && <div className="facture-voile" onClick={onFermer} />}
      <aside ref={cadre} className={`facture-apercu bon-apercu dep-apercu piece-apercu fourn-apercu cli-apercu ens-apercu ens${ouvert ? " ouvert" : ""}`} aria-label={titre} {...(superpose ? { role: "dialog", "aria-modal": true } : {})}>
        <header>
          <div><h2>{titre}</h2><span>{sous}</span></div>
          {statut && <span className={`facture-statut ${statut.classe}`}><Icone nom={statut.icone} taille={13} />{statut.texte}</span>}
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer l'aperçu">✕</button>
        </header>
        <div className="corps">
          {message && <p className={`message${message.alerte ? " alerte" : ""}`} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={16} /><span>{message.texte}</span></p>}
          {children}
        </div>
        {(principal || montres.length > 0) && (
          <div className="pied">
            {principal && <Lien lien={principal} principal />}
            {montres.length > 0 && <div className={`autres${montres.length === 1 ? " seul" : ""}`}>{montres.map((l, i) => <Lien key={l.href || i} lien={l} />)}</div>}
          </div>
        )}
      </aside>
    </>
  );
}

// Une ligne : { id, ini (initiales), image, photo (élément), titre, sous, pire,
// montant, suite (texte du bout), href, telephone (bouton pour appeler) }
function Lignes({ lignes, reste, max = MAX_LIGNES }) {
  const { argent } = useMontants();
  return (
    <div className="lignes-ens">
      {lignes.slice(0, max).map((l) => {
        const dit = <><b>{l.titre}</b><small className={l.pire ? "pire" : undefined}>{l.sous}</small></>, tel = lienTel(l.telephone);
        return (
          <div key={l.id} className="l">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="ens-im">{l.photo || (l.image ? <img src={imageTravail(l.image)} alt="" /> : l.ini)}</span>
            {l.href ? <Link href={l.href} className="dit" title={l.titre}>{dit}</Link> : <span className="dit">{dit}</span>}
            <span className="bout">
              {l.montant != null && <b>{argent(l.montant)}</b>}{l.suite && <b>{l.suite}</b>}
              {tel && <a href={`tel:${tel}`} aria-label={`Appeler ${l.titre}`} title={`Appeler ${l.titre}`}><Icone nom="telephone" taille={16} /></a>}
            </span>
          </div>
        );
      })}
      {lignes.length > max && <p className="reste">et {lignes.length - max} autre{lignes.length > max + 1 ? "s" : ""}{reste && <>, {reste(lignes.slice(max))}</>}</p>}
    </div>
  );
}
function Gros({ montant, children }) { return <div className="gros"><b>{useMontants().argent(montant)}</b><span>{children}</span></div>; }
const Faits = ({ faits }) => <ul className="faits">{faits.filter(Boolean).map(([icone, texte], i) => <li key={i}><Icone nom={icone} taille={16} /><span>{texte}</span></li>)}</ul>;
export function Jauge({ part, couleur }) { return <span className="jauge" aria-hidden="true" style={{ "--g": couleur }}><u style={{ width: `${Math.min(100, Math.max(0, part * 100))}%` }} /></span>; }

// Le poinçon à vérifier : la correction se fait ici
function Poincon({ equipe, aujourdhui, acces, onCorrige, message, cadre }) {
  const [e, ...autres] = equipe, [occupe, setOccupe] = useState(false), [refus, setRefus] = useState(null);
  const sortie = useSortieOubliee(e.oublis[0], async (geste, texte) => {
    setRefus(null);
    setOccupe(true);
    try { await geste(); onCorrige({ texte: `${prenomDe(e.nom)} : ${texte.charAt(0).toLowerCase()}${texte.slice(1)}` }); } catch (err) { setRefus(err.message); } finally { setOccupe(false); }
  });
  return (
    <Cadre {...cadre} titre={e.nom} sous={textePoincon(e.oublis[0], aujourdhui)} message={refus ? { texte: refus, alerte: true } : message}
      principal={{ href: `/gerant/employes?voir=${e.id}`, icone: "utilisateurs", texte: "Ouvrir les Employés" }}
      autres={[acces.feuilles && { href: `/gerant/feuilles-temps?employe=${e.id}`, icone: "horloge", texte: "Ses heures" }, appeler(e.telephone)]}
    >
      <SortieOubliee {...{ oublis: e.oublis, aujourdhui, sortie, occupe }} />
      {autres.length > 0 && <Lignes lignes={autres.map((a) => ({ id: a.id, ini: initiales(a.nom), titre: a.nom, sous: textePoincon(a.oublis[0], aujourdhui), href: `/gerant/employes?voir=${a.id}` }))} />}
    </Cadre>
  );
}

// avis : celui choisi (avisDuJour) ; d : ce que la page a chargé ; onCorrige :
// une sortie oubliée vient d'être corrigée
export function ApercuAvis({ avis, d, maintenant, message, ouvert, fermer, onCorrige }) {
  const { argent, texte } = useMontants(), sommeDe = (lignes) => argent(lignes.reduce((t, l) => t + l.montant, 0));
  const { acces, aujourdhui, nomEntreprise } = d, ton = TONS[avis.ton];
  const cadre = { titre: avis.titre, statut: { classe: ton.classe, icone: ton.icone, texte: ton.mot }, message, ouvert, fermer };

  if (avis.id === "poincon") return <Poincon key={d.equipe[0].oublis[0].id} {...{ equipe: d.equipe, aujourdhui, acces, onCorrige, message, cadre }} />;

  // Les employés au chrono, tous, du plus ancien chrono au plus récent (profil
  // voyantPoinconsActifs) ; un clic ouvre le bon, sinon sa fiche
  if (avis.id === "actifs") return (
    <Cadre {...cadre} sous="Sur les bons et les tâches internes" statut={{ classe: "retour", icone: "horloge", texte: "En ce moment" }}
      principal={acces.horodateur ? { href: "/mecanicien", icone: "horloge", texte: "Ouvrir l'Horodateur" } : acces.employes && { href: "/gerant/employes", icone: "utilisateurs", texte: "Ouvrir les Employés" }}
      autres={[acces.horodateur && acces.employes && { href: "/gerant/employes", icone: "utilisateurs", texte: "Employés" }, acces.feuilles && { href: "/gerant/feuilles-temps", icone: "horloge", texte: "Feuilles de temps" }]}
    >
      <Lignes max={Infinity} lignes={[...d.chronos].sort((a, b) => new Date(a.debut) - new Date(b.debut)).map((t) => {
        const c = d.cartes.find((x) => x.id === t.bonId), long = chronoLong(t.debut, maintenant);
        return {
          id: t.id, ini: initiales(t.nom), titre: t.nom, pire: !!long, suite: duree((new Date(maintenant) - new Date(t.debut)) / 3600000),
          sous: `${c ? `Bon ${numeroCourt(c.numero)}, ` : t.bonId ? "Bon déjà facturé, " : "Tâche interne, "}${t.travail}`,
          href: t.bonId && acces.bons ? `/bons/${t.bonId}` : acces.employes ? `/gerant/employes?voir=${t.employeId}` : null,
        };
      })} />
      {d.chronos.some((t) => chronoLong(t.debut, maintenant)) && <Faits faits={[["alerte", "En rouge : un chrono en marche depuis plus de 8 h"]]} />}
    </Cadre>
  );

  if (avis.id === "retards") {
    const retards = facturesEnRetard(d.factures, maintenant), premier = retards[0], du = totalSoldes(d.factures), jeune = Math.max(0, du - avis.montant);
    return (
      <Cadre {...cadre} sous="Impayées depuis plus de 30 jours"
        principal={acces.bons && { href: "/secretaire/factures?vue=impayees", icone: "document", texte: "Ouvrir les factures" }}
        autres={[
          ecrire(premier.telephone, { message: MESSAGES_TEXTO.factureEnRetard({ nom: nomClientBon(premier.bon), numero: numeroCourt(premier.numero), solde: vraiMontant(soldeFacture(premier)), nomEntreprise }), clientId: premier.bon.clientId, bonId: premier.bon.id, title: `Texto à ${nomClientBon(premier.bon)}` }),
          acces.comptabilite && { href: `${RAPPORTS}/comptes-clients`, icone: "imprimante", texte: "Par client", nouvelle: true },
        ]}
      >
        <Gros montant={avis.montant}>En retard</Gros>
        <Lignes reste={sommeDe} lignes={retards.map((f) => ({ id: f.id, ini: initiales(nomClientBon(f.bon)), titre: nomClientBon(f.bon), sous: `Facture ${numeroCourt(f.numero)}, ${texteRetard(f, maintenant)}`, montant: soldeFacture(f), telephone: f.telephone, href: acces.bons ? `/bons/${f.bon.id}` : null }))} />
        <div className="bloc">
          <p className="t">Tout ce qu&apos;on te doit<span>{argent(du, 0)}</span></p>
          <div className="ens-cent fin" aria-hidden="true">{[[jeune, NIVEAUX.bon], [avis.montant, NIVEAUX.danger]].filter(([v]) => v > 0).map(([v, c]) => <span key={c} style={{ "--g": c, flex: `${v} 1 0` }} />)}</div>
          <div className="ens-dits"><span><i style={{ "--g": NIVEAUX.bon }} />30 jours et moins : <b>{argent(jeune, 0)}</b></span><span><i style={{ "--g": NIVEAUX.danger }} />Plus de 30 jours : <b>{argent(avis.montant, 0)}</b></span></div>
        </div>
      </Cadre>
    );
  }

  if (avis.id === "rdv") {
    const absents = d.absents, [r] = absents;
    return (
      <Cadre {...cadre} sous="Attendus aujourd'hui, pas encore arrivés"
        principal={acces.calendrier && { href: `/secretaire/calendrier?voir=${r.id}`, icone: "calendrier", texte: "Ouvrir le Calendrier" }}
        autres={[appeler(r.tel), ecrire(r.tel, { message: MESSAGES_TEXTO.retardRendezVous({ nom: r.nom, heure: attenduA(r), nomEntreprise }), rendezVousId: r.id })]}
      >
        <Lignes lignes={absents.map((x) => ({ id: x.id, ini: initiales(x.nom), titre: x.nom, sous: `Attendu à ${attenduA(x)}, il y a ${libelleRetard(minutesRetard(x, maintenant))}`, pire: true, telephone: x.tel, href: acces.calendrier ? `/secretaire/calendrier?voir=${x.id}` : null }))} />
        <Faits faits={[r.motif && ["outils", `${r.nom} vient pour : ${r.motif}`]]} />
      </Cadre>
    );
  }

  if (avis.id === "prets") {
    const { prets } = d, [c] = prets, seul = prets.length === 1;
    return (
      <Cadre {...cadre} sous={prets.every((x) => x.avisLe) ? "Travail terminé, client avisé" : "Travail terminé"}
        principal={acces.bons && (seul ? { href: `/bons/${c.id}`, icone: "document", texte: "Ouvrir le bon à facturer" } : { href: "/secretaire?statut=PRET", icone: "document", texte: "Voir ces bons" })}
        autres={seul ? [appeler(c.telephone), ecrire(c.telephone, { type: "VEHICULE_PRET", message: MESSAGES_TEXTO.vehiculePret({ nom: c.client, vehicule: c.vehicule, nomEntreprise }), clientId: c.clientId, bonId: c.id })] : [acces.bons && { href: "/secretaire/factures", icone: "document", texte: "Factures" }, acces.bons && { href: "/secretaire", icone: "outils", texte: "Tous les bons" }]}
      >
        {avis.montant > 0 && <Gros montant={avis.montant}>À facturer, taxes comprises</Gros>}
        <Lignes reste={sommeDe} lignes={prets.map((x) => ({ id: x.id, image: x.vignette, titre: x.vehicule || x.client, sous: `${x.travail || x.client}, prêt ${momentLisible(x.pretLe, maintenant)}`, montant: x.montant || null, href: acces.bons ? `/bons/${x.id}` : null }))} />
        {prets.some((x) => !x.avisLe && !x.interne && !x.comptoir) && <Faits faits={[["bulle", `Client pas encore avisé : ${prets.filter((x) => !x.avisLe && !x.interne && !x.comptoir).map((x) => x.client).slice(0, 3).join(", ")}`]]} />}
      </Cadre>
    );
  }

  if (avis.id === "payer") {
    const bientot = aPayerBientot(d.depenses, maintenant), reste = d.ceMois.banque - avis.montant;
    return (
      <Cadre {...cadre} sous="Échues, ou dues d'ici 7 jours"
        principal={acces.fournisseurs && { href: COMPTES, icone: "banque", texte: "Ouvrir les Comptes à payer" }}
        autres={[acces.fournisseurs && { href: `${COMPTES}?nouvelle=1`, icone: "plus", texte: "Dépense" }, acces.comptabilite && { href: `${RAPPORTS}/comptes-fournisseurs`, icone: "imprimante", texte: "Imprimer", nouvelle: true }]}
      >
        <Gros montant={avis.montant}>À payer cette semaine</Gros>
        <Lignes reste={sommeDe} lignes={bientot.map((x) => { const { texte, pire } = echeanceLisible(x, aujourdhui, maintenant); return { id: x.id, image: x.vignette, titre: x.fournisseur.nom, sous: texte, pire: pire || trancheDepense(x, maintenant) === "RETARD", montant: x.montant, href: acces.fournisseurs ? `${COMPTES}?voir=${x.id}` : null }; })} />
        {d.compta && <Faits faits={[["banque", <>Il {reste < 0 ? "manquerait" : "resterait"} <b>{argent(Math.abs(reste), 0)}</b> en banque</>]]} />}
      </Cadre>
    );
  }

  if (avis.id === "pieces") return (
    <Cadre {...cadre} sous="Il en reste trop peu pour ce qui se vend"
      principal={acces.inventaire && { href: "/secretaire/inventaire", icone: "boite", texte: "Ouvrir l'Inventaire" }}
      autres={[acces.inventaire && { href: "/secretaire/inventaire/commandes", icone: "panier", texte: "Commandes" }, acces.comptabilite && { href: `${RAPPORTS}/inventaire`, icone: "imprimante", texte: "Imprimer", nouvelle: true }]}
    >
      <Lignes lignes={d.pieces.map((p) => ({
        id: p.id, photo: <ImagePiece piece={p} nomCategorie={p.nomCategorie} taille={42} />, titre: p.nom, pire: p.qte <= 0,
        sous: `${p.qte > 0 ? `Reste ${formaterQte(p.qte)}` : "Épuisée"}${p.qteMin > 0 ? `, minimum ${formaterQte(p.qteMin)}` : p.jours ? `, pour ${p.jours} jour${p.jours > 1 ? "s" : ""}` : ""}`,
        suite: p.aCommander ? `+${formaterQte(p.aCommander)}` : null, href: acces.inventaire ? `/secretaire/inventaire?voir=${p.id}` : null,
      }))} />
      <Faits faits={[d.pieces.some((p) => p.aCommander) && ["panier", "À droite : combien en commander"]]} />
    </Cadre>
  );

  if (avis.id === "taxes") {
    const { tps, tvq, mois } = d.taxes, dit = (x) => texte(`${vraiMontant(x.percue, 0)} perçus, ${vraiMontant(x.payee, 0)} payés`);
    return (
      <Cadre {...cadre} sous={`Depuis le 1er ${nomDuMois({ mois })}`}
        principal={acces.comptabilite && { href: `${RAPPORTS}/tps-tvq`, icone: "calculatrice", texte: "Ouvrir TPS et TVQ", nouvelle: true }}
        autres={[acces.comptabilite && { href: "/gerant/comptabilite/remise-gouvernementale", icone: "banque", texte: "Remises" }, acces.comptabilite && { href: "/gerant/comptabilite", icone: "livre", texte: "Comptabilité" }]}
      >
        <Gros montant={avis.montant}>À remettre jusqu&apos;ici</Gros>
        <Lignes lignes={[{ id: "tps", ini: "TPS", titre: "TPS", sous: dit(tps), montant: tps.nette }, { id: "tvq", ini: "TVQ", titre: "TVQ", sous: dit(tvq), montant: tvq.nette }]} />
        <Faits faits={[["calendrier", "Ce mois-ci seulement. Les périodes d'avant sont dans les Remises."]]} />
      </Cadre>
    );
  }

  // La paie
  const { paie, paies, equipe } = d, versee = paies.find((l) => !l.brouillon);
  return (
    <Cadre {...cadre} sous={`Versement ${jourDePaie(paie.jour, aujourdhui).toLowerCase()}`}
      principal={acces.paie && { href: "/gerant/paie", icone: "banque", texte: paie.etat === "PRETE" ? "Ouvrir la Paie" : "Préparer les paies" }}
      autres={[acces.feuilles && { href: "/gerant/feuilles-temps", icone: "horloge", texte: "Feuilles de temps" }, acces.employes && { href: "/gerant/employes", icone: "utilisateurs", texte: "Employés" }]}
    >
      <Faits faits={[
        ["utilisateurs", majuscule(textePaie(paie))],
        equipe.length > 0 && ["horloge", `${equipe.length > 1 ? "Des sorties" : "Une sortie"} à vérifier avant : ${equipe.map((e) => prenomDe(e.nom)).slice(0, 3).join(", ")}`],
        versee && ["calendrier", <>Dernière paie : {dateFacture(`${versee.prevue || versee.periodeFin}T12:00:00Z`, maintenant)}, {argent(versee.net, 0)} net</>],
      ]} />
    </Cadre>
  );
}

// Un travail en cours (travauxEnCours)
export function ApercuTravail({ t, d, maintenant, ouvert, fermer }) {
  const { argent } = useMontants();
  const { c, chronos } = t, { acces } = d, trop = t.reste !== null && t.reste < 0, autres = c.travaux.filter((x) => x.nom !== t.travail);
  const etats = { FAIT: "fait", VIF: "en cours", COMMENCE: "commencé", FAIRE: "à faire" };
  return (
    <Cadre titre={c.vehicule || c.client} sous={`Bon ${numeroCourt(c.numero)}${c.vehicule ? `, ${c.client}` : ""}`} {...{ ouvert, fermer }}
      statut={trop ? { classe: "retard", icone: "alerte", texte: "Dépassé" } : { classe: "retour", icone: "outils", texte: "En cours" }}
      principal={acces.bons && { href: `/bons/${c.id}`, icone: "outils", texte: "Ouvrir le bon" }} autres={[appeler(c.telephone), ecrire(c.telephone, { message: `${d.salutation} ${c.client}, `, clientId: c.clientId, bonId: c.id })]}
    >
      <div className="bloc">
        <div className="temps-bon">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="ens-im"><img src={imageTravail(vignetteTravail([t.travail], estVr))} alt="" /></span>
          <span><b>{t.travail}</b><small>{chronos.length ? `${t.noms.map(prenomDe).join(" et ")} y travaille${t.noms.length > 1 ? "nt" : ""} depuis ${duree((new Date(maintenant) - new Date(chronos[0].debut)) / 3600000)}` : "Personne n'y travaille en ce moment"}</small></span>
          {(t.fait > 0 || t.prevu) && (
            <span className="bas">
              <span><span>{t.prevu ? `${duree(t.fait)} sur ${duree(t.prevu)}` : `${duree(t.fait)} de travail`}</span>{t.prevu ? <b className={trop ? "trop" : undefined}>{trop ? `${duree(-t.reste)} de trop` : `Reste ${duree(t.reste)}`}</b> : null}</span>
              {t.prevu ? <Jauge part={t.fait / t.prevu} couleur={trop ? NIVEAUX.danger : "#2f6fbf"} /> : null}
            </span>
          )}
        </div>
      </div>
      {t.long && <p className="message alerte"><Icone nom="alerte" taille={16} /><span>Un chrono tourne depuis plus de {t.long.ton === "rouge" ? "10 h : sans doute une sortie oubliée." : "8 h."}</span></p>}
      <Faits faits={[
        ...autres.slice(0, 3).map((x) => [x.etat === "FAIT" ? "crochet" : "outils", <>{x.nom}, <span className="doux">{etats[x.etat]}</span></>]),
        autres.length > 3 && ["plus", autres.length > 4 ? `${autres.length - 3} autres travaux` : "1 autre travail"],
        ["personne", `${c.client}${c.telephone ? `, ${c.telephone}` : ", pas de téléphone à sa fiche"}`],
        ["horloge", `Ouvert ${depuisLisible(c.creeLe, maintenant)}`],
        ["document", <>{argent(c.montant)} {c.estEstime ? "prévus" : "jusqu'ici"}, taxes comprises</>],
        c.bo > 0 && ["camion", `${c.bo} pièce${c.bo > 1 ? "s" : ""} en attente du fournisseur`],
      ]} />
    </Cadre>
  );
}

const ligneDe = (nom, v, avant, moinsMieux) => ({ nom, ecart: v - avant, bon: moinsMieux ? v <= avant : v >= avant });
// Un mois (ou une année) : ses revenus, son seuil, et le mois d'avant.
// p : { titre, sous, detail, seuil : { montant, estime }, rythme, compare :
// { titre, revenus, depenses } | null, raison (pas de seuil), courant, annuel }
export function ApercuPeriode({ p, d, rentabilite, ouvert, fermer }) {
  const { argent } = useMontants();
  const { acces } = d, { totalRevenus: r, totalDepenses: dep } = p.detail, b = benefice(p.detail), { montant: seuil } = p.seuil, manque = seuil === null ? 0 : seuil - r, max = Math.max(seuil * 1.35, r * 1.05, 1);
  const bornes = p.mois && { debut: `${p.mois.cle}-01`, fin: p.courant ? d.aujourdhui : `${p.mois.cle}-${new Date(Date.UTC(p.mois.annee, p.mois.mois, 0)).getUTCDate()}` };
  const vide = !r && !dep, frais = p.annuel ? "les frais de l'année" : "les frais du mois";
  const etatResultats = acces.comptabilite && { href: "/gerant/comptabilite/etat-resultats", icone: "graphique", texte: "État des résultats" };
  return (
    <Cadre titre={p.titre} sous={p.sous} {...{ ouvert, fermer }} statut={vide ? null : b >= 0 ? { classe: "payee", icone: "tendance", texte: "En profit" } : { classe: "retard", icone: "alerte", texte: "En perte" }}
      principal={acces.comptabilite && { href: "/gerant/comptabilite", icone: "banque", texte: "Ouvrir la Comptabilité" }}
      autres={rentabilite || !bornes ? [etatResultats, acces.comptabilite && { href: "/gerant/comptabilite/budget", icone: "calculatrice", texte: "Budget" }] : [acces.comptabilite && { href: `${RAPPORTS}/tps-tvq?debut=${bornes.debut}&fin=${bornes.fin}`, icone: "calculatrice", texte: "TPS et TVQ", nouvelle: true }, etatResultats]}
    >
      <div className="trois"><span><small>Revenus</small><b>{argent(r, 0)}</b></span><span><small>Dépenses</small><b>{argent(dep, 0)}</b></span><span><small>{b < 0 ? "Perte" : "Bénéfice"}</small><b className={b < 0 ? "moins" : b > 0 ? "plus" : undefined}>{argent(Math.abs(b), 0)}</b></span></div>
      <div className="bloc ens-seuil">
        <p className="t">Seuil de rentabilité<span>{seuil !== null && <>{p.seuil.estime && "environ "}{argent(seuil, 0)}</>}</span></p>
        {seuil === null ? <p className="dit">{p.raison}</p> : (
          <>
            <span className="piste" aria-hidden="true" style={{ "--g": manque > 0 ? "#2f6fbf" : NIVEAUX.bon }}><u style={{ width: `${(Math.max(0, r) / max) * 100}%` }} /><s style={{ left: `${(seuil / max) * 100}%` }} /></span>
            <p className="dit">
              {manque <= 0 ? <>Dépassé de <b>{argent(-manque, 0)}</b> : {frais} {p.courant || p.enCours ? "sont" : "étaient"} couverts.</>
                : !p.courant ? <>Il {p.enCours ? "manque" : "manquait"} <b>{argent(manque, 0)}</b> pour couvrir {frais}.</>
                  : <>Encore <b>{argent(manque, 0)}</b> à facturer pour couvrir {frais}.{p.rythme?.etat === "VERS" && <> À ce rythme, ce sera <b>vers le {p.rythme.jour} {nomDuMois(p.mois)}</b>.</>}{p.rythme?.etat === "MANQUE" && <> À ce rythme, il manquerait <b>{argent(p.rythme.montant, 0)}</b> à la fin du mois.</>}</>}
              {p.seuil.estime && <small>Estimé : tous les frais du mois ne sont pas encore entrés, alors ceux des trois derniers mois servent de repère.</small>}
            </p>
          </>
        )}
      </div>
      {p.compare && (
        <div className="bloc">
          <p className="t">{p.compare.titre}</p>
          <div className="ens-ecarts">
            {[ligneDe("Revenus", r, p.compare.revenus), ligneDe("Dépenses", dep, p.compare.depenses, true), ligneDe("Bénéfice", b, p.compare.revenus - p.compare.depenses)].map((l) => <p key={l.nom}>{l.nom}<b className={Math.abs(l.ecart) < 0.5 ? undefined : l.bon ? "plus" : "moins"}>{Math.abs(l.ecart) < 0.5 ? "pareil" : <>{l.ecart > 0 ? "+" : "−"}{argent(Math.abs(l.ecart), 0)}</>}</b></p>)}
          </div>
        </div>
      )}
      <Faits faits={[
        !p.annuel && !p.courant && ["banque", <>En banque à la fin du mois : <b>{argent(p.mois.banque, 0)}</b></>],
        (p.courant || p.enCours) && ["camion", <>À payer aux fournisseurs : <b>{argent(d.aPayer, 0)}</b></>],
        p.mois && !p.annuel && ["calculatrice", <>TPS et TVQ {p.courant ? "à remettre" : "du mois"} : <b>{argent(p.mois.tps.nette + p.mois.tvq.nette, 0)}</b></>],
        p.annuel && r > 0 && ["tendance", <>Marge : <b>{nombre((b / r) * 100, 1)}{"\u00a0"}%</b> des revenus</>],
      ]} />
    </Cadre>
  );
}
