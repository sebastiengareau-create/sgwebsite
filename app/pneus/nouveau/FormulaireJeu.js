"use client";

// Inscrire un jeu de pneus : son client, où il est et ses pneus à gauche ; à
// côté, le jeu qui se remplit, et le bouton. Son étiquette s'écrit à mesure au
// bandeau.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SEUILS_PNEUS_DEFAUT, evaluerJeu, libelleJeu, normaliserJeu, placesLibres } from "@/lib/pneusCalculs";
import { correspondRecherche } from "@/lib/recherche";
import { texte32, texteVehicule } from "@/lib/pneusVisuel";
import { libelleVehicule } from "@/lib/vehicules";
import { Cote, Creation } from "../../components/CadrePage";
import { Avatar } from "../../components/StyleSection";
import { Champ, Details, Icone, Link, Refus, envoyer, useAgir } from "../../components/PiecesPage";
import ClientDuBon, { CLIENT_VIDE } from "../../secretaire/nouveau/ClientDuBon";
import Etape from "../../secretaire/nouveau/Etape";
import ChampsJeu, { champsDuJeu } from "../ChampsJeu";
import ChoixEmplacement from "../ChoixEmplacement";

const OU = [["ENTREPOSE", "À l'entrepôt", "Il reste chez nous"], ["POSE", "Sur le véhicule", "Il entrera au prochain changement de saison"]];

export default function FormulaireJeu({ clients, clientInitial, vehiculeInitial, bonRetour, emplacementInitial = "", plan, seuils = SEUILS_PNEUS_DEFAUT, occupes }) {
  const router = useRouter(), { agir, occupe, message } = useAgir();
  const [clientId, setClientId] = useState(clientInitial), [nom, setNom] = useState("");
  const client = clients.find((c) => c.id === clientId) || null;
  const [vehiculeId, setVehiculeId] = useState(() => (client?.vehicules.some((v) => v.id === vehiculeInitial) ? vehiculeInitial : client?.vehicules[0]?.id || ""));
  const [statut, setStatut] = useState("ENTREPOSE"), [champs, setChamps] = useState(() => ({ ...champsDuJeu(null), emplacement: emplacementInitial })), [refus, setRefus] = useState("");
  const vehicule = client?.vehicules.find((v) => v.id === vehiculeId), ici = statut === "ENTREPOSE", place = champs.emplacement.trim().toUpperCase();
  const lu = normaliserJeu({ ...champs, saison: champs.saison || "ETE" }), etat = lu.data ? evaluerJeu(lu.data, seuils) : {};

  async function inscrire(e) {
    e.preventDefault();
    const { erreur } = normaliserJeu(champs), manque = !client ? "Choisis d'abord le client." : erreur || (ici && !place ? "Choisis sa place à l'entrepôt." : "");
    setRefus(manque);
    if (manque) return;
    const r = await agir("creer", () => envoyer("/api/pneus", "POST", { ...champs, statut, clientId: client.id, vehiculeId: vehiculeId || null }));
    if (r) { router.push(bonRetour ? `/bons/${bonRetour}` : `/pneus/${r.id}`); router.refresh(); }
  }
  const pneus = [`${champs.quantite || "?"} pneu${Number(champs.quantite) > 1 ? "s" : ""}`, champs.saison && libelleJeu({ ...champs, dimension: "" }).replace(/^Pneus? /, "")].filter(Boolean).join(" ");

  return (
    <Creation retour={bonRetour ? [`/bons/${bonRetour}`, "Le bon"] : ["/pneus", "Entreposage"]} message={message}
      bandeau={{ decor: "pneus", titre: "Nouveau jeu de pneus", phrase: client ? `Pour ${client.nom}${vehicule ? `, ${texteVehicule(vehicule)}` : ""}.` : "Choisis le client, puis décris ses pneus.", papiers: [{ id: "nouveau", href: "#jeu", genre: `casier jeu rdv${place.length > 6 || !ici ? " long" : ""}`, entete: "Nouveau", nom: ici ? place || "—" : "Posé", detail: client?.nom || "Son client", note: vehicule ? texteVehicule(vehicule).replace(/^\d{4} /, "") : "", pied: [champs.dimension.toUpperCase() || "Dimension"], texte: "Le jeu qu'on inscrit" }] }}
      cote={(
        <Cote titre={client?.nom || "Ce jeu"} sous={vehicule ? texteVehicule(vehicule) : "Le jeu à inscrire"}>
          <div className="corps">
            <section><Details paires={[["Pneus", pneus], ["Dimension", champs.dimension.toUpperCase()], ["Marque", [champs.marque, champs.modele].filter(Boolean).join(" ")], ["Usure", etat.usureMin != null && texte32(etat.usureMin)], ["Place", ici ? place || "À choisir" : "Sur le véhicule"]]} /></section>
            {etat.code === "REMPLACER" && <section><p className="doux">À remplacer bientôt : {etat.raisons.join(", ")}.</p></section>}
          </div>
          <div className="pied"><Refus texte={refus} /><button type="submit" form="jeu" className="bon-bouton grand plein" disabled={!!occupe}>{occupe ? "Un instant…" : "Inscrire le jeu"}</button></div>
        </Cote>
      )}>
      <form id="jeu" className="pn-fiche" onSubmit={inscrire} noValidate>
        <Etape icone="personne" titre="Client et véhicule">
          {client ? (
            <ClientDuBon clients={clients} choisi={client} nouveau={CLIENT_VIDE} changer={() => {}} completer={false} onChanger={() => { setClientId(""); setNom(""); }} />
          ) : (
            <TrouverClient {...{ clients, nom, setNom }} onChoisir={(c) => { setClientId(c.id); setVehiculeId(c.vehicules[0]?.id || ""); }} />
          )}
          {client && <Champ label="Véhicule"><select className="champ" value={vehiculeId} onChange={(e) => setVehiculeId(e.target.value)}>{client.vehicules.map((v) => <option key={v.id} value={v.id}>{libelleVehicule(v)}{v.plaque ? `, ${v.plaque}` : ""}</option>)}<option value="">Pas précisé</option></select></Champ>}
        </Etape>
        <Etape icone="boite" titre="Où sont les pneus ?">
          <div className="cpt-choix" role="group" aria-label="Où sont les pneus">{OU.map(([code, titre, detail]) => <button key={code} type="button" aria-pressed={statut === code} onClick={() => setStatut(code)}><b>{titre}</b><small>{detail}</small></button>)}</div>
          {ici && <ChoixEmplacement valeur={champs.emplacement} onChange={(emplacement) => setChamps((c) => ({ ...c, emplacement }))} libres={placesLibres(plan, occupes, 6)} occupes={occupes} libelle="Sa place" />}
        </Etape>
        <Etape icone="pneu" titre="Les pneus"><ChampsJeu champs={champs} onChange={setChamps} seuils={seuils} /></Etape>
      </form>
    </Creation>
  );
}

// Cherché par nom, téléphone, plaque ou numéro de dossier. Un nouveau client se
// crée d'abord dans les Clients.
function TrouverClient({ clients, nom, setNom, onChoisir }) {
  const chiffres = nom.replace(/\D/g, ""), trouves = nom.trim() ? clients.filter((c) => correspondRecherche(nom, c.nom, c.numero, ...c.vehicules.map((v) => v.plaque)) || (chiffres.length >= 4 && (c.telephone || "").replace(/\D/g, "").includes(chiffres))).slice(0, 8) : [];
  return (
    <div className="pn-client">
      <div className="chercher"><Icone nom="loupe" taille={18} /><input className="champ" autoFocus aria-label="Chercher le client" autoComplete="off" value={nom} placeholder="Nom, téléphone ou plaque" onChange={(e) => setNom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (trouves.length === 1) onChoisir(trouves[0]); } }} /></div>
      {trouves.map((c) => <button type="button" key={c.id} onClick={() => onChoisir(c)}><Avatar nom={c.nom} taille={32} /><span><b>{c.nom}</b><small>{[c.telephone, c.vehicules[0] && libelleVehicule(c.vehicules[0])].filter(Boolean).join(", ") || "Sans véhicule"}</small></span></button>)}
      {nom.trim() && !trouves.length && <p className="doux">Aucun client de ce nom. Crée d&apos;abord son dossier dans <Link href="/secretaire/clients?nouveau=1">Clients</Link>.</p>}
    </div>
  );
}
