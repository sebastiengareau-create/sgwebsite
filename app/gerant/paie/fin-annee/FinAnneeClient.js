"use client";

// Les feuillets de l'année : ce qui manque aux dossiers des employés, le
// fichier T4 pour l'Agence du revenu du Canada, les copies à remettre, et les
// RL-1 à recopier dans Mon dossier tant que le logiciel n'est pas certifié.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { jourEcrit, rond } from "@/lib/comptaVisuel";
import { argent } from "@/lib/format";
import { pluriel } from "@/lib/bonsVisuel";
import { CODES_DENTAIRES, nomFamilleDe, prenomDe } from "@/lib/nomsFeuillets";
import CarteBarres from "../../../components/CarteBarres";
import { Cote, Liste, RienIci } from "../../../components/CadrePage";
import { Champ, Details, Icone, Link, Section, envoyer, useAgir } from "../../../components/PiecesPage";
import { Avatar } from "../../../components/StyleSection";
import PagePaie from "../PagePaie";

const C = { BLEU: "#2563a8", ROUGE: "#c0392b", VERT: "#2f8f4f", AMBRE: "#b7791f" };

export default function FinAnneeClient({ annee, annees, aujourdhui, echeance, bloquants, aVerifier, codeDentaireDefaut, employes, t4, rl1, nbRelevesBrouillon }) {
  const router = useRouter(), { agir, occupe, message } = useAgir();
  const [codeDefaut, setCodeDefaut] = useState(codeDentaireDefaut);
  const pret = bloquants.length === 0 && t4.nb > 0, incomplets = employes.filter((e) => !e.nasOk || !e.adresseOk).length, jours = Math.round((Date.parse(echeance) - Date.parse(aujourdhui)) / 86400000), encours = annee >= Number(aujourdhui.slice(0, 4));
  const sommaire = `/gerant/paie/feuillets?annee=${annee}`, copies = `/api/paie/fin-annee/t4-copies?annee=${annee}`;
  const changerCode = (v) => { setCodeDefaut(Number(v)); agir("code", () => envoyer("/api/paie/fin-annee/reglages", "PUT", { codeDentaireDefaut: Number(v) }), "Assurance dentaire par défaut enregistrée."); };
  const etape = !t4.nb ? `Aucune paie versée en ${annee}.` : bloquants.length ? `${pluriel(bloquants.length, "chose")} à corriger avant de produire les T4.` : encours ? `L'année n'est pas finie : les feuillets se produisent en janvier ${annee + 1}.` : `Tout est prêt : ${pluriel(t4.nb, "feuillet")} à transmettre.`;
  return (
    <PagePaie actif="fin-annee" message={message}
      bandeau={{ titre: `T4 et RL-1 de ${annee}`, phrase: etape, papiers: [
        { id: "t4", href: "#t4", entete: "T4", nom: "Agence du revenu du Canada", montant: t4.nb ? rond(t4.revenus) : "", tampon: pret ? "Prêt" : "À corriger", couleur: pret ? C.VERT : C.ROUGE, texte: "Le fichier T4" },
        { id: "rl1", href: "#rl1", entete: "RL-1", nom: "Revenu Québec", detail: rl1.certifie ? "Fichier à transmettre" : "À recopier dans Mon dossier", tampon: pluriel(t4.nb, "feuillet"), couleur: C.BLEU, texte: "Les RL-1" },
        { id: "re", href: "/gerant/paie/releves-emploi", entete: "Départs", nom: "Relevés d'emploi", tampon: nbRelevesBrouillon ? `${nbRelevesBrouillon} à terminer` : "À jour", couleur: nbRelevesBrouillon ? C.AMBRE : C.VERT, texte: "Relevés d'emploi" },
      ] }}
      cartes={<>
        <CarteBarres icone="calendrier" teinte={!encours && jours < 0 ? C.ROUGE : C.BLEU} titre="À remettre avant" valeur={jourEcrit(echeance)} note={encours ? `en ${annee + 1}` : jours > 0 ? `dans ${pluriel(jours, "jour")}` : jours === 0 ? "aujourd'hui" : "la date est passée"} barres={[]} />
        <CarteBarres icone="document" teinte={C.BLEU} titre="Feuillets" valeur={t4.nb} note={`payés en ${annee}`} barres={[]} />
        <CarteBarres icone={incomplets ? "alerte" : "crochet"} teinte={incomplets ? C.ROUGE : C.VERT} titre="Dossiers" valeur={incomplets ? `${incomplets} à compléter` : "Complets"} note="NAS et adresse" barres={[]} />
        <CarteBarres icone="banque" teinte={C.VERT} titre="Revenus d'emploi" valeur={rond(t4.revenus)} note={`impôt fédéral ${rond(t4.impot)}`} barres={[]} />
      </>}>
      <form className="par-periode"><div className="puces" role="group" aria-label="Année">{annees.map((a) => <button key={a} type="button" aria-pressed={a === annee} onClick={() => router.push(`?annee=${a}`)}>{a}</button>)}</div></form>
      <Liste nom="Les employés"
        apercu={(
          <Cote titre="Transmettre les T4" sous="à l'Agence du revenu du Canada" couleur={pret ? C.VERT : C.ROUGE}>
            <div className="corps" id="t4">
              {bloquants.length > 0 && <section><b>À corriger d&apos;abord</b><ul className="fin-points alerte">{bloquants.map((b) => <li key={b}>{b}</li>)}</ul></section>}
              {aVerifier.length > 0 && <section><b>À vérifier</b><ul className="fin-points">{aVerifier.map((b) => <li key={b}>{b}</li>)}</ul></section>}
              {t4.nb > 0 && <section><Details paires={[["Revenus d'emploi (14)", argent(t4.revenus)], ["Impôt fédéral (22)", argent(t4.impot)], ["Assurance-emploi, ta part comprise", argent(t4.ae + t4.aeEmployeur)]]} /></section>}
              <section><ol className="fin-points">
                <li>Télécharge le fichier. Il contient les NAS : garde-le en lieu sûr.</li>
                <li>Téléverse-le par le Transfert de fichiers par Internet de l&apos;ARC, dans Mon dossier d&apos;entreprise. Au-delà de 5 feuillets, c&apos;est obligatoire.</li>
                <li>Garde le numéro de confirmation.</li>
                <li>Remets deux copies à chacun, en main propre ou par la poste. Par courriel, il faut son accord.</li>
              </ol></section>
            </div>
            <div className="pied">
              {pret ? <a className="bon-bouton grand plein" href={`/api/paie/fin-annee/t4-xml?annee=${annee}`}><Icone nom="sortie" taille={17} />Télécharger le fichier T4</a> : <button type="button" className="bon-bouton grand plein" disabled>Télécharger le fichier T4</button>}
              {t4.nb > 0 && <a className="bon-bouton grand" href={copies} target="_blank" rel="noopener noreferrer">Copies des employés</a>}
              <Link className="bon-bouton grand" href={sommaire}>Sommaire</Link>
            </div>
          </Cote>
        )}>
        <div className="fin-tete"><h2>Ce qui ira sur les feuillets</h2>{employes.length > 0 && <Champ label="Assurance dentaire de tous"><select className="champ" value={codeDefaut} disabled={!!occupe} onChange={(e) => changerCode(e.target.value)}>{Object.entries(CODES_DENTAIRES).map(([code, nom]) => <option key={code} value={code}>{code}. {nom}</option>)}</select></Champ>}</div>
        {employes.map((e) => <Employe key={e.id} e={e} codeDefaut={codeDefaut} {...{ agir, occupe }} />)}
        {!employes.length && <RienIci icone="document">Aucune paie versée en {annee}.</RienIci>}
      </Liste>
      <div id="rl1" className="adm-ancre" style={{ marginTop: 12 }}>
        <Section icone="document" titre="RL-1 pour Revenu Québec" droite={<Link className="bon-bouton" href={sommaire}>Montants à recopier</Link>}
          sous={rl1.certifie ? "Le logiciel est certifié par Revenu Québec pour cette année." : "Revenu Québec n'accepte un fichier que d'un logiciel certifié pour l'année, et kontrolshop attend sa certification. D'ici là, recopie les montants du sommaire dans Mon dossier pour les entreprises : il produit aussi les copies des employés."}>
          {!rl1.numeroRqValide && <p className="abo-refus"><Icone nom="alerte" taille={16} /><span>Ton numéro de Revenu Québec manque (10 chiffres, RS, puis 4 chiffres). Il s&apos;inscrit dans les <Link href="/gerant/parametres">Paramètres</Link>.</span></p>}
        </Section>
      </div>
    </PagePaie>
  );
}

// Une personne : son nom tel qu'il ira sur les feuillets, et son assurance dentaire
function Employe({ e, codeDefaut, agir, occupe }) {
  const depart = { nomFamille: e.nomFamille, prenom: e.prenom, codeDentaireT4: String(e.codeDentaireT4) };
  const [v, setV] = useState(depart), change = JSON.stringify(v) !== JSON.stringify(depart), champ = (cle) => ({ value: v[cle], onChange: (ev) => setV({ ...v, [cle]: ev.target.value }) });
  const manque = [!e.nasOk && "son NAS", !e.adresseOk && "son adresse"].filter(Boolean);
  const enregistrer = (ev) => { ev.preventDefault(); agir(e.id, () => envoyer(`/api/paie/fin-annee/employes/${e.id}`, "PATCH", v), `Feuillets de ${e.nom} enregistrés.`); };
  return (
    <form className="fin-employe" onSubmit={enregistrer}>
      <Avatar nom={e.nom} taille={38} />
      <p><b>{e.nom}</b>{manque.length ? <Link href={`/gerant/employes/${e.id}`}>Il manque {manque.join(" et ")}</Link> : <small>{argent(e.revenus)}</small>}</p>
      <div className="abo-champs">
        <Champ label="Nom de famille"><input className="champ" placeholder={nomFamilleDe(e.nom)} {...champ("nomFamille")} /></Champ>
        <Champ label="Prénom"><input className="champ" placeholder={prenomDe(e.nom)} {...champ("prenom")} /></Champ>
        <Champ label="Assurance dentaire"><select className="champ" {...champ("codeDentaireT4")}><option value="">Comme les autres ({codeDefaut})</option>{Object.entries(CODES_DENTAIRES).map(([c, nom]) => <option key={c} value={c}>{c}. {nom}</option>)}</select></Champ>
      </div>
      {change && <button type="submit" className="bon-bouton plein" disabled={!!occupe}>{occupe === e.id ? "Un instant…" : "Enregistrer"}</button>}
    </form>
  );
}
