"use client";

// Les trois vues de la Vue d'ensemble : Aujourd'hui (ce qui demande quelque
// chose, les travaux en cours et, pour un atelier de VR, les véhicules à
// vendre), Argent (douze mois de revenus et de dépenses, la santé financière)
// et Rentabilité (sur chaque 100 $ facturés, d'où vient l'argent et où il va).
// Styles : .ens-…, globals.css.

import { Fragment } from "react";
import Link from "next/link";
import { ETATS_BON, ETAPES, pluriel, resumeBons } from "@/lib/bonsVisuel";
import { libelleDuree as duree } from "@/lib/calendrierVisuel";
import { MOIS_COURTS } from "@/lib/comptaVisuel";
import { NIVEAUX, TONS, benefice, chronoLong, echelleGraphique, majuscule, milliers, niveauScore, nomDuMois, pourcent, surCent, visuelPoste } from "@/lib/ensembleVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { nombre } from "@/lib/format";
import { estVr } from "@/lib/client";
import { imageTravail, vignetteTravail } from "@/lib/visuelBon";
import { useMontants } from "../components/Montants";
import { Icone } from "../components/StyleSection";
import { arc } from "./BandeauEnsemble";
import { Jauge } from "./ApercuEnsemble";

const BLEU = "var(--ens-bleu)", ORANGE = "#c4741a", SABLE = "#b98a34", JOUR = 86400000, N = "\u00a0";
const GROUPES = [["URGENT", "Urgent", NIVEAUX.danger], ["PREVOIR", "À prévoir", NIVEAUX.moyen]];
const MAX_VENTE = 5, MAX_TRAVAUX = 6;
// Étape : ce qui s'affiche, et son nom dans l'adresse des Bons (?statut=)
const ETAPES_DITES = { PLANIFIE: ["Planifiés", "PLANIFIE"], ATTENTE: ["En attente", "EN_ATTENTE"], COURS: ["En cours", "EN_COURS"], PRET: ["Prêts", "PRET"] };

const Titre = ({ couleur, nom, n, children }) => <p className="mois" style={{ "--c": couleur }}><i className="rond" />{nom}{n != null && <span>{n}</span>}{children}</p>;
// Le conseil du mois mène à une section : seulement si la personne y a accès
const accesAdresse = (href, acces) => acces[{ calendrier: "calendrier", clients: "clients", inventaire: "inventaire" }[href.split("/")[2]] || "bons"];
// eslint-disable-next-line @next/next/no-img-element
const Vignette = ({ nom }) => <span className="ens-im"><img src={imageTravail(nom)} alt="" loading="lazy" decoding="async" /></span>;

// ---------- Aujourd'hui ----------
export function VueJour({ d, avis, travaux, choix, choisir, maintenant }) {
  const { argent } = useMontants();
  const { acces, cartes, chronos, depots, ventes, conseil } = d, resume = resumeBons(cartes), montres = new Set(travaux.map((t) => t.c.id));
  const ailleurs = chronos.filter((t) => !t.bonId || !montres.has(t.bonId)), n = cartes.length, total = resume.ouverts.total + resume.prets.total;
  const dit = <>{n ? `${pluriel(n, "bon")} ouvert${n > 1 ? "s" : ""}` : "Aucun bon ouvert"}{n > 0 && !depots && <>, <b>{argent(total, 0)}</b></>}</>; // avec la carte des travaux en cours, un seul total
  return (
    <div>
      {GROUPES.map(([cle, nom, couleur]) => {
        const liste = avis.filter((a) => a.groupe === cle);
        return liste.length > 0 && (
          <Fragment key={cle}>
            <Titre couleur={couleur} nom={nom} n={liste.length} />
            {liste.map((a) => (
              <button key={a.id} id={`ens-${a.id}`} type="button" className="ens-rang" aria-current={a.id === choix || undefined} onClick={() => choisir(a.id)}>
                <span className="ic" style={{ "--c": TONS[a.ton].couleur }}><Icone nom={a.icone} taille={20} /></span>
                <span className="dit"><b>{a.titre}</b><small>{a.sous}</small></span>
                <span className="fin">{a.montant > 0 && argent(a.montant)}<Icone nom="chevron" taille={16} /></span>
              </button>
            ))}
          </Fragment>
        );
      })}
      {!avis.length && <div className="ens-rang calme"><span className="ic" style={{ "--c": NIVEAUX.bon }}><Icone nom="crochet" taille={20} /></span><span className="dit"><b>Rien à signaler</b><small>Tout est sous contrôle.</small></span></div>}

      <Titre couleur={BLEU} nom="En réparation" n={travaux.length}>{acces.bons ? <Link href="/secretaire">{dit}</Link> : <em>{dit}</em>}</Titre>
      {travaux.slice(0, MAX_TRAVAUX).map((t) => {
        const trop = t.reste !== null && t.reste < 0;
        return (
          <button key={t.id} id={`ens-${t.id}`} type="button" className="ens-rang bon" aria-current={t.id === choix || undefined} onClick={() => choisir(t.id)}>
            <Vignette nom={vignetteTravail([t.travail], estVr)} />
            <span className="dit"><b>{t.travail}</b><small>{[t.c.vehicule || t.c.client, t.noms.map(prenomDe).join(" et ") || "personne au chrono"].join(", ")}</small></span>
            <span className="temps">
              <span>
                <span>{t.prevu ? `${duree(t.fait)} sur ${duree(t.prevu)}` : t.fait > 0 ? duree(t.fait) : "Pas encore de temps"}</span>
                {t.long ? <b className={t.long.ton === "rouge" ? "trop" : "long"} title="Chrono en marche depuis longtemps">{t.long.mot}</b> : t.prevu ? <b className={trop ? "trop" : undefined}>{trop ? `${duree(-t.reste)} de trop` : `Reste ${duree(t.reste)}`}</b> : null}
              </span>
              <Jauge part={t.prevu ? t.fait / t.prevu : 0} couleur={trop ? NIVEAUX.danger : BLEU} />
            </span>
          </button>
        );
      })}
      {travaux.length > MAX_TRAVAUX && <p className="ens-rien">{acces.bons ? <Link href="/secretaire?statut=EN_COURS">et {pluriel(travaux.length - MAX_TRAVAUX, "autre")}</Link> : `et ${pluriel(travaux.length - MAX_TRAVAUX, "autre")}`}</p>}
      {ailleurs.map((t) => {
        const long = chronoLong(t.debut, maintenant), contenu = (
          <>
            <span className="ic pale"><Icone nom="horloge" taille={20} /></span>
            <span className="dit"><b>{t.travail}</b><small>{prenomDe(t.nom)}, {t.bonId ? "bon déjà facturé" : "tâche interne"}</small></span>
            <span className="fin"><span className={long ? (long.ton === "rouge" ? "trop" : "long") : "doux"}>{long ? `${long.mot} ` : ""}{duree((maintenant - new Date(t.debut)) / 3600000)}</span></span>
          </>
        );
        return t.bonId && acces.bons ? <Link key={t.id} className="ens-rang" href={`/bons/${t.bonId}`}>{contenu}</Link> : <div key={t.id} className="ens-rang calme">{contenu}</div>;
      })}
      {!chronos.length && <p className="ens-rien">Personne n&apos;est poinçonné en ce moment.</p>}
      {n > 0 && (
        <div className="ens-etapes">
          {ETAPES.filter((e) => resume.etapes[e].n > 0).map((e) => {
            const contenu = <><i style={{ background: ETATS_BON[e].couleur }} />{ETAPES_DITES[e][0]} <b>{resume.etapes[e].n}</b></>;
            return acces.bons ? <Link key={e} href={`/secretaire?statut=${ETAPES_DITES[e][1]}`}>{contenu}</Link> : <span key={e}>{contenu}</span>;
          })}
        </div>
      )}

      {ventes.length > 0 && (
        <>
          <Titre couleur={SABLE} nom="À vendre" n={ventes.length}>{acces.inventaire ? <Link href="/secretaire/inventaire/vehicules">Valeur demandée, <b>{argent(ventes.reduce((s, v) => s + v.prix, 0), 0)}</b></Link> : <em>Valeur demandée, <b>{argent(ventes.reduce((s, v) => s + v.prix, 0), 0)}</b></em>}</Titre>
          {ventes.slice(0, MAX_VENTE).map((v) => {
            const jours = Math.max(0, Math.floor((maintenant - new Date(v.depuis)) / JOUR)), contenu = (
              <>
                <span className="ic" style={{ "--c": SABLE }}><Icone nom="etiquette" taille={20} /></span>
                <span className="dit"><b>{v.nom}</b><small>{jours ? `En stock depuis ${pluriel(jours, "jour")}` : "Arrivé aujourd'hui"}</small></span>
                <span className="fin">{v.prix > 0 ? argent(v.prix, 0) : <span className="doux">Prix à mettre</span>}{acces.inventaire && <Icone nom="chevron" taille={16} />}</span>
              </>
            );
            return acces.inventaire ? <Link key={v.id} className="ens-rang" href={`/secretaire/inventaire/vehicules/${v.id}`}>{contenu}</Link> : <div key={v.id} className="ens-rang calme">{contenu}</div>;
          })}
          {ventes.length > MAX_VENTE && <p className="ens-rien">{acces.inventaire ? <Link href="/secretaire/inventaire/vehicules">et {pluriel(ventes.length - MAX_VENTE, "autre")}</Link> : `et ${pluriel(ventes.length - MAX_VENTE, "autre")}`}</p>}
        </>
      )}
      {conseil && <p className="ens-conseil"><Icone nom="cadeau" taille={17} couleur="#b8791f" /><span><b>{`En ${nomDuMois({ mois: Number(d.aujourdhui.slice(5, 7)) })}`} :</b> {conseil.texte}{accesAdresse(conseil.href, acces) && <> <Link href={conseil.href}>{conseil.lien}</Link></>}</span></p>}
    </div>
  );
}

// ---------- Argent ----------
const HAUTEUR = 172, ZONE = 190; // px : la plus haute barre, et la place qu'elle a
// mois : les douze montrés ; i : celui choisi
export function VueArgent({ d, mois, i, onMois, mesures }) {
  const { argent, cache } = useMontants();
  // Rien ces douze mois-là : ni graphique vide, ni santé tirée de rien
  if (!mois.some((m) => m.totalRevenus || m.totalDepenses)) return <p className="ens-rien">Aucun revenu ni dépense de {nomDuMois(mois[0])} {mois[0].annee} à {nomDuMois(mois[11])} {mois[11].annee}.</p>;
  const { max, pas } = echelleGraphique(mois), dernier = mois[mois.length - 1], lignes = Array.from({ length: Math.round(max / pas) + 1 }, (_, k) => k * pas), k = pas < 1000 ? 1 : 0;
  return (
    <>
      <div className="ens-bloc">
        <p className="tb">Douze derniers mois<span className="ens-legende"><span><i style={{ background: BLEU }} />Revenus</span><span><i style={{ background: ORANGE }} />Dépenses</span></span></p>
        <div className="ens-graph" role="group" aria-label="Revenus et dépenses de chaque mois">
          {lignes.map((v) => <span key={v} className="ligne" aria-hidden="true" style={{ top: ZONE - (v / max) * HAUTEUR }}><span>{v && !cache ? `${milliers(v, k)}${N}k$` : ""}</span></span>)}
          {mois.map((m, j) => {
            const b = benefice(m), choisi = j === i, titre = `${majuscule(nomDuMois(m))} ${m.annee} : revenus ${argent(m.totalRevenus, 0)}, dépenses ${argent(m.totalDepenses, 0)}, ${b < 0 ? "perte" : "bénéfice"} ${argent(Math.abs(b), 0)}`;
            return (
              <button key={m.cle} type="button" aria-pressed={choisi} title={titre} aria-label={titre} onClick={() => onMois(j)}>
                <span className="col">{[[m.totalRevenus, BLEU, -4], [m.totalDepenses, ORANGE, 5]].map(([v, c, x]) => <i key={c} style={{ height: Math.max(v > 0 ? 2 : 0, (v / max) * HAUTEUR), background: c, opacity: choisi ? 1 : 0.72 }}>{choisi && v > 0 && !cache && <em style={{ marginLeft: x }}>{milliers(v)}</em>}</i>)}</span>
                <small>{MOIS_COURTS[m.mois - 1]}</small>
                <b className={b < -0.5 ? "moins" : undefined}>{Math.abs(b) < 50 ? "0" : `${b < 0 ? "−" : "+"}${cache ? "" : milliers(Math.abs(b))}`}</b>
              </button>
            );
          })}
        </div>
        <p className="ens-axe">Sous chaque mois : {cache ? "un profit (+) ou une perte (−)." : "le bénéfice, en milliers de dollars."}{dernier.courant && ` ${majuscule(nomDuMois(dernier))} s'arrête au ${Number(d.aujourdhui.slice(8))}.`}</p>
      </div>
      <Sante sante={d.sante} mesures={mesures} dernier={dernier} />
    </>
  );
}

function Sante({ sante, mesures, dernier }) {
  const { texte } = useMontants();
  const r = 70, a = (v) => 180 + v * 180, { score } = sante, zones = [[0, 40, NIVEAUX.danger], [40, 60, NIVEAUX.moyen], [60, 100, NIVEAUX.bon]];
  return (
    <div className="ens-bloc">
      <p className="tb">Santé financière<small>Une estimation, sur douze mois{dernier.courant ? "" : ` jusqu'à ${nomDuMois(dernier)} ${dernier.annee}`}</small></p>
      <div className="ens-sante">
        <div className="score">
          <svg viewBox="-84 -84 168 100" aria-hidden="true">
            {zones.map(([x, y, c]) => <path key={c} d={arc(r, a(x / 100) + 1.2, a(y / 100) - 1.2)} fill="none" stroke={c} strokeWidth="11" opacity={!sante.aucuneDonnee && score >= x && (score < y || y === 100) ? 1 : 0.28} />)}
            <path d="M-4 0L0 -58L4 0Z" fill="var(--text)" transform={`rotate(${score * 1.8 - 90})`} /><circle r="6" fill="var(--text)" />
            {[[-70, 0], [70, 100]].map(([x, t]) => <text key={t} x={x} y="14" fontSize="10" textAnchor="middle" fill="var(--text-muted)">{t}</text>)}
          </svg>
          <b style={{ color: sante.aucuneDonnee ? undefined : `var(--ens-${niveauScore(score)})` }}>{sante.aucuneDonnee ? "Rien encore" : `${score} sur 100, ${sante.label.toLowerCase()}`}</b>
          <small>{sante.moisReserve === null ? "Il faut quelques écritures d'abord" : sante.moisReserve > 0 ? `De quoi tenir ${nombre(sante.moisReserve, 1)} mois` : "Plus d'argent en banque"}</small>
        </div>
        <div>
          {mesures.map((m) => (
            <div key={m.cle} className="ens-mesure">
              <span>{m.nom}<small>{m.cible}</small></span>
              <span className="piste" aria-hidden="true" style={{ "--g": NIVEAUX[m.niveau] }}><u style={{ width: `${m.part}%` }} />{m.but && <s style={{ left: `${m.but}%` }} />}</span>
              <b>{texte(m.dit)}<small style={{ color: m.niveau ? `var(--ens-${m.niveau})` : undefined }}>{m.etat}</small></b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Rentabilité ----------
const TEINTES_CENT = { pieces: ORANGE, paie: "#7c5cb0", frais: "#5b6675", reste: NIVEAUX.bon };
const Poste = ({ p, max, total, couleur }) => {
  const { argent } = useMontants(), { image, icone } = visuelPoste(p, estVr);
  return (
    <div className="ens-poste">
      {image ? <Vignette nom={image} /> : <span className="ens-im"><Icone nom={icone} taille={18} /></span>}
      <span title={p.nom}>{p.nom}{p.typeCharge && <small>{p.typeCharge === "FIXE" ? "fixe" : "variable"}</small>}</span><b>{argent(p.montant, 0)}</b>
      <Jauge part={max > 0 ? p.montant / max : 0} couleur={couleur} /><em>{total > 0 ? pourcent((p.montant / total) * 100) : ""}</em>
    </div>
  );
};

// p : la période montrée (voir ApercuPeriode) ; onAnnuel(bool)
export function VueRentabilite({ p, d, onAnnuel }) {
  const { argent } = useMontants();
  const { detail, annuel, mois } = p, cent = surCent(detail), { revenus, depenses, totalRevenus, totalDepenses } = detail;
  const quand = annuel ? `en ${mois.annee}` : `en ${nomDuMois(mois)}`;
  return (
    <>
      <div className="ens-bloc">
        <p className="tb">Sur chaque 100 $ facturés<small>{quand}, avant taxes</small>
          <span className="ens-duree" role="group" aria-label="Période">{[[false, majuscule(nomDuMois(mois))], [true, `Année ${mois.annee}`]].map(([v, t]) => <button key={t} type="button" aria-pressed={annuel === v} onClick={() => onAnnuel(v)}>{t}</button>)}</span>
        </p>
        {cent ? (
          <>
            <div className="ens-cent" aria-hidden="true">{cent.parts.map((x) => <span key={x.cle} style={{ "--g": TEINTES_CENT[x.cle], flex: `${x.montant} 1 0` }} title={`${x.nom} : ${x.cent} $`}>{x.cent >= 5 ? `${x.cent}${N}$` : ""}</span>)}</div>
            <div className="ens-dits">{cent.parts.map((x) => <span key={x.cle}><i style={{ "--g": TEINTES_CENT[x.cle] }} />{x.nom} : <b>{x.cent}{N}$</b></span>)}</div>
            {cent.manque > 0 && <p className="ens-manque"><Icone nom="alerte" taille={16} /><span>Il manque <b>{cent.manque}{N}$</b> : tes frais ont dépassé tes revenus {quand}.</span></p>}
          </>
        ) : <p className="ens-rien">Rien de facturé {quand}{p.courant ? " encore" : ""}.</p>}
      </div>
      <div className="ens-bloc">
        <div className="ens-postes">
          <div>
            <h3>D&apos;où vient l&apos;argent<span>{argent(totalRevenus, 0)}</span></h3>
            {revenus.map((x) => <Poste key={x.numero} p={x} max={revenus[0].montant} total={totalRevenus} couleur={BLEU} />)}
            {!revenus.length && <p className="ens-rien">Aucun revenu {quand}.</p>}
            {depenses.length > 0 && (
              <>
                <h3 className="suite">Fixe ou variable</h3>
                {[["Frais fixes", "Même sans un client", detail.totalChargesFixes], ["Frais variables", "Ils suivent ce que tu vends", detail.totalChargesVariables]].map(([nom, dit, v]) => <div key={nom} className="ens-mesure deux"><span>{nom}<small>{dit}</small></span><b>{argent(v, 0)}</b></div>)}
              </>
            )}
          </div>
          <div>
            <h3>Où il va<span>{argent(totalDepenses, 0)}</span></h3>
            {depenses.map((x) => <Poste key={x.numero} p={x} max={depenses[0].montant} total={totalDepenses} couleur={ORANGE} />)}
            {!depenses.length && <p className="ens-rien">Aucune dépense {quand}.</p>}
          </div>
        </div>
      </div>
      {d.acces.comptabilite && depenses.length > 0 && <p className="ens-note">Un poste mal classé, fixe ou variable ? <Link href="/gerant/comptabilite">Le changer au Plan comptable</Link></p>}
    </>
  );
}
