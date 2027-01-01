"use client";

// Un nouvel abonnement : le client, son forfait ligne par ligne et quand le
// facturer ; à droite, la première facture telle qu'elle sera.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { argent, arrondi, debutPeriodeCourante, jourValide, libellePeriode, lignesPeriode, periodeAFacturer } from "@/lib/abonnementsCalculs";
import { C, courte } from "@/lib/abonnementsVisuel";
import Etape from "../../secretaire/nouveau/Etape";
import { Lignes } from "../ApercuAbo";
import { ChampsContact, ChampsFacturation, ChampsNotes, ChoixNouveauContrat } from "../ChampsAbo";
import { Cote, CreationAbo } from "../PageAbo";
import { Case, Champ, ChampsClient, EditeurLignes, Icone, LIGNE_VIDE, Refus, clientVide, envoyer, lireLignes, totalLignes } from "../ui";

export default function NouvelAbonnementClient({ clients, reglages, aujourdhui, clientId: initial }) {
  const router = useRouter();
  const [nouveau, setNouveau] = useState(!clients.length);
  const [clientId, setClientId] = useState(initial);
  const [client, setClient] = useState(clientVide);
  const [v, setV] = useState({
    titre: "Forfait mensuel", contactNom: "", contactCourriel: "", contactTelephone: "", frequence: "MENSUEL", jourFacturation: String(reglages.jourFacturation), dateDebut: aujourdhui, proratiser: true,
    delaiPaiement: String(reglages.delaiPaiement), note: "", notesInternes: "", dejaEnService: false, prochaineFacturation: "", nouveauContrat: false, moisAvance: "3",
  });
  const [lignes, setLignes] = useState([LIGNE_VIDE]);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const maj = (nom, valeur) => setV((x) => ({ ...x, [nom]: valeur }));
  const choisi = nouveau ? client : clients.find((c) => c.id === clientId);

  // La première facture, telle qu'elle sera
  const avance = v.nouveauContrat && v.frequence === "MENSUEL" && !v.dejaEnService, ecrites = lireLignes(lignes).filter((l) => l.description || l.prixUnitaire), total = totalLignes(lignes);
  const abo = { frequence: v.frequence, jourFacturation: Number(v.jourFacturation), proratiser: v.proratiser, dateDebut: v.dateDebut, moisAvance: avance ? Number(v.moisAvance) : 0 };
  const depart = v.dejaEnService && jourValide(v.prochaineFacturation) ? v.prochaineFacturation : jourValide(v.dateDebut) ? v.dateDebut : null;
  const periode = depart && periodeAFacturer(depart, abo), premieres = periode ? lignesPeriode(ecrites, periode) : [], premiere = arrondi(premieres.reduce((s, l) => s + l.montant, 0));
  const par = v.frequence === "ANNUEL" ? "an" : "mois", passe = jourValide(v.dateDebut) && v.dateDebut < aujourdhui;

  async function creer() {
    setErreur("");
    setEnCours(true);
    const { dejaEnService, prochaineFacturation, nouveauContrat, ...reste } = v;
    try {
      const d = await envoyer("/api/abonnements", "POST", {
        ...(nouveau ? { nouveauClient: client } : { clientId }), ...reste, jourFacturation: Number(v.jourFacturation), delaiPaiement: Number(v.delaiPaiement),
        moisAvance: abo.moisAvance, lignes, ...(dejaEnService && prochaineFacturation ? { prochaineFacturation } : {}),
      });
      router.push(`/abonnements/${d.id}`);
      router.refresh();
    } catch (e) {
      setErreur(e.message);
      setEnCours(false);
    }
  }

  return (
    <CreationAbo retour={["/abonnements", "Abonnements"]}
      bandeau={{ decor: "ententes", titre: "Nouvel abonnement", phrase: "Le client, son forfait ligne par ligne et quand le facturer. L'entente à signer se prépare ensuite, sur sa fiche.", papiers: [{ id: "neuf", href: "#client", entete: "Abonnement", numero: "", nom: choisi?.nom || "Le client", detail: v.titre, montant: argent(total), note: `par ${par}${depart ? `, dès le ${courte(depart)}` : ""}`, texte: "L'abonnement à créer" }] }}
      cote={(
        <Cote titre={choisi?.nom || "L'abonnement"} sous={v.titre || "Forfait"} couleur={C.VERT}>
          <div className="corps">
            <section className="abo-solde"><b>{argent(total)}</b><span>par {par}{reglages.taxes && ", avant taxes"}</span></section>
            <section><h3>Première facture</h3>{premiere > 0 ? <><Lignes lignes={premieres} montant={(l) => l.montant} total={premiere} libelle={reglages.taxes ? "Avant taxes" : "Total"} /><p>Pour le {libellePeriode(periode.debut, periode.fin)}{periode.mois ? `, ${periode.mois} mois payés d'avance` : periode.facteur < 0.99999 ? ", au prorata des jours" : ""}.</p><p>La suivante le {courte(periode.prochaine)}.</p></> : <p>Écris le forfait : elle se calcule toute seule.</p>}</section>
          </div>
          <div className="pied">
            {erreur && <p className="refus" role="alert">{erreur}</p>}
            <button type="button" className="principal" onClick={creer} disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Un instant…" : "Créer l'abonnement"}</button>
          </div>
        </Cote>
      )}>
      <Etape icone="personne" titre="Le client">
        {clients.length > 0 && <div className="bascule-abo" role="group" aria-label="Le client">{[[false, "Un client que j'ai déjà"], [true, "Un nouveau client"]].map(([oui, nom]) => <button key={nom} type="button" aria-pressed={nouveau === oui} onClick={() => setNouveau(oui)}>{nom}</button>)}</div>}
        {nouveau ? <ChampsClient v={client} changer={(x) => setClient((avant) => ({ ...avant, ...x }))} /> : <Champ label="Client"><select id="client" className="champ" value={clientId} onChange={(e) => setClientId(e.target.value)}><option value="">Choisir…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.courriel ? ` (${c.courriel})` : ""}</option>)}</select></Champ>}
        <ChampsContact v={v} maj={maj} client={choisi} />
      </Etape>
      <Etape icone="liste" titre="Le forfait" aide={reglages.taxes ? "avant taxes" : "sans taxes (petit fournisseur)"}>
        <Champ label="Nom du forfait"><input className="champ" value={v.titre} onChange={(e) => maj("titre", e.target.value)} placeholder="Forfait de gestion" /></Champ>
        <EditeurLignes lignes={lignes} onChange={setLignes} suffixe={`par ${par}`} />
      </Etape>
      <Etape icone="calendrier" titre="La facturation">
        <ChampsFacturation v={v} maj={maj} />
        {passe && (
          <div className="abo-encadre">
            <Case coche={v.dejaEnService} onChange={(oui) => setV((x) => ({ ...x, dejaEnService: oui, prochaineFacturation: oui ? debutPeriodeCourante(abo, aujourdhui) : "" }))} aide={v.dejaEnService ? "Les périodes passées ont été facturées ailleurs." : "Sinon, chaque période depuis le début du service sera facturée."}>Client déjà en service</Case>
            {v.dejaEnService && <Champ label="Première période à facturer ici, à partir du"><input className="champ" type="date" value={v.prochaineFacturation} min={v.dateDebut} onChange={(e) => maj("prochaineFacturation", e.target.value)} /></Champ>}
          </div>
        )}
        {v.frequence === "MENSUEL" && !v.dejaEnService && <ChoixNouveauContrat v={v} maj={maj} />}
      </Etape>
      <Etape icone="crayon" titre="Les notes"><ChampsNotes v={v} maj={maj} /><Refus texte={erreur} /></Etape>
    </CreationAbo>
  );
}
