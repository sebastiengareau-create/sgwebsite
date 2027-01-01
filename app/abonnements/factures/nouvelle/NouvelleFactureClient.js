"use client";

// Une facture ponctuelle (installation, formation, heures de travail…) : les
// étapes à gauche, la facture qui s'écrit à droite et sur le papier du bandeau.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ajouterJours, argent, jourValide, montantLigne } from "@/lib/abonnementsCalculs";
import { C, courte } from "@/lib/abonnementsVisuel";
import Etape from "../../../secretaire/nouveau/Etape";
import { Lignes } from "../../ApercuAbo";
import { Cote, CreationAbo } from "../../PageAbo";
import { Case, Champ, EditeurLignes, Icone, LIGNE_VIDE, Link, Refus, envoyer, lireLignes, totalLignes } from "../../ui";

export default function NouvelleFactureClient({ clients, abonnements, reglages, aujourdhui, clientId: initial, abonnementId: aboInitial, courriel }) {
  const router = useRouter();
  const [clientId, setClientId] = useState(initial);
  const [abonnementId, setAbonnementId] = useState(aboInitial);
  const [lignes, setLignes] = useState([LIGNE_VIDE]);
  const [v, setV] = useState({ dateEmission: aujourdhui, delaiPaiement: String(reglages.delaiPaiement), note: "" });
  const [partir, setPartir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const client = clients.find((c) => c.id === clientId), abos = abonnements.filter((a) => a.clientId === clientId), abo = abos.find((a) => a.id === abonnementId);
  const ecrites = lireLignes(lignes).filter((l) => l.description || l.prixUnitaire), total = totalLignes(lignes);
  const echeance = jourValide(v.dateEmission) && /^\d+$/.test(v.delaiPaiement) ? ajouterJours(v.dateEmission, Number(v.delaiPaiement)) : null;

  async function creer() {
    setErreur("");
    setEnCours(true);
    try {
      const d = await envoyer("/api/abonnements/factures", "POST", { clientId, abonnementId: abo?.id || null, lignes, ...v, delaiPaiement: Number(v.delaiPaiement), envoyer: partir });
      router.push(`/abonnements/factures/${d.id}`);
      router.refresh();
    } catch (e) {
      setErreur(e.message);
      setEnCours(false);
    }
  }

  return (
    <CreationAbo retour={["/abonnements/factures", "Factures"]}
      bandeau={{ decor: "factures", titre: "Facture ponctuelle", phrase: "Installation, formation, heures de travail : ce qui se facture en plus des abonnements.", papiers: [{ id: "neuve", href: "#client", entete: "Facture", numero: "", nom: client?.nom || "Le client", detail: abo?.titre || "Ponctuelle", montant: argent(total), note: echeance ? `Échéance le ${courte(echeance)}` : null, texte: "La facture à créer" }] }}
      cote={(
        <Cote titre={client?.nom || "La facture"} sous={abo?.titre || "Facture ponctuelle"} couleur={C.BLEU}>
          <div className="corps">
            <section>{ecrites.length ? <Lignes lignes={ecrites} montant={montantLigne} total={total} libelle={reglages.taxes ? "Avant taxes" : "Total"} /> : <p>Les lignes paraîtront ici.</p>}{reglages.taxes && ecrites.length > 0 && <p>La TPS et la TVQ s&apos;ajoutent.</p>}</section>
            <section><p>{echeance ? `À payer d'ici le ${courte(echeance)}.` : "Choisis la date et le délai."}</p>{partir && client && <p>Partira par courriel dès sa création.</p>}</section>
          </div>
          <div className="pied">
            {erreur && <p className="refus" role="alert">{erreur}</p>}
            <button type="button" className="principal" onClick={creer} disabled={enCours || !clientId}><Icone nom="crochet" taille={18} />{enCours ? "Un instant…" : partir ? "Créer et envoyer" : "Créer la facture"}</button>
          </div>
        </Cote>
      )}>
      <Etape icone="personne" titre="Le client" className="ancre-client">
        {!clients.length ? <p>Aucun client encore. <Link href="/abonnements/clients?nouveau=1">Ajoute un client</Link> d&apos;abord.</p> : (
          <div className="abo-champs">
            <Champ label="Client"><select id="client" className="champ" value={clientId} onChange={(e) => { setClientId(e.target.value); setAbonnementId(""); }}><option value="">Choisir…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>
            {abos.length > 0 && <Champ label="Rattachée à un abonnement (facultatif)"><select className="champ" value={abonnementId} onChange={(e) => setAbonnementId(e.target.value)}><option value="">Aucun</option>{abos.map((a) => <option key={a.id} value={a.id}>{a.titre}</option>)}</select></Champ>}
          </div>
        )}
      </Etape>
      <Etape icone="liste" titre="Ce qui est facturé" aide={reglages.taxes ? "avant taxes" : "sans taxes (petit fournisseur)"}><EditeurLignes lignes={lignes} onChange={setLignes} /></Etape>
      <Etape icone="calendrier" titre="La facture">
        <div className="abo-champs">
          <Champ label="Date"><input className="champ" type="date" value={v.dateEmission} onChange={(e) => setV({ ...v, dateEmission: e.target.value })} /></Champ>
          <Champ label="Délai de paiement (jours)"><input className="champ" inputMode="numeric" value={v.delaiPaiement} onChange={(e) => setV({ ...v, delaiPaiement: e.target.value })} /></Champ>
          <Champ label="Note imprimée sur la facture (facultatif)" large><textarea className="champ" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Champ>
        </div>
        {courriel && client && <Case coche={partir} onChange={setPartir} aide={abo?.contactCourriel || client.courriel || "Aucun courriel à sa fiche"}>L&apos;envoyer par courriel au client</Case>}
        <Refus texte={erreur} />
      </Etape>
    </CreationAbo>
  );
}
