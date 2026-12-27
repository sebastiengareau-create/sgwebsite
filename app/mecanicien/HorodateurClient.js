"use client";

// Horodateur : en tête, l'horloge à pointer et le râtelier des cartes de temps
// (BandeauHorodateur.js) ; quatre chiffres ; une des trois vues
// (VuesHorodateur.js : L'équipe pour le gérant, À faire, Ma journée) et, à
// côté, le travail choisi (ApercuHorodateur.js). Au téléphone, la place va aux
// travaux : ni image ni phrase, les chiffres sur une ligne, la recherche
// derrière sa loupe ; son chrono d'abord, puis À faire, pour le gérant aussi.
// La vue reste dans l'adresse (?vue=equipe|faire|jour).

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { pluriel } from "@/lib/bonsVisuel";
import { heureDe, heuresJour, joursMontres, partSurLesBons, texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { carteHorloge, cartesRatelier, chronosEnMarche, dureeChrono, equipeEnCe, etatQuartMoi, listeTravaux, phraseGerant, phraseMecanicien, prevuDuBon, tempsTravail, texteReste } from "@/lib/horodateurVisuel";
import { ChampRecherche } from "../components/BarreListe";
import CarteBarres from "../components/CarteBarres";
import { Icone } from "../components/StyleSection";
import ApercuHorodateur from "./ApercuHorodateur";
import BandeauHorodateur from "./BandeauHorodateur";
import { BLEU, BoutonChrono, Montre, NoBon, ROUGE, VERT } from "./MorceauxHorodateur";
import { VueEquipe, VueMaJournee, VueTravaux } from "./VuesHorodateur";
import { usePoincons } from "./usePoincons";

const BRIQUE = "#c2611f", MAUVE = "#8a6bbd";
const RELIRE_MS = 120000, AVANCE_MS = 10000; // les bons et les chronos des autres ; les durées à l'écran
const pale = (couleur) => `color-mix(in srgb, ${couleur} 45%, var(--surface))`;
const somme = (l) => l.reduce((t, x) => t + x, 0);
const POINTAGE = {
  DEHORS: [["arrivee", "horloge", "Pointer mon arrivée"]],
  LA: [["pause", "tasse", "Pause"], ["diner", "diner", "Dîner"], ["depart", "sortie", "Mon départ"]],
  COUPURE: [["retour", "horloge", "De retour"], ["depart", "sortie", "Mon départ"]],
};

// d : chargerHorodateur
export default function HorodateurClient({ d, telephone }) {
  const { gerant, moi, quart, aujourdhui, bons, internes, acces } = d, router = useRouter(), adresse = useSearchParams(), gestes = usePoincons();
  const [choix, setChoix] = useState(null); // le travail (ou le bon sans travail) à côté
  const [ouvert, setOuvert] = useState(false); // l'aperçu par-dessus la page (petit écran)
  const [q, setQ] = useState(""), [cherche, setCherche] = useState(false), clique = useRef(null), barre = useRef(null);
  const [maintenant, setMaintenant] = useState(() => new Date(d.charge));
  useEffect(() => {
    setMaintenant(new Date());
    const minuterie = setInterval(() => setMaintenant(new Date()), AVANCE_MS);
    return () => clearInterval(minuterie);
  }, [d.charge]);
  useEffect(() => {
    const relire = () => { if (!document.hidden) router.refresh(); };
    const minuterie = setInterval(relire, RELIRE_MS);
    document.addEventListener("visibilitychange", relire);
    return () => { clearInterval(minuterie); document.removeEventListener("visibilitychange", relire); };
  }, [router]);

  const moiId = moi?.id || null, temps = { charge: d.charge, maintenant };
  const travaux = useMemo(() => listeTravaux(bons, moi, aujourdhui), [bons, moi, aujourdhui]);
  const chronos = useMemo(() => chronosEnMarche({ bons, internes }, maintenant), [bons, internes, maintenant]), miens = chronos.filter((c) => c.employeId === moiId);
  const cartes = cartesRatelier(chronos, { moiId, gerant, maintenant }), { groupes, absents } = equipeEnCe(d.equipe, chronos, { quarts: d.quarts, aujourdhui, temps });

  const equipe = gerant && ["equipe", "utilisateurs", "L'équipe"], faire = ["faire", "outils", "À faire"];
  const vues = [...(telephone ? [faire, equipe] : [equipe, faire]), moi && ["jour", "calendrier", "Ma journée"]].filter(Boolean);
  const vue = (vues.find(([v]) => v === adresse.get("vue")) || vues[0])[0];
  function voir(v) { window.history.replaceState(null, "", v === vues[0][0] ? "/mecanicien" : `/mecanicien?vue=${v}`); setOuvert(false); }
  // Au téléphone, la loupe ouvre la recherche ; la refermer montre tout
  function chercher() { if (cherche || q) { setQ(""); setCherche(false); } else { flushSync(() => setCherche(true)); barre.current?.querySelector("input")?.focus(); } }

  // À côté : ce qu'on a choisi ; sinon son chrono, ou le pire retard pour le
  // gérant ; sinon le prochain travail à prendre
  const trouver = (id) => { for (const bon of bons) { const tache = bon.taches.find((t) => t.id === id); if (tache || bon.id === id) return { bon, tache: tache || null }; } return null; };
  const premier = cartes.find((c) => c.bonId && (gerant || c.mien)), suivant = [travaux.reprendre, ...travaux.prevus, ...travaux.continuer, ...travaux.commencer, ...travaux.autres][0];
  const objet = trouver(choix) || (premier && trouver(premier.tacheId)) || suivant || null;
  function choisir(id) { if (!ouvert) clique.current = document.activeElement; setChoix(id); setOuvert(true); }
  function fermer() { setOuvert(false); if (clique.current?.isConnected) clique.current.focus({ preventScroll: true }); }
  // Le travail qu'on démarre est celui qu'on veut voir à côté
  const poincons = { ...gestes, poinconner(tache, arreter) { if (!arreter) setChoix(tache.id); return gestes.poinconner(tache, arreter); } };

  const boutons = quart ? POINTAGE[etatQuartMoi(quart)] : [];
  const phrase = moi && !gerant ? phraseMecanicien({ moi, quart, chronos, travaux, aujourdhui, temps }) : phraseGerant({ groupes, travaux });
  const commun = { moiId, maintenant, poincons, objet, choisir }, { avis } = gestes;
  return (
    <>
      <div className="conteneur-page-large" style={{ margin: "0 auto", padding: "12px 16px 0" }}>
        <BandeauHorodateur titre={`${d.salutation} ${prenomDe(d.nom)}`} phrase={phrase} cartes={cartes} horloge={carteHorloge(moi, quart, { aujourdhui, temps })} depart={maintenant} onCarte={(c) => choisir(c.tacheId)}>
          {boutons.length > 0 && (
            <div className={`rangee n${boutons.length}`}>
              {boutons.map(([action, icone, nom], i) => (
                <button key={action} type="button" className={`bouton-bandeau${i ? " second" : ""}${action === "depart" ? " depart" : ""}`} disabled={gestes.bloque} onClick={() => gestes.pointer(action, miens.length)}>
                  <Icone nom={icone} taille={18} />{gestes.occupe === `quart:${action}` ? "Un instant…" : nom}
                </button>
              ))}
            </div>
          )}
        </BandeauHorodateur>
      </div>
      <div className={`conteneur-page-large hor${gerant ? "" : " mecano"}`} style={{ padding: "12px 16px 40px", margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {d.envoyees > 0 && <Link className="hor-lien" href="/mes-taches"><Icone nom="presse" taille={18} /><b>{d.envoyees > 1 ? `${d.envoyees} travaux t'ont été envoyés` : "Un travail t'a été envoyé"}</b><Icone nom="chevron" taille={16} /></Link>}
        {d.avertir && <Link className="hor-lien" href="/mes-taches"><Icone nom="cloche" taille={18} /><b>Active les notifications</b><span>Pour être averti quand un bon t&apos;est envoyé</span><Icone nom="chevron" taille={16} /></Link>}
        {miens.map((c) => <MonChrono key={c.id} c={c} {...{ bons, internes, moiId, maintenant, poincons, choisir }} />)}
        {!miens.length && travaux.reprendre && !gerant && <AReprendre l={travaux.reprendre} {...{ maintenant, poincons, moiId, choisir }} />}

        <div className="factures-cartes">
          <div className="grille">
            {gerant ? <CartesGerant {...{ d, groupes, chronos, travaux, vue, voir }} /> : moi && <CartesMecanicien {...{ d, travaux, temps, vue, voir }} />}
          </div>
        </div>

        <div className={`factures-grille bons-grille${objet ? "" : " sans-apercu"}`}>
          <section className="factures-liste bons-liste" aria-label="Horodateur">
            <div ref={barre} className={`barre-liste${vues.length > 1 && !cherche && !q ? " repliee" : ""}`}>
              {vues.length > 1 && <div className="vues-bons" role="group" aria-label="Affichage">{vues.map(([v, icone, nom]) => <button key={v} type="button" aria-pressed={vue === v} onClick={() => voir(v)}><Icone nom={icone} taille={15} />{nom}</button>)}</div>}
              {vues.length > 1 && vue !== "jour" && <button type="button" className="loupe" onClick={chercher} aria-expanded={cherche || !!q} aria-label="Chercher un travail"><Icone nom="loupe" taille={18} /></button>}
              {vue !== "jour" && <ChampRecherche valeur={q} onChange={setQ} placeholder={vue === "equipe" ? "Employé, bon, client, travail…" : "Bon, client, véhicule, travail…"} label="Chercher un travail" />}
            </div>
            {vue === "equipe" && <VueEquipe {...commun} {...{ groupes, absents, q, acces }} commencer={travaux.commencer} continuer={travaux.continuer} />}
            {vue === "faire" && <VueTravaux {...commun} {...{ travaux, internes, q, gerant }} />}
            {vue === "jour" && <VueMaJournee {...{ moi, aujourdhui, temps }} regles={d.regles} semaine={d.semaine} quarts={d.quarts} />}
          </section>
          {objet && <ApercuHorodateur {...objet} {...{ d, maintenant, poincons, ouvert, choisir, fermer }} />}
        </div>
      </div>
      {gestes.element}
      {avis && (
        <div className={`cal-annonce haut${avis.alerte ? " alerte" : ""}`} role={avis.alerte ? "alert" : "status"}>
          <Icone nom={avis.alerte ? "alerte" : "crochet"} taille={17} /><span>{avis.texte}</span><button type="button" className="fin" onClick={gestes.fermerAvis} aria-label="Fermer">✕</button>
        </div>
      )}
    </>
  );
}

// ---------- Son chrono, en haut de la page (téléphone et tablette) ----------
function MonChrono({ c, bons, internes, moiId, maintenant, poincons, choisir }) {
  const bon = bons.find((b) => b.id === c.bonId), tache = bon ? bon.taches.find((t) => t.id === c.tacheId) : { ...internes.find((t) => t.id === c.tacheId), actifs: [c] }, reste = texteReste(c.temps);
  return (
    <section className="hor-moi" aria-label="Ton chrono">
      <Montre tache={tache} moiId={moiId} depart={maintenant} petite />
      <div>{bon && <NoBon {...bon} />}<h2>{c.travail}</h2><p>{bon ? bon.vehicule : "Tâche interne"}</p><p>{reste ? <><strong className={c.temps.trop ? "danger" : undefined}>{reste}</strong> sur {dureeChrono(c.temps.prevu)}</> : `Depuis ${heureDe(c.debut)}`}</p></div>
      <div className={`gestes${bon ? "" : " seul"}`}>
        <BoutonChrono tache={tache} poincons={poincons} arreter interne={!bon} />
        {bon && <button type="button" className="hor-go neutre" disabled={poincons.bloque} onClick={() => poincons.photo(bon.id, tache.id)}><Icone nom="camera" taille={17} />{poincons.occupe === `photo:${tache.id}` ? "Envoi…" : "Photo"}</button>}
        {bon && <button type="button" className="hor-go neutre" onClick={() => choisir(tache.id)}><Icone nom="document" taille={17} />Le bon</button>}
      </div>
    </section>
  );
}
function AReprendre({ l: { bon, tache }, maintenant, poincons, moiId, choisir }) {
  const reste = texteReste(tempsTravail(tache, maintenant));
  return (
    <section className="hor-moi arrete" aria-label="Ton dernier travail">
      <Montre tache={tache} moiId={moiId} depart={maintenant} petite />
      <div><NoBon {...bon} /><h2>{tache.nom}</h2><p>{bon.vehicule}</p><p>Ton dernier travail{reste && `. ${reste}`}</p></div>
      <div className="gestes deux">
        <BoutonChrono tache={tache} poincons={poincons} texte="Reprendre" />
        <button type="button" className="hor-go neutre" onClick={() => choisir(tache.id)}><Icone nom="document" taille={17} />Le bon</button>
      </div>
    </section>
  );
}

// ---------- Les quatre chiffres ----------
const enBarres = (lignes, couleur) => lignes.map((l) => ({ cle: l.cle, total: prevuDuBon(l.bon) || 0.5, couleur, titre: [l.tache?.nom, l.bon.court].filter(Boolean).join(", ") }));

function CartesMecanicien({ d: { moi, semaine, regles, aujourdhui, quarts }, travaux, temps, vue, voir }) {
  const jours = joursMontres(semaine, regles.heures, [moi]), heures = heuresJour(moi, aujourdhui, temps), bonsDe = (j) => moi.jours?.[j]?.b || 0, { part } = partSurLesBons([moi], [aujourdhui]);
  const prevus = [...travaux.prevus.map((l) => ({ cle: l.cle, debut: l.bon.pour.debut, heures: prevuDuBon(l.bon) || l.bon.pour.duree, titre: l.tache?.nom })), ...travaux.attendus.map((p) => ({ cle: p.id, debut: p.debut, heures: p.duree, titre: p.travail }))].sort((a, b) => new Date(a.debut) - new Date(b.debut));
  const lignes = travaux.commencer, arrivee = moi.journee[0];
  const parJour = (valeur, couleur) => jours.map((j) => ({ cle: j, total: valeur(j), couleur: j === aujourdhui ? couleur : pale(couleur) }));
  return (
    <>
      <CarteBarres icone="horloge" teinte={VERT} titre="Au travail" valeur={heures ? texteHeures(heures) : "—"} note={arrivee ? `Depuis ${heureDe(arrivee.debut)}` : quarts ? "Arrivée à pointer" : "Rien encore aujourd'hui"} aide="Ta journée, heure par heure" actif={vue === "jour"} onClick={() => voir("jour")} barres={parJour((j) => heuresJour(moi, j, temps), VERT)} />
      <CarteBarres icone="outils" teinte={BRIQUE} titre="Sur les bons" valeur={part === null ? "—" : `${part} %`} note={bonsDe(aujourdhui) ? `${texteHeures(bonsDe(aujourdhui))} aujourd'hui` : "Rien encore aujourd'hui"} barres={parJour((j) => partSurLesBons([moi], [j]).part || 0, BRIQUE)} />
      <CarteBarres icone="calendrier" teinte={BLEU} titre="Prévu pour toi" valeur={prevus.length ? texteHeures(somme(prevus.map((p) => p.heures))) : "—"} note={prevus.length ? `${new Date(prevus[0].debut) < new Date(temps.maintenant) ? "Prévu depuis" : "Prochain à"} ${heureDe(prevus[0].debut)}` : "Rien au calendrier"} barres={(prevus.length ? prevus : [{ cle: "0", heures: 0 }]).map((p) => ({ cle: p.cle, total: p.heures, couleur: BLEU, titre: p.titre }))} />
      <CarteBarres icone="liste" teinte={MAUVE} titre="À commencer" valeur={lignes.length ? pluriel(lignes.length, "bon") : "Aucun bon"} note={lignes.length ? "Personne dessus" : "Tout est commencé"} aide="Les bons que personne n'a pris" actif={vue === "faire"} onClick={() => voir("faire")} barres={lignes.length ? enBarres(lignes, MAUVE) : [{ cle: "0", total: 0 }]} />
    </>
  );
}

function CartesGerant({ d: { equipe, aujourdhui }, groupes, chronos, travaux, vue, voir }) {
  const de = (...cles) => groupes.filter((g) => cles.includes(g.cle)).flatMap((g) => g.membres), actifs = de("TROP", "BON", "INTERNE"), sans = de("SANS"), trop = de("TROP"), presents = actifs.length + sans.length;
  const { part, siens } = partSurLesBons(equipe, [aujourdhui]), lignes = travaux.commencer, prevu = somme(lignes.map((l) => prevuDuBon(l.bon) || 0)), avecTemps = chronos.filter((c) => c.temps.prevu), vide = [{ cle: "0", total: 0 }], ecoule = (m) => m.chrono.temps.fait;
  const [seul] = sans, dit = !presents ? "Personne au poste" : !sans.length ? "Tout le monde y est" : sans.length > 1 ? `${sans.length} sans chrono` : `${prenomDe(seul.e.nom)} ${{ tasse: "est en pause", diner: "est au dîner" }[seul.fait.icone] || "n'a pas de chrono"}`;
  return (
    <>
      <CarteBarres icone="horloge" teinte={VERT} titre="Chronos en marche" valeur={presents ? `${actifs.length} sur ${presents}` : "Aucun"} note={dit} aide="Où en est chacun" actif={vue === "equipe"} onClick={() => voir("equipe")} barres={actifs.length ? actifs.map((m) => ({ cle: m.e.id, total: ecoule(m), couleur: m.cle === "TROP" ? ROUGE : VERT, titre: `${m.e.nom} : ${dureeChrono(ecoule(m))}` })) : vide} />
      <CarteBarres icone="alerte" teinte={ROUGE} titre="Temps dépassé" valeur={trop.length ? pluriel(trop.length, "bon") : "Aucun"} note={trop.length ? `${prenomDe(trop[0].e.nom)}, ${texteReste(trop[0].chrono.temps)}` : "Tout est dans les temps"} barres={avecTemps.length ? avecTemps.map((c) => ({ cle: c.id, total: c.temps.fait / c.temps.prevu, couleur: c.temps.trop ? ROUGE : pale(ROUGE), titre: `${c.nom} : ${dureeChrono(c.temps.fait)} sur ${dureeChrono(c.temps.prevu)}` })) : vide} />
      <CarteBarres icone="outils" teinte={BRIQUE} titre="Sur les bons" valeur={part === null ? "—" : `${part} %`} note="Du temps au travail" aide={part === null ? undefined : "La part de leur temps passée sur les bons, aujourd'hui"} barres={siens.length ? siens.map((x) => ({ cle: x.id, total: x.part, couleur: BRIQUE, titre: `${x.nom} : ${x.part} %` })) : vide} />
      <CarteBarres icone="liste" teinte={BLEU} titre="À commencer" valeur={lignes.length ? pluriel(lignes.length, "bon") : "Aucun bon"} note={prevu ? `${dureeChrono(prevu)} de travail` : lignes.length ? "Personne dessus" : "Tout est commencé"} aide="Les bons que personne n'a pris" actif={vue === "faire"} onClick={() => voir("faire")} barres={lignes.length ? enBarres(lignes, BLEU) : vide} />
    </>
  );
}
