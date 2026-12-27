"use client";

// Le client du nouveau bon, d'une soumission ou d'un rendez-vous : cherché parmi les dossiers (nom, téléphone, plaque
// ou NIV), ou nouveau. Le formulaire garde
// les valeurs.

import { useEffect, useMemo, useRef, useState } from "react";
import { formaterTelephone } from "@/lib/telephone";
import { correspondRecherche } from "@/lib/recherche";
import { libelleVehicule } from "@/lib/vehicules";
import { CLIENT } from "@/lib/client";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { pluriel } from "@/lib/bonsVisuel";
import { ChampAdresse, ChampVille, ChampCodePostal, remplisseurAdresse } from "../../components/ChampsAdresse";
import SelectProvince from "../../components/SelectProvince";
import { Avatar, Icone } from "../../components/StyleSection";

export const CLIENT_VIDE = { nom: "", telephone: "", courriel: "", adresse: "", ville: "", province: PROVINCE_DEFAUT, codePostal: "", garantieProlongee: "" };
const MONTRES = 60; // au-delà, préciser la recherche

const Champ = ({ nom, id, children }) => <div><label className="etiquette" htmlFor={`nbon-${id}`}>{nom}</label>{children}</div>;

// clients : tous les dossiers ; choisi : le dossier choisi, avec ses bons non
// facturés ; passage : client de passage (comptoir) ; nouveau : { nom,
// telephone, courriel, adresse, ville, province, codePostal,
// garantieProlongee } ; changer(morceau) ; onChoisir(client) ; onChanger : en
// prendre un autre. sans : champs qui ne s'enregistrent pas ici ; completer :
// demander ce qui manque au dossier du client choisi ; coordonnees : toutes les
// montrer ; note : sous celles d'un nouveau client ; nomAffiche, onNom(nom) :
// son nom corrigé sur ce document seulement
export default function ClientDuBon({ clients, choisi, passage, comptoir, nouveau: v, changer, onChoisir, onPassage, onChanger, sans = [], completer = true, coordonnees, note, nomAffiche, onNom }) {
  const [ouverte, setOuverte] = useState(false), [vise, setVise] = useState(-1);
  const [nomEcrit, setNomEcrit] = useState(null); // le nom en train d'être corrigé
  const boite = useRef(null);
  useEffect(() => {
    const dehors = (e) => { if (!boite.current?.contains(e.target)) setOuverte(false); };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, []);

  const trouves = useMemo(() => {
    const q = v.nom.trim().toLowerCase();
    if (!q) return clients;
    // Aussi par la plaque ou le NIV d'un de ses véhicules, ou par son téléphone
    const serre = q.replace(/[\s-]/g, ""), chiffres = q.replace(/\D/g, "");
    return clients.filter((c) => correspondRecherche(q, c.nom)
      || (serre.length >= 3 && c.vehicules.some((x) => [x.plaque, x.niv].some((y) => y && y.toLowerCase().replace(/[\s-]/g, "").includes(serre))))
      || (chiffres.length >= 4 && (c.telephone || "").replace(/\D/g, "").includes(chiffres)));
  }, [v.nom, clients]);

  const champ = (nom) => ({ id: `nbon-${nom}`, className: "champ", value: v[nom], onChange: (e) => changer({ [nom]: e.target.value }) });
  const courriel = (aide) => <Champ nom="Courriel" id="courriel"><input type="email" {...champ("courriel")} placeholder={aide} /></Champ>;
  const garantie = <Champ nom="Garantie prolongée, numéro de contrat" id="garantieProlongee"><input {...champ("garantieProlongee")} placeholder="Facultatif" /></Champ>;

  if (choisi) {
    const nom = nomAffiche || choisi.nom, corriger = () => { onNom(nomEcrit.trim() || choisi.nom); setNomEcrit(null); };
    const lieu = coordonnees ? [choisi.adresse, [choisi.ville, choisi.province, choisi.codePostal].filter(Boolean).join(" ")].filter(Boolean).join(", ") : "";
    const bons = CLIENT.avertirBonNonFacture ? choisi.bons || [] : [];
    return (
      <>
        <div className="choisi">
          <Avatar nom={nom} taille={42} />
          <div>
            {nomEcrit === null ? <b>{nom}</b> : (
              <div className="nom-ecrit">
                <input className="champ" autoFocus aria-label="Nom sur ce document" value={nomEcrit} placeholder={choisi.nom} onChange={(e) => setNomEcrit(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); corriger(); } if (e.key === "Escape") setNomEcrit(null); }} />
                <button type="button" className="bon-bouton" onClick={corriger}>OK</button>
                <button type="button" className="bon-lien" onClick={() => setNomEcrit(null)}>Annuler</button>
              </div>
            )}
            {nom !== choisi.nom && nomEcrit === null && <span>Nom sur ce document seulement. Au dossier : {choisi.nom}</span>}
            <span>{[choisi.telephone, coordonnees ? choisi.courriel : choisi.ville].filter(Boolean).join(" · ") || (lieu ? "" : "Client au dossier")}</span>
            {lieu && <span>{lieu}</span>}
            {choisi.garantieProlongee && <span>Garantie prolongée no {choisi.garantieProlongee}</span>}
          </div>
          {onNom && nomEcrit === null && <button type="button" className="bon-bouton corriger-nom" onClick={() => setNomEcrit(nom)} title="Corriger le nom sur ce document" aria-label="Corriger le nom sur ce document"><Icone nom="crayon" taille={15} /></button>}
          <button type="button" className="bon-bouton" onClick={onChanger}>Changer</button>
        </div>
        {bons.length > 0 && (
          <p className="prevenir"><Icone nom="alerte" taille={17} /><span>{bons.length > 1 ? "Bons pas encore facturés" : "Un bon pas encore facturé"} : {bons.map((b, i) => <span key={b.id}>{i > 0 && ", "}<a href={`/bons/${b.id}`} target="_blank" rel="noreferrer">{b.numero}</a></span>)}</span></p>
        )}
        {completer && (!choisi.courriel || (!choisi.garantieProlongee && !comptoir)) && (
          <div className="champs">
            {!choisi.courriel && courriel("Facultatif, gardé à son dossier")}
            {!choisi.garantieProlongee && !comptoir && garantie}
          </div>
        )}
      </>
    );
  }
  if (passage) {
    return (
      <div className="choisi">
        <span className="rond"><Icone nom="personne" taille={22} /></span>
        <div><b>Client de passage</b><span>Sans dossier. Le nom peut se corriger sur la facture.</span></div>
        <button type="button" className="bon-bouton" onClick={onChanger}>Changer</button>
      </div>
    );
  }

  const montres = trouves.slice(0, MONTRES), prendre = (c) => { setOuverte(false); setVise(-1); onChoisir(c); };
  const touche = (e) => {
    if (e.key === "Escape") return setOuverte(false);
    if (!ouverte || !montres.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setVise((n) => (n + (e.key === "ArrowDown" ? 1 : montres.length + (n < 0 ? 1 : 0) - 1)) % montres.length); }
    if (e.key === "Enter" && montres[vise]) { e.preventDefault(); prendre(montres[vise]); }
  };
  const remplir = remplisseurAdresse({
    ville: v.ville, setAdresse: (adresse) => changer({ adresse }), setVille: (ville) => changer({ ville }), setProvince: (province) => changer({ province }), setCodePostal: (codePostal) => changer({ codePostal }),
  });
  return (
    <>
      <div className="chercher" ref={boite} onBlur={(e) => { if (e.relatedTarget && !boite.current.contains(e.relatedTarget)) setOuverte(false); }}>
        <Icone nom="loupe" taille={18} />
        <input required role="combobox" aria-expanded={ouverte} aria-controls="clients-trouves" aria-label="Nom du client" autoComplete="off" className="champ" value={v.nom} placeholder="Nom, téléphone ou plaque"
          onChange={(e) => { changer({ nom: e.target.value }); setOuverte(true); setVise(-1); }} onFocus={() => setOuverte(true)} onKeyDown={touche} />
        {ouverte && (trouves.length > 0 || v.nom.trim()) && (
          <div className="trouves" id="clients-trouves" role="listbox" aria-label="Clients">
            <p>{trouves.length ? `${pluriel(trouves.length, "client")} au dossier` : "Aucun client de ce nom"}</p>
            {montres.map((c, i) => (
              <button type="button" role="option" aria-selected={i === vise} key={c.id} onClick={() => prendre(c)}>
                <Avatar nom={c.nom} taille={32} />
                <span><b>{c.nom}</b><small>{[c.telephone, c.vehicules[0] && libelleVehicule(c.vehicules[0]), c.vehicules.length > 1 && `+${c.vehicules.length - 1}`].filter(Boolean).join(" · ") || c.ville || "Sans véhicule"}</small></span>
              </button>
            ))}
            {trouves.length > MONTRES && <p>Écris quelques lettres pour voir les autres.</p>}
            {v.nom.trim() && <button type="button" className="neuf" onClick={() => setOuverte(false)}><Icone nom="utilisateurPlus" taille={18} /><span><b>Nouveau client : {v.nom.trim()}</b></span></button>}
          </div>
        )}
      </div>
      {comptoir && !v.nom.trim() && <button type="button" className="bon-plus" onClick={() => { setOuverte(false); onPassage(); }}>Client de passage, sans dossier</button>}
      {/* Ses coordonnées, dès qu'un nom est écrit : son dossier se crée avec le bon */}
      {v.nom.trim() && !ouverte && (
        <div className="champs">
          <Champ nom="Téléphone" id="telephone"><input type="tel" {...champ("telephone")} onBlur={(e) => changer({ telephone: formaterTelephone(e.target.value) })} /></Champ>
          {!sans.includes("courriel") && courriel("Pour le bon et la facture")}
          <Champ nom="Adresse" id="adresse"><ChampAdresse id="nbon-adresse" valeur={v.adresse} onChange={(adresse) => changer({ adresse })} onChoisir={remplir.onChoisir} className="champ" /></Champ>
          <Champ nom="Ville" id="ville"><ChampVille id="nbon-ville" valeur={v.ville} onChange={(ville) => changer({ ville })} codePostal={v.codePostal} className="champ" /></Champ>
          {!sans.includes("province") && <Champ nom="Province" id="province"><SelectProvince id="nbon-province" valeur={v.province} onChange={(province) => changer({ province })} className="champ" /></Champ>}
          <Champ nom="Code postal" id="codePostal"><ChampCodePostal id="nbon-codePostal" valeur={v.codePostal} onChange={(codePostal) => changer({ codePostal })} onSecteur={remplir.onSecteur} className="champ" /></Champ>
          {!comptoir && !sans.includes("garantieProlongee") && garantie}
          {note && <p>{note}</p>}
        </div>
      )}
    </>
  );
}
