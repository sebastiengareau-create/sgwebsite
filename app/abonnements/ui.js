"use client";

// Les pièces communes aux écrans des abonnements : une section en carte, les
// champs et les cases à cocher, l'éditeur des lignes d'un forfait, un message
// après un geste. L'en-tête et le menu : PageAbo.js. Styles : .abo-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import { arrondi, argent, lireMontant, montantLigne } from "@/lib/abonnementsCalculs";
import { Tete } from "../components/CarteDossier";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../components/ChampsAdresse";
import ChampArgent from "../components/ChampArgent";
import { envoyer } from "../components/PanneauApercu";
import SelectProvince from "../components/SelectProvince";
import { Icone } from "../components/StyleSection";

export { Icone, Link, envoyer };

// message : { texte, alerte }
export function Message({ m }) {
  return m ? <p className={`rap-message${m.alerte ? " alerte" : ""}`} role="status"><Icone nom={m.alerte ? "alerte" : "crochet"} taille={16} /><span>{m.texte}</span></p> : null;
}

// Un geste envoyé au serveur : lequel est en cours, son résultat ou son refus en
// clair, puis la page à jour. agir(cle, action, suite) → la réponse, null si refusé
export function useAgir() {
  const router = useRouter();
  const [occupe, setOccupe] = useState("");
  const [message, setMessage] = useState(null);
  async function agir(cle, action, suite) {
    setOccupe(cle);
    setMessage(null);
    try {
      const d = await action(), texte = typeof suite === "function" ? suite(d) : suite;
      setMessage(d?.avertissement ? { texte: [texte, d.avertissement].filter(Boolean).join(" "), alerte: true } : texte ? { texte } : null);
      router.refresh();
      return d;
    } catch (e) {
      setMessage({ texte: e.message, alerte: true });
      return null;
    } finally {
      setOccupe("");
    }
  }
  return { agir, occupe, message, setMessage };
}

export async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    window.prompt("Copie le lien :", texte);
    return false;
  }
}

// droite : bouton ou lien au bout de la tête ; sous : une ligne d'explication
export function Section({ icone = "liste", titre, sous, droite, id, children }) {
  return (
    <section className="bon-carte abo-carte" id={id}>
      <Tete icone={icone} titre={titre}>{droite && <span className="droite">{droite}</span>}</Tete>
      <div className="corps">{sous && <p className="doux">{sous}</p>}{children}</div>
    </section>
  );
}

// groupe : plusieurs contrôles sous le même nom (pas un seul champ)
export function Champ({ label, groupe, large, children }) {
  const classe = `abo-champ${large ? " large" : ""}`, nom = <span className="etiquette">{label}</span>;
  return groupe ? <div className={classe} role="group">{nom}{children}</div> : <label className={classe}>{nom}{children}</label>;
}

export function Case({ coche, onChange, disabled, aide, children }) {
  return <label className="abo-case"><input type="checkbox" checked={coche} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span>{children}{aide && <small>{aide}</small>}</span></label>;
}

// [libellé, valeur] : les lignes sans valeur sont laissées de côté
export function Details({ paires }) {
  return <dl>{paires.filter(([, v]) => v != null && v !== "" && v !== false).map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>;
}

export const Refus = ({ texte }) => (texte ? <p className="abo-refus" role="alert"><Icone nom="alerte" taille={16} />{texte}</p> : null);

// Une adresse web s'ouvre d'un clic ; le reste s'affiche tel quel
export const adresseWeb = (v) => (/^https?:\/\//i.test(v || "") ? <a href={v} target="_blank" rel="noreferrer">{v.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</a> : v);

// « 2026-12-01 » (ou date) → « 1er déc. 2026 »
export function dateCourte(d) {
  if (!d) return "";
  const [a, m, j] = String(d).slice(0, 10).split("-").map(Number);
  return `${j === 1 ? "1er" : j} ${["janv.", "févr.", "mars", "avr.", "mai", "juin", "juill.", "août", "sept.", "oct.", "nov.", "déc."][m - 1]} ${a}`;
}
// « 12 déc. 2026, 14 h 05 »
export function dateHeure(d) {
  if (!d) return "";
  return new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d)).replace(/^1 /, "1er ");
}

// ---------- Les lignes d'un forfait ou d'une facture ----------

export const LIGNE_VIDE = { description: "", quantite: "1", prixUnitaire: "" };
const quantiteDe = (l) => (l.quantite === "" ? 1 : lireMontant(l.quantite) || 0);
// Lignes de l'éditeur → nombres, pour un aperçu
export const lireLignes = (lignes) => lignes.map((l) => ({ description: l.description, quantite: quantiteDe(l), prixUnitaire: lireMontant(l.prixUnitaire) || 0 }));
export const totalLignes = (lignes) => arrondi(lireLignes(lignes).reduce((s, l) => s + montantLigne(l), 0));
// Lignes enregistrées → lignes de l'éditeur
export const lignesEditeur = (lignes) => (lignes?.length ? lignes.map((l) => ({ description: l.description, quantite: String(l.quantite).replace(".", ","), prixUnitaire: Number(l.prixUnitaire).toFixed(2) })) : [LIGNE_VIDE]);

// lignes : [{ description, quantite, prixUnitaire }], textes tels que saisis
export function EditeurLignes({ lignes, onChange, suffixe = "" }) {
  const maj = (i, champ, v) => onChange(lignes.map((l, j) => (j === i ? { ...l, [champ]: v } : l)));
  return (
    <div className="abo-lignes">
      {lignes.map((l, i) => (
        <div key={i}>
          <input className="champ" value={l.description} onChange={(e) => maj(i, "description", e.target.value)} placeholder={i === 0 ? "Forfait de base" : "Option, utilisateur supplémentaire…"} aria-label={`Ligne ${i + 1} : description`} />
          <input className="champ qte" value={l.quantite} onChange={(e) => maj(i, "quantite", e.target.value)} inputMode="decimal" aria-label={`Ligne ${i + 1} : quantité`} title="Quantité" />
          <ChampArgent className="champ" value={l.prixUnitaire} onChange={(e) => maj(i, "prixUnitaire", e.target.value)} placeholder="0,00 $" aria-label={`Ligne ${i + 1} : prix`} />
          <button type="button" onClick={() => onChange(lignes.filter((_, j) => j !== i))} disabled={lignes.length === 1} aria-label={`Retirer la ligne ${i + 1}`} title="Retirer la ligne"><Icone nom="poubelle" taille={16} /></button>
        </div>
      ))}
      <footer><button type="button" className="bon-bouton" onClick={() => onChange([...lignes, LIGNE_VIDE])}><Icone nom="plus" taille={15} />Une autre ligne</button><span>Total <b>{argent(totalLignes(lignes))}</b>{suffixe && ` ${suffixe}`}</span></footer>
    </div>
  );
}

// ---------- Les coordonnées d'un client ----------

const CHAMPS_CLIENT = ["nom", "telephone", "courriel", "adresse", "ville", "province", "codePostal"];
export const clientVide = (c = {}) => ({ ...Object.fromEntries(CHAMPS_CLIENT.map((k) => [k, c[k] || ""])), province: c.province || PROVINCE_DEFAUT });

// Pour ModifierCoordonnees : { valeurs, changer, envoyer, erreur, enCours }
export function useCoordonnees(adresse, methode, client, onFait) {
  const [valeurs, setValeurs] = useState(() => clientVide(client));
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  async function envoyerFiche(e) {
    e?.preventDefault();
    setErreur("");
    setEnCours(true);
    try {
      onFait(await envoyer(adresse, methode, valeurs));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }
  return { valeurs, changer: (v) => setValeurs((avant) => ({ ...avant, ...v })), envoyer: envoyerFiche, erreur, enCours };
}

// Les mêmes champs dans un plus grand formulaire (nouvel abonnement)
export function ChampsClient({ v, changer }) {
  const mettre = (cle) => (valeur) => changer({ [cle]: valeur }), champ = (cle) => ({ className: "champ", value: v[cle], onChange: (e) => changer({ [cle]: e.target.value }) });
  const remplir = remplisseurAdresse({ ville: v.ville, setAdresse: mettre("adresse"), setVille: mettre("ville"), setProvince: mettre("province"), setCodePostal: mettre("codePostal") });
  return (
    <div className="abo-champs">
      <Champ label="Nom de l'entreprise ou du client *" large><input autoComplete="off" {...champ("nom")} /></Champ>
      <Champ label="Courriel"><input type="email" {...champ("courriel")} /></Champ>
      <Champ label="Téléphone"><input type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} /></Champ>
      <Champ label="Adresse" groupe large><ChampAdresse className="champ" valeur={v.adresse} onChange={mettre("adresse")} onChoisir={remplir.onChoisir} /></Champ>
      <Champ label="Ville" groupe><ChampVille className="champ" valeur={v.ville} onChange={mettre("ville")} codePostal={v.codePostal} /></Champ>
      <Champ label="Province" groupe><SelectProvince className="champ" valeur={v.province} onChange={mettre("province")} /></Champ>
      <Champ label="Code postal" groupe><ChampCodePostal className="champ" valeur={v.codePostal} onChange={mettre("codePostal")} onSecteur={remplir.onSecteur} /></Champ>
    </div>
  );
}
