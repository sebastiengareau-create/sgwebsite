"use client";

// Le plan de l'entrepôt : une étagère par rangée, une pile de pneus par place
// occupée, son étiquette à la couleur de ce qu'il y a à faire (ETATS_PNEUS).
// Une place libre mène au nouveau jeu, à cette place.
// Styles : .pn-…, globals.css.

import Link from "next/link";
import { ETATS_PNEUS, SUR_LE_PLAN, nomPlace, texteVehicule } from "@/lib/pneusVisuel";
import { Icone } from "../components/StyleSection";

const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;
const parEmplacement = (a, b) => String(a.emplacement || "").localeCompare(String(b.emplacement || ""), "fr-CA", { numeric: true });

// occupation : occupationPlan ; etats : id → etatPneus ; choisi : id du jeu à
// côté ; trouve(jeu) : la recherche, qui fait ressortir les siens, ou null
export default function PlanPneus({ occupation, etats, choisi, trouve, peutRegler, onRegler, onOuvrir }) {
  if (!occupation.rangees.length) {
    return (
      <div className="vide">
        <span style={{ background: "color-mix(in srgb, var(--bleu) 15%, transparent)" }}><Icone nom="grille" taille={26} couleur="var(--bleu)" /></span>
        <p><b>Dessine d&apos;abord ton entrepôt</b><br />Inscris tes rangées et leur nombre de places : le plan montre alors ce qui est libre, propose une place à chaque nouveau jeu et refuse une place déjà prise.</p>
        {peutRegler ? <button type="button" className="pn-bouton" style={{ marginTop: 14 }} onClick={onRegler}>Définir le plan</button> : <p>Un gérant le fait dans Réglages.</p>}
      </div>
    );
  }
  const presents = new Set([...occupation.rangees.flatMap((r) => r.cases.flatMap((c) => c.jeux)), ...occupation.horsPlan].map((j) => etats.get(j.id).code));
  const place = (nom, jeux, cle = nom) => <Place key={cle} nom={nom} jeux={jeux} etats={etats} choisi={choisi} trouve={trouve} onOuvrir={onOuvrir} />;
  return (
    <>
      <div className="pn-legende">
        {SUR_LE_PLAN.filter((e) => presents.has(e)).map((e) => <span key={e}><i style={{ background: ETATS_PNEUS[e].couleur }} />{e === "RANGE" ? "Rangé pour plus tard" : ETATS_PNEUS[e].nom}</span>)}
        {occupation.libres > 0 && <span><i className="libre" />Place libre</span>}
      </div>
      {occupation.rangees.map((r) => {
        const prises = r.cases.filter((c) => c.jeux.length).length, libres = r.cases.length - prises;
        return (
          <div key={r.code} className="pn-rangee">
            <h2>Rangée {r.code}{r.nom && <em>{r.nom}</em>}<span>{prises} sur {r.cases.length}</span><small className={libres ? "" : "pleine"}>{libres ? pluriel(libres, "libre") : "pleine"}</small></h2>
            <div className="pn-rack">{r.cases.map((c) => place(c.nom, c.jeux))}</div>
          </div>
        );
      })}
      {occupation.horsPlan.length > 0 && (
        <div className="pn-rangee">
          <h2>Hors plan<span>{pluriel(occupation.horsPlan.length, "jeu", "jeux")} à un emplacement qui n&apos;est pas au plan</span></h2>
          <div className="pn-rack">{[...occupation.horsPlan].sort(parEmplacement).map((j) => place(j.emplacement || "—", [j], j.id))}</div>
        </div>
      )}
    </>
  );
}

function Place({ nom, jeux, etats, choisi, trouve, onOuvrir }) {
  const attenue = trouve && !jeux.some(trouve) ? " attenue" : "";
  if (!jeux.length) {
    return (
      <Link href={`/pneus/nouveau?emplacement=${encodeURIComponent(nom)}`} prefetch={false} className={`pn-place pn-libre${attenue}`} title={`${nom} : libre, y inscrire un jeu`}>
        <span className="creux"><Icone nom="plus" taille={15} /></span><b>{nom}</b><small>libre</small>
      </Link>
    );
  }
  // Deux jeux à la même place : un autre clic montre le suivant
  const rang = jeux.findIndex((j) => j.id === choisi);
  const jeu = jeux[rang < 0 ? 0 : rang], etat = etats.get(jeu.id);
  const quoi = jeux.map((j) => `${j.client.nom}, ${texteVehicule(j.vehicule)} : ${etats.get(j.id).nom.toLowerCase()}`).join(" ; ");
  return (
    <button type="button" id={`jeu-${jeu.id}`} className={`pn-place${attenue}`} aria-current={rang >= 0 || undefined} style={{ "--c": etat.couleur }} title={`${nom} : ${quoi}`} onClick={() => onOuvrir(rang < 0 ? jeu : jeux[(rang + 1) % jeux.length])}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="pile"><img src="/bandeaux/pneus-pile.webp" alt="" loading="lazy" /><i aria-hidden="true">{etat.code === "REMPLACER" ? "!" : ""}</i>{jeux.length > 1 && <u>{jeux.length} jeux</u>}</span><b>{nom}</b><small>{nomPlace(jeu.client.nom)}</small>
    </button>
  );
}
