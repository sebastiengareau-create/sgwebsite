"use client";

// Entreprise : le nom, l'adresse et les conditions imprimés sur les documents
// et les courriels. Le papier à lettres du bandeau change à mesure qu'on écrit.

import { useState } from "react";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { formaterTelephone } from "@/lib/telephone";
import CarteBarres from "../../../components/CarteBarres";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../../components/ChampsAdresse";
import { Page, Tuiles } from "../../../components/CadrePage";
import { BarreEnregistrer, Champ, Icone, Section, envoyer, useAgir } from "../../../components/PiecesPage";
import SelectProvince from "../../../components/SelectProvince";

const VERT = "#2f8f4f", AMBRE = "#b7791f", BLEU = "#2563a8";
const CHAMPS = ["nomEntreprise", "adresseLigne1", "ville", "province", "codePostal", "telephone", "courriel", "conditionsGenerales"];

export default function InfosEntrepriseClient({ depart, modele, liens }) {
  const [base, setBase] = useState(() => ({ ...Object.fromEntries(CHAMPS.map((c) => [c, depart[c] || ""])), province: depart.province || PROVINCE_DEFAUT }));
  const [r, setR] = useState(base);
  const { agir, occupe, message, setMessage } = useAgir();
  const maj = (x) => { setR((avant) => ({ ...avant, ...x })); setMessage(null); };
  const remplir = remplisseurAdresse({ ville: r.ville, setAdresse: (v) => maj({ adresseLigne1: v }), setVille: (v) => maj({ ville: v }), setProvince: (v) => maj({ province: v }), setCodePostal: (v) => maj({ codePostal: v }) });
  const ligne2 = [r.ville.trim(), r.province].filter(Boolean).join(", "), crochets = (r.conditionsGenerales.match(/\[[^\]]*\]/g) || []).length;

  async function enregistrer() {
    if (!r.nomEntreprise.trim()) return setMessage({ texte: "Inscris le nom de l'entreprise.", alerte: true });
    // adresseLigne2 : la ligne imprimée sur les documents (lib/config.js)
    if (await agir("entreprise", () => envoyer("/api/administrateur/entreprise", "PATCH", { ...r, adresseLigne2: ligne2 }), "Enregistré.")) setBase(r);
  }

  const papiers = [
    { id: "lettre", href: "#coordonnees", entete: "En-tête", nom: r.nomEntreprise || "Ton entreprise", detail: [r.adresseLigne1, ligne2].filter(Boolean).join(", ") || "Adresse à inscrire", note: [r.telephone, r.courriel].filter(Boolean).join(" · "), texte: "Ce qui est en tête des documents" },
    { id: "conditions", href: "#conditions", entete: "Conditions", nom: r.conditionsGenerales.trim() ? "Imprimées" : "Aucune", detail: r.conditionsGenerales.trim().slice(0, 70), tampon: crochets ? "À compléter" : null, couleur: "#a05f00", texte: "Conditions générales" },
  ];
  const carte = (icone, titre, valeur, note, href, oui = true) => <CarteBarres icone={icone} teinte={oui ? BLEU : AMBRE} titre={titre} valeur={valeur} note={note} href={href} barres={[]} />;
  return (
    <Page bandeau={{ decor: "lettres", titre: "Entreprise", phrase: "Ce que tes clients voient en tête des factures, des lettres et des courriels.", papiers }}
      menu={<Tuiles nom="Configuration" actif="/gerant/administrateur/entreprise" liens={liens} />}
      cartes={<>
        {carte("epingle", "Adresse", r.ville || "À inscrire", r.adresseLigne1 || "rue et numéro", "#coordonnees", !!(r.ville && r.adresseLigne1))}
        {carte("telephone", "Téléphone", r.telephone || "À inscrire", "pour te joindre", "#coordonnees", !!r.telephone)}
        {carte("courriel", "Courriel", r.courriel ? "Inscrit" : "À inscrire", r.courriel || "imprimé sur les documents", "#coordonnees", !!r.courriel)}
        <CarteBarres icone="presse" teinte={!r.conditionsGenerales.trim() || crochets ? AMBRE : VERT} titre="Conditions générales" valeur={crochets ? "À compléter" : r.conditionsGenerales.trim() ? "Imprimées" : "Aucune"} note={crochets ? `${crochets} passages entre crochets` : "au bas des documents"} href="#conditions" barres={[]} />
      </>}>
      <div className="abo-colonnes">
        <div>
          <Section id="coordonnees" icone="immeuble" titre="Coordonnées">
            <div className="abo-champs">
              <Champ label="Nom de l'entreprise" large><input className="champ" value={r.nomEntreprise} onChange={(e) => maj({ nomEntreprise: e.target.value })} /></Champ>
              <Champ label="Adresse" large><ChampAdresse className="champ" valeur={r.adresseLigne1} onChange={(v) => maj({ adresseLigne1: v })} onChoisir={remplir.onChoisir} placeholder="880, rang Sainte-Philomène" /></Champ>
              <Champ label="Ville"><ChampVille className="champ" valeur={r.ville} onChange={(v) => maj({ ville: v })} codePostal={r.codePostal} /></Champ>
              <Champ label="Province"><SelectProvince className="champ" valeur={r.province} onChange={(v) => maj({ province: v })} /></Champ>
              <Champ label="Code postal"><ChampCodePostal className="champ" valeur={r.codePostal} onChange={(v) => maj({ codePostal: v })} onSecteur={remplir.onSecteur} placeholder="J0K 0E8" /></Champ>
              <Champ label="Téléphone"><input className="champ" type="tel" value={r.telephone} onChange={(e) => maj({ telephone: e.target.value })} onBlur={(e) => maj({ telephone: formaterTelephone(e.target.value) })} placeholder="438-555-1234" /></Champ>
              <Champ label="Courriel, au besoin" large><input className="champ" type="email" value={r.courriel} onChange={(e) => maj({ courriel: e.target.value })} placeholder="info@garage.com" /></Champ>
            </div>
          </Section>
        </div>
        <div>
          <Section id="conditions" icone="presse" titre="Conditions générales" sous="En petits caractères au bas de la soumission, du bon de travail et de la facture. Vide, rien n'est imprimé.">
            {!r.conditionsGenerales.trim() && <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => maj({ conditionsGenerales: modele })}><Icone nom="document" taille={16} />Partir du texte suggéré</button></div>}
            <Champ label="Texte"><textarea className="champ" rows={13} value={r.conditionsGenerales} onChange={(e) => maj({ conditionsGenerales: e.target.value })} /></Champ>
            {crochets > 0 && <p className="abo-avis" style={{ "--c": AMBRE }}><Icone nom="alerte" taille={17} /><span>Des passages entre crochets restent à remplir : délais, montants.</span></p>}
          </Section>
        </div>
      </div>
      <BarreEnregistrer n={CHAMPS.filter((c) => r[c] !== base[c]).length} occupe={!!occupe} message={message} onEnregistrer={enregistrer} onAnnuler={() => { setR(base); setMessage(null); }} />
    </Page>
  );
}
