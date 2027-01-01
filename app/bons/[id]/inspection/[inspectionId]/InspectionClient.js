"use client";

// L'inspection d'un véhicule : le bon et les points qui pressent aux
// planchettes, les points section par section à gauche (PointsInspection.js),
// et à droite où elle en est — pendant l'inspection, ce qu'il reste à vérifier
// et le chrono ; ensuite, le rapport au client (RapportInspection.js).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { jourBon, numeroCourt, pluriel } from "@/lib/bonsVisuel";
import { nombre } from "@/lib/format";
import { ETATS_POINT, avecUnite, etapeInspection, parSection, resume } from "@/lib/grillesInspection";
import { compresserImage } from "@/lib/images";
import { nomClientBon } from "@/lib/nomClient";
import { libelleVehicule } from "@/lib/vehicules";
import CarteBarres from "@/app/components/CarteBarres";
import { Cote, Fiche } from "@/app/components/CadrePage";
import { Champ, Icone, Section, dateHeure, envoyer } from "@/app/components/PiecesPage";
import TachePoincon from "@/app/mecanicien/TachePoincon";
import PointsInspection, { ChampEnregistre, COULEURS_ETAT } from "./PointsInspection";
import RapportInspection from "./RapportInspection";

const ancre = (titre) => `s-${titre.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-")}`;

export default function InspectionClient({ inspection: initiale, lien: lienInitial, verrouille, comptoir, taux, nomEntreprise, seuils, historique = {}, tache = null, retourHorodateur = false }) {
  const router = useRouter(), bon = initiale.bon;
  const [insp, setInsp] = useState(() => { const { points, ...reste } = initiale; return reste; }), [points, setPoints] = useState(initiale.points), [lien, setLien] = useState(lienInitial);
  const [message, setMessage] = useState(null), [enCours, setEnCours] = useState(false); // message : { texte, alerte }
  const repondu = !!insp.reponseClient, modifiable = !verrouille && !repondu, remplissable = modifiable && insp.statut === "EN_COURS", finie = insp.statut === "TERMINEE";
  const r = resume(points), etape = etapeInspection({ ...insp, points }), vehicule = bon.vehicule ? libelleVehicule(bon.vehicule) : "", client = nomClientBon(bon), api = `/api/inspections/${insp.id}`, faits = r.total - r.aVerifier, sections = parSection(points);
  const refus = (e) => setMessage({ texte: e.message, alerte: true });
  const surPoint = (id, f) => setPoints((ps) => ps.map((p) => (p.id === id ? f(p) : p)));

  // Point : changé tout de suite à l'écran, puis enregistré ; remis comme
  // avant si l'enregistrement échoue
  async function majPoint(id, champs) {
    const avant = points.find((p) => p.id === id);
    surPoint(id, (p) => ({ ...p, ...champs }));
    try { const maj = await envoyer(`${api}/points/${id}`, "PATCH", champs); surPoint(id, (p) => ({ ...p, ...maj })); return true; } catch (e) { surPoint(id, () => avant); refus(e); return false; }
  }
  async function majEntete(champs) {
    try { const maj = await envoyer(api, "PATCH", champs); setInsp((i) => ({ ...i, ...maj })); return true; } catch (e) { refus(e); return false; }
  }
  const gestes = {
    onMaj: majPoint,
    onToutOk: (section) => Promise.all(section.points.filter((p) => !p.etat).map((p) => majPoint(p.id, { etat: "OK" }))),
    onAjouter: async (section, libelle) => { try { const point = await envoyer(`${api}/points`, "POST", { section, libelle }); setPoints((ps) => [...ps, point]); return true; } catch (e) { refus(e); return false; } },
    onSupprimer: async (id) => { try { await envoyer(`${api}/points/${id}`, "DELETE"); setPoints((ps) => ps.filter((p) => p.id !== id)); } catch (e) { refus(e); } },
    onPhotos: async (id, fichiers) => {
      try { for (const f of fichiers) { const photo = await envoyer(`${api}/points/${id}/photos`, "POST", { dataUrl: await compresserImage(f) }); surPoint(id, (p) => ({ ...p, photos: [...p.photos, photo] })); } } catch (e) { refus(e); }
    },
    onRetirerPhoto: async (id, photoId) => { try { await envoyer(`${api}/photos/${photoId}`, "DELETE"); surPoint(id, (p) => ({ ...p, photos: p.photos.filter((ph) => ph.id !== photoId) })); } catch (e) { refus(e); } },
  };
  async function changerStatut(action) {
    setEnCours(true); setMessage(null);
    const ok = await majEntete({ action });
    setEnCours(false);
    if (ok && action === "terminer") { setMessage({ texte: comptoir ? "Inspection terminée. Mets les prix, puis envoie le rapport au client." : "Inspection terminée. Le comptoir peut envoyer le rapport au client." }); window.scrollTo({ top: 0, behavior: "smooth" }); }
  }
  async function supprimer() {
    if (!window.confirm("Supprimer cette inspection, ses points et ses photos ?")) return;
    setEnCours(true);
    try { await envoyer(api, "DELETE"); router.push(`/bons/${bon.id}`); router.refresh(); } catch (e) { setEnCours(false); refus(e); }
  }
  async function ajouterAuBon(pointIds) {
    setEnCours(true);
    try {
      const { taches } = await envoyer(`${api}/ajouter-au-bon`, "POST", pointIds ? { pointIds } : {}), parPoint = Object.fromEntries(taches.map((t) => [t.pointId, t.id]));
      setPoints((ps) => ps.map((p) => (parPoint[p.id] ? { ...p, problemeId: parPoint[p.id] } : p)));
      setMessage({ texte: `${taches.length > 1 ? `${taches.length} tâches ajoutées` : "Tâche ajoutée"} au bon ${bon.numero}.` });
    } catch (e) { refus(e); }
    setEnCours(false);
  }
  // Lien du rapport, créé au besoin ; texto : compte comme un envoi
  async function lienRapport(texto = false) {
    const data = await envoyer(`${api}/lien-client`, "POST", { texto });
    setLien(data.lien);
    if (texto) setInsp((i) => ({ ...i, envoyeeLe: new Date().toISOString() }));
    return data.lien;
  }

  const pressants = [...points].filter((p) => p.etat === "URGENT" || p.etat === "SURVEILLER").sort((a, b) => (a.etat === "URGENT" ? 0 : 1) - (b.etat === "URGENT" ? 0 : 1) || a.ordre - b.ordre);
  const papiers = [
    { id: "bon", href: `/bons/${bon.id}`, genre: "planchette", entete: "Inspection", numero: numeroCourt(bon.numero), nom: client, detail: vehicule || "Sans véhicule", note: insp.titre, tampon: remplissable ? `${faits} sur ${r.total}` : etape.libelle.replace(/ (par le|au) client/, ""), couleur: "#2563a8", texte: `Le bon ${bon.numero}` },
    ...pressants.slice(0, 3).map((p) => ({ id: p.id, href: `#${ancre(p.section)}`, genre: "planchette", entete: "Point", nom: p.libelle, detail: p.mesure ? avecUnite(p.mesure, p.unite) : p.section, note: p.constat || p.recommandation || "", tampon: ETATS_POINT[p.etat].libelle, couleur: COULEURS_ETAT[p.etat], texte: `${p.libelle} : ${ETATS_POINT[p.etat].libelle}` })),
  ];
  const phrase = remplissable ? (r.aVerifier ? `${client}${vehicule ? `, ${vehicule}` : ""}. Il reste ${pluriel(r.aVerifier, "point")} à vérifier.` : "Tout est vérifié : termine l'inspection.") : `${client}${vehicule ? `, ${vehicule}` : ""}. ${verrouille ? "Le bon est facturé : elle ne se modifie plus." : etape.libelle + "."}`;
  const terminer = <><button type="button" className="bon-bouton grand plein" disabled={enCours} onClick={() => changerStatut("terminer")}>{enCours ? "Un instant…" : r.aVerifier ? `Terminer (${r.aVerifier} à vérifier)` : "Terminer l'inspection"}</button><p className="doux">Chaque point doit avoir un état. « {ETATS_POINT.NA.libelle} » : sans objet pour ce véhicule.</p></>;
  const carte = (code, titre, icone, note) => <CarteBarres key={code} icone={icone} teinte={COULEURS_ETAT[code]} titre={titre} valeur={r[code]} note={note} barres={[]} />;

  return (
    <div className={remplissable ? "insp-encours" : undefined}>
      <Fiche retour={retourHorodateur ? ["/mecanicien", "Horodateur"] : [`/bons/${bon.id}`, `Bon ${numeroCourt(bon.numero)}`]}
        bandeau={{ decor: "bons", titre: insp.titre, phrase, papiers, papiersEtroit: papiers.slice(0, 2) }}
        boutons={finie && <a className="bouton-bandeau" href={`/bons/${bon.id}/inspection/${insp.id}/imprimer`} target="_blank" rel="noopener noreferrer"><Icone nom="imprimante" taille={17} /><span>Imprimer</span></a>}
        cartes={<>
          <CarteBarres icone="listePlate" teinte="#2563a8" titre="Vérifiés" valeur={`${faits} sur ${r.total}`} note={insp.technicienNom ? `par ${insp.technicienNom}` : `depuis ${jourBon(insp.creeLe)}`} barres={[]} />
          {carte("URGENT", ETATS_POINT.URGENT.libelle, "alerte", "à faire maintenant")}{carte("SURVEILLER", ETATS_POINT.SURVEILLER.libelle, "horloge", "à prévoir bientôt")}{carte("OK", ETATS_POINT.OK.libelle, "crochet", r.NA ? `et ${r.NA} sans objet` : "en bon état")}
        </>}
        cote={finie ? (
          <RapportInspection {...{ insp, points, bon, vehicule, lien, comptoir, verrouille, taux, nomEntreprise, enCours, etape }} onMajPoint={majPoint} onAjouterAuBon={ajouterAuBon} onLien={lienRapport} onEnvoye={() => router.refresh()}
            onRouvrir={modifiable ? () => changerStatut("rouvrir") : null} />
        ) : (
          <Cote titre={remplissable ? "En cours" : "Pas terminée"} sous={`commencée le ${dateHeure(insp.creeLe)}`} couleur="#2563a8">
            <div className="corps">
              {tache && !verrouille && <section className="insp-tache"><p><b>{tache.description}</b><small>{tache.autres ? `${pluriel(tache.autres, "autre")} chrono${tache.autres > 1 ? "s" : ""} en marche` : "ton temps se poinçonne ici"}</small></p><TachePoincon problemeId={tache.id} actif={!!tache.monDebut} debut={tache.monDebut} /></section>}
              <section><Champ label="Kilométrage">{modifiable ? <ChampEnregistre valeur={insp.kilometrage ?? ""} inputMode="numeric" placeholder="84 500" onEnregistrer={(v) => majEntete({ kilometrage: v })} /> : <b>{insp.kilometrage != null ? `${nombre(insp.kilometrage)} km` : "Pas noté"}</b>}</Champ></section>
              <section className="insp-sections">{sections.map((s) => { const x = resume(s.points); return <a key={s.titre} href={`#${ancre(s.titre)}`}><span>{s.titre}</span><small>{x.aVerifier ? `${x.total - x.aVerifier} / ${x.total}` : "Fait"}</small><Avancement r={x} /></a>; })}</section>
            </div>
            {remplissable && <div className="pied">{terminer}</div>}
          </Cote>
        )}
        compte={comptoir && modifiable && <><p>Commencée par erreur ?</p><button type="button" className="bon-bouton danger" disabled={enCours} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer l&apos;inspection</button></>}>
        {sections.map((s) => <PointsInspection key={s.titre} id={ancre(s.titre)} section={s} inspId={insp.id} {...{ remplissable, comptoir, seuils, historique }} {...gestes} />)}
        <Section icone="crayon" titre="Mot au client" sous="En tête du rapport.">
          {modifiable ? <ChampEnregistre multiligne aria-label="Mot au client" valeur={insp.noteGenerale ?? ""} placeholder="Véhicule en bon état général. Prévoir les pneus avant l'hiver." onEnregistrer={(v) => majEntete({ noteGenerale: v })} /> : <p style={{ whiteSpace: "pre-wrap" }}>{insp.noteGenerale || "Aucun."}</p>}
        </Section>
        {insp.mention && <p className="insp-mention">{insp.mention}</p>}
        {remplissable && <div className="insp-finir">{terminer}</div>}
      </Fiche>
      {message && <div className={`insp-avis${message.alerte ? " alerte" : ""}`} role={message.alerte ? "alert" : "status"}><Icone nom={message.alerte ? "alerte" : "crochet"} taille={18} /><span>{message.texte}</span><button type="button" onClick={() => setMessage(null)} aria-label="Fermer">×</button></div>}
    </div>
  );
}

function Avancement({ r }) {
  return <span className="insp-part" aria-hidden="true">{["URGENT", "SURVEILLER", "OK", "NA"].map((e) => r[e] > 0 && <i key={e} style={{ "--c": COULEURS_ETAT[e], width: `${(r[e] / r.total) * 100}%` }} />)}</span>;
}
