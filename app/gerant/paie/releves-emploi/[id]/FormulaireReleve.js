"use client";

// Un relevé d'emploi : ce que les paies ont rempli, à vérifier et compléter à
// gauche (raison, retour prévu, sommes versées au départ) ; à droite, ce qui
// manque, puis le fichier pour RE Web et son numéro de série.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { pluriel } from "@/lib/bonsVisuel";
import { jourAbrege, rond } from "@/lib/comptaVisuel";
import { argent } from "@/lib/format";
import { CODES_AUTRES_SOMMES, CODES_RAPPEL, CODES_VACANCES, LIBELLES_PERIODE, MAX_PERIODES, RAISONS, periodesDePaie } from "@/lib/releveEmploiCalculs";
import CarteBarres from "@/app/components/CarteBarres";
import ChampArgent from "@/app/components/ChampArgent";
import { Cote, Fiche } from "@/app/components/CadrePage";
import { BarreEnregistrer, Case, Champ, Details, Icone, Link, Section, dateCourte, envoyer, useAgir } from "@/app/components/PiecesPage";

const C = { BLEU: "#2563a8", VERT: "#2f8f4f", AMBRE: "#b7791f", ROUGE: "#c0392b" }, LISTE = "/gerant/paie/releves-emploi";
const montant = (e) => e.target.value.replace(",", ".");
const Choix = ({ codes, vide, avecCode = true, ...reste }) => <select className="champ" {...reste}>{vide && <option value="">{vide}</option>}{Object.entries(codes).map(([code, nom]) => <option key={code} value={code}>{avecCode ? `${code}. ` : ""}{nom}</option>)}</select>;

export default function FormulaireReleve({ initial, erreursInitiales, employe, employeur }) {
  const router = useRouter(), { agir, occupe, message, setMessage } = useAgir();
  const [r, setR] = useState(initial), [garde, setGarde] = useState(initial), [erreurs, setErreurs] = useState(erreursInitiales), [modifie, setModifie] = useState(false), [soumettre, setSoumettre] = useState(false), [numeroSerie, setNumeroSerie] = useState(initial.numeroSerie || "");
  const api = `/api/paie/releves-emploi/${r.id}`, transmis = r.statut === "TRANSMIS", pret = !modifie && !erreurs.length;
  const maj = (champs) => { setR((x) => ({ ...x, ...champs })); setModifie(true); setMessage(null); };
  const champ = (cle) => ({ className: "champ", value: r[cle], onChange: (e) => maj({ [cle]: e.target.value }) }), ligne = (cle, i, champs) => maj({ [cle]: r[cle].map((x, n) => (n === i ? { ...x, ...champs } : x)) }), retirer = (cle, i) => maj({ [cle]: r[cle].filter((_, n) => n !== i) });
  const periodes = useMemo(() => (/^\d{4}-\d{2}-\d{2}$/.test(r.finDernierePeriode || "") ? periodesDePaie(r.typePeriode, r.finDernierePeriode, null) : []), [r.typePeriode, r.finDernierePeriode]);
  const gains = r.gainsParPeriode, total = gains.reduce((s, g) => s + (Number(g) || 0), 0), zeros = gains.filter((g) => !(Number(g) > 0)).length, max = MAX_PERIODES[r.typePeriode], nom = `${employe.prenom} ${employe.nomFamille}`.trim() || employe.nom, v = r.vacances;

  const enregistrer = async () => {
    const d = await agir("garder", () => envoyer(api, "PUT", r), (x) => (x.erreurs.length ? "Enregistré. Il reste des points à corriger." : "Enregistré. Le relevé est prêt pour RE Web."));
    if (d) { setR(d.releve); setGarde(d.releve); setErreurs(d.erreurs); setModifie(false); }
  };
  const recalculer = async () => { const d = await agir("calcul", () => envoyer(`${api}/recalculer`, "POST", { dernierJourPaye: r.dernierJourPaye })); if (d) { maj(d); setMessage({ texte: "Heures et gains repris des paies. Vérifie, puis enregistre." }); } };
  const marquer = async (valeur) => { const d = await agir("transmis", () => envoyer(api, "PATCH", { transmis: valeur, numeroSerie }), valeur ? "Noté : transmis à RE Web." : "Remis en brouillon."); if (d) { setR(d.releve); setGarde(d.releve); } };
  const supprimer = async () => { if (window.confirm("Supprimer ce relevé ? Tu pourras en préparer un autre.") && await agir("suppr", () => envoyer(api, "DELETE"))) router.push(LISTE); };
  const couleur = transmis ? C.VERT : erreurs.length ? C.ROUGE : C.AMBRE;

  return (
    <Fiche retour={[LISTE, "Relevés d'emploi"]} message={!modifie && message}
      bandeau={{ decor: "lettres", titre: `Relevé d'emploi de ${nom}`, phrase: transmis ? `Transmis à RE Web${r.numeroSerie ? `, numéro ${r.numeroSerie}` : ""}.` : erreurs.length ? `${pluriel(erreurs.length, "chose")} à compléter avant le fichier.` : "Prêt : télécharge le fichier et téléverse-le dans RE Web.",
        papiers: [{ id: "re", href: "#depart", entete: "Relevé d'emploi", nom, detail: RAISONS[r.raison] || "Raison à choisir", note: r.dernierJourPaye && `Dernier jour payé : ${dateCourte(r.dernierJourPaye)}`, tampon: transmis ? "Transmis" : pret ? "Prêt" : "À terminer", couleur, texte: "Le relevé" }] }}
      cartes={<>
        <CarteBarres icone="calendrier" teinte={C.BLEU} titre="Dernier jour payé" valeur={r.dernierJourPaye ? jourAbrege(r.dernierJourPaye) : "À inscrire"} note={r.premierJour ? `depuis le ${dateCourte(r.premierJour)}` : "premier jour à inscrire"} barres={[]} />
        <CarteBarres icone="horloge" teinte={C.BLEU} titre="Heures assurables" valeur={r.heuresAssurables || 0} note="tirées des paies" barres={[]} />
        <CarteBarres icone="banque" teinte={C.VERT} titre="Gains assurables" valeur={rond(total)} note={`sur ${pluriel(gains.length, "période")}`} barres={gains.slice(0, 12).reverse().map((g, i, l) => ({ cle: i, total: Number(g) || 0, couleur: i === l.length - 1 ? C.VERT : undefined, titre: argent(Number(g) || 0) }))} />
        <CarteBarres icone={erreurs.length ? "alerte" : "crochet"} teinte={couleur} titre="État" valeur={transmis ? "Transmis" : erreurs.length ? `${erreurs.length} à corriger` : "Prêt"} note={transmis ? r.numeroSerie || "sans numéro noté" : "pour RE Web"} barres={[]} />
      </>}
      cote={(
        <Cote titre={transmis ? "Transmis" : pret ? "Prêt pour RE Web" : "À terminer"} sous={nom} couleur={couleur}>
          <div className="corps">
            {!transmis && erreurs.length > 0 && <section><b>À corriger</b><ul className="fin-points alerte">{erreurs.map((e) => <li key={e}>{e}</li>)}</ul></section>}
            <section><Details paires={[["NAS", employe.nas || "Manquant"], ["Adresse", employe.adresse || "Manquante"], ["Employeur", employeur.nom], ["Numéro d'employeur", employeur.bn || "Manquant"], ["À joindre", [employeur.contact, employeur.telephone].filter(Boolean).join(", ")]]} /><p className="doux" style={{ marginTop: 8 }}><Link href={`/gerant/employes/${employe.id}`}>Corriger sa fiche</Link></p></section>
            {!transmis && pret && <section><Case coche={soumettre} onChange={setSoumettre} aide="Sinon, il arrive en brouillon dans RE Web, où tu le révises avant de l'envoyer.">Soumettre directement</Case><Champ label="Numéro de série donné par RE Web"><input className="champ" value={numeroSerie} placeholder="W12345678" maxLength={9} onChange={(e) => setNumeroSerie(e.target.value.toUpperCase())} /></Champ></section>}
            {transmis && <section><p className="doux">Une correction se fait dans RE Web, avec ce numéro.</p></section>}
          </div>
          <div className="pied">
            {!transmis && (pret ? <a className="bon-bouton grand plein" href={`${api}/fichier${soumettre ? "?emission=S" : ""}`}><Icone nom="sortie" taille={17} />Fichier pour RE Web</a> : <button type="button" className="bon-bouton grand plein" disabled>{modifie ? "Enregistre d'abord" : "Fichier pour RE Web"}</button>)}
            {!modifie && <a className="bon-bouton grand" href={`${api}/pdf`} target="_blank" rel="noopener noreferrer">Copie en PDF</a>}
            {!transmis && pret && <button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={() => marquer(true)}>C&apos;est transmis</button>}
            {transmis && <button type="button" className="bon-bouton grand" disabled={!!occupe} onClick={() => marquer(false)}>Remettre en brouillon</button>}
          </div>
        </Cote>
      )}
      compte={!transmis && <><p>Préparé par erreur ?</p><button type="button" className="bon-bouton danger" disabled={!!occupe} onClick={supprimer}><Icone nom="poubelle" taille={16} />Supprimer ce relevé</button></>}>
      <fieldset className="re-form" disabled={transmis}>
        <Section icone="calendrier" titre="Le départ" id="depart">
          <div className="abo-champs">
            <Champ label="Raison du départ (case 16)" large><Choix codes={RAISONS} vide="Choisir" value={r.raison} onChange={(e) => maj({ raison: e.target.value })} /></Champ>
            <Champ label="Premier jour de travail (10)"><input type="date" {...champ("premierJour")} /></Champ>
            <Champ label="Dernier jour payé (11)"><input type="date" {...champ("dernierJourPaye")} /></Champ>
            <Champ label="Fin de la dernière période (12)"><input type="date" {...champ("finDernierePeriode")} /></Champ>
            <Champ label="Périodes de paie (6)"><Choix codes={LIBELLES_PERIODE} avecCode={false} value={r.typePeriode} onChange={(e) => maj({ typePeriode: e.target.value })} /></Champ>
            <Champ label="Profession (13)"><input maxLength={40} {...champ("profession")} /></Champ>
            <Champ label="Retour prévu (14)"><Choix codes={CODES_RAPPEL} avecCode={false} value={r.rappel} onChange={(e) => maj({ rappel: e.target.value })} /></Champ>
            {r.rappel === "Y" && <Champ label="Date du retour"><input type="date" {...champ("dateRappel")} /></Champ>}
          </div>
        </Section>
        <Section icone="calculatrice" titre="Heures et gains assurables" sous={`Tirés des paies versées, ${max} périodes au plus. La plus récente d'abord.`} droite={!transmis && <button type="button" className="bon-bouton" disabled={!!occupe} onClick={recalculer}><Icone nom="echange" taille={15} />{occupe === "calcul" ? "Calcul…" : "Reprendre des paies"}</button>}>
          <div className="abo-champs"><Champ label="Total des heures assurables (15A)"><input inputMode="numeric" className="champ" value={r.heuresAssurables} onChange={(e) => maj({ heuresAssurables: e.target.value.replace(/\D/g, "") })} /></Champ></div>
          <div className="re-gains">{gains.map((g, i) => <Champ key={i} label={periodes[i] ? `${jourAbrege(periodes[i].debut)} au ${jourAbrege(periodes[i].fin)}` : `Période ${i + 1}`}><ChampArgent negatif={false} className="champ" value={g} onChange={(e) => maj({ gainsParPeriode: gains.map((x, n) => (n === i ? montant(e) : x)) })} /></Champ>)}</div>
          {zeros > 0 && <p className="doux" style={{ marginTop: 9 }}>{pluriel(zeros, "période")} sans paie dans le logiciel. Si l&apos;employé a été payé autrement, inscris ses gains.</p>}
          {!transmis && <div className="bon-boutons">{gains.length < max && <button type="button" className="bon-bouton" onClick={() => maj({ gainsParPeriode: [...gains, 0] })}>Ajouter une période</button>}{gains.length > 1 && <button type="button" className="bon-bouton" onClick={() => maj({ gainsParPeriode: gains.slice(0, -1) })}>Retirer la plus ancienne</button>}</div>}
        </Section>
        <Section icone="banque" titre="Sommes versées au départ" sous="Les sommes assurables sont aussi comprises dans les gains de la période la plus récente.">
          <div className="abo-champs">
            <Champ label="Paie de vacances (17A)"><Choix codes={CODES_VACANCES} vide="Aucune" value={v?.code || ""} onChange={(e) => maj({ vacances: e.target.value ? { ...(v || {}), code: e.target.value } : null })} /></Champ>
            {v?.code && v.code !== "1" && <Champ label="Montant"><ChampArgent negatif={false} className="champ" value={v.montant ?? ""} onChange={(e) => maj({ vacances: { ...v, montant: montant(e) } })} /></Champ>}
            {["3", "4"].includes(v?.code) && <Champ label="Début"><input type="date" className="champ" value={v.debut || ""} onChange={(e) => maj({ vacances: { ...v, debut: e.target.value } })} /></Champ>}
            {v?.code === "3" && <Champ label="Fin"><input type="date" className="champ" value={v.fin || ""} onChange={(e) => maj({ vacances: { ...v, fin: e.target.value } })} /></Champ>}
          </div>
          <p className="re-titre">Jours fériés payés après le dernier jour payé (17B)</p>
          {r.joursFeries.map((f, i) => <div key={i} className="re-ligne"><input type="date" className="champ" value={f.date} aria-label="Date du jour férié" onChange={(e) => ligne("joursFeries", i, { date: e.target.value })} /><ChampArgent negatif={false} className="champ" value={f.montant} aria-label="Montant" placeholder="Montant" onChange={(e) => ligne("joursFeries", i, { montant: montant(e) })} /><button type="button" className="bon-bouton" aria-label="Retirer" onClick={() => retirer("joursFeries", i)}>✕</button></div>)}
          {!transmis && r.joursFeries.length < 10 && <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => maj({ joursFeries: [...r.joursFeries, { date: "", montant: "" }] })}>Ajouter un jour férié</button></div>}
          <p className="re-titre">Primes, indemnité de départ ou de préavis (17C)</p>
          {r.autresSommes.map((a, i) => <div key={i} className="re-ligne"><Choix codes={Object.fromEntries(Object.entries(CODES_AUTRES_SOMMES).map(([code, x]) => [code, `${x.libelle}${x.assurable ? "" : " (non assurable)"}`]))} vide="Choisir" value={a.code} aria-label="Sorte de somme" onChange={(e) => ligne("autresSommes", i, { code: e.target.value })} /><ChampArgent negatif={false} className="champ" value={a.montant} aria-label="Montant" placeholder="Montant" onChange={(e) => ligne("autresSommes", i, { montant: montant(e) })} /><button type="button" className="bon-bouton" aria-label="Retirer" onClick={() => retirer("autresSommes", i)}>✕</button></div>)}
          {!transmis && r.autresSommes.length < 3 && <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => maj({ autresSommes: [...r.autresSommes, { code: "", montant: "" }] })}>Ajouter une somme</button></div>}
          <div style={{ marginTop: 14 }}><Champ label="Commentaires (18)"><textarea rows={2} maxLength={160} {...champ("commentaires")} /></Champ></div>
        </Section>
      </fieldset>
      {modifie && <BarreEnregistrer n={1} occupe={occupe === "garder"} message={message?.alerte ? message : null} onEnregistrer={enregistrer} onAnnuler={() => { setR(garde); setModifie(false); setMessage(null); }} />}
    </Fiche>
  );
}
