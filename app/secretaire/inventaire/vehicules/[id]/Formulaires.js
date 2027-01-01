"use client";

// Sur la fiche d'un véhicule à vendre : modifier, vendre, encaisser la vente ou
// ouvrir un bon. Un seul panneau à la fois, à la place du dossier (.emp-nouveau).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PROVINCE_DEFAUT } from "@/lib/adresse";
import { argent } from "@/lib/format";
import { MODES_PAIEMENT } from "@/lib/modesPaiement";
import { correspondRecherche } from "@/lib/recherche";
import { formaterTelephone } from "@/lib/telephone";
import { coutantDe, nomCourt } from "@/lib/vehiculesVenteVisuel";
import { Champ, Colonne } from "../../../../components/CarteDossier";
import { ChampAdresse, ChampCodePostal, ChampVille, remplisseurAdresse } from "../../../../components/ChampsAdresse";
import ChampsVehicule from "../../../../components/ChampsVehicule";
import { envoyer } from "../../../../components/PanneauApercu";
import SelectProvince from "../../../../components/SelectProvince";
import { compteParDefaut } from "../../../../components/SelecteurCompteMode";
import { Icone } from "../../../../components/StyleSection";

const texte = (n) => (n ? String(n).replace(".", ",") : "");
const lire = (t) => Number(String(t).replace(",", ".").replace(/\s/g, "")) || 0;

function Panneau({ id, icone, titre, erreur, bouton, icoBouton = "crochet", bloque, enCours, onAnnuler, onEnvoyer, children, note }) {
  return (
    <form id={id} className="bon-carte emp-nouveau" onSubmit={(e) => { e.preventDefault(); onEnvoyer(); }}>
      <header className="bon-tete"><i><Icone nom={icone} taille={17} /></i><h2>{titre}</h2>{note && <span>{note}</span>}</header>
      {children}
      <footer>
        {erreur && <p role="alert"><Icone nom="alerte" taille={17} />{erreur}</p>}
        <button type="button" className="bon-bouton" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="bon-bouton plein" disabled={enCours || bloque}><Icone nom={icoBouton} taille={16} />{enCours ? "Un instant…" : bouton}</button>
      </footer>
    </form>
  );
}

function useEnvoiVente() {
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  return {
    enCours, erreur, setErreur,
    async partir(action) {
      setErreur("");
      setEnCours(true);
      try { return await action(); } catch (e) { setErreur(e.message); return { refus: e.data || {} }; } finally { setEnCours(false); }
    },
  };
}

export function ModifierVehicule({ id, vv, enCours, setEnCours, onAnnuler, onFait }) {
  const vendu = !!vv.vente;
  const [vehicule, setVehicule] = useState(Object.fromEntries(Object.entries(vv.vehicule).map(([cle, valeur]) => [cle, valeur ?? ""])));
  const [fiche, setFiche] = useState({
    coutantAchat: texte(vv.coutantAchat), prixDemande: texte(vv.prixDemande), dateAchat: vv.dateAchat ? new Date(vv.dateAchat).toISOString().slice(0, 10) : "",
    provenance: vv.provenance || "", kilometrage: vv.kilometrage != null ? String(vv.kilometrage) : "", description: vv.description || "",
  });
  const [erreur, setErreur] = useState("");
  const champ = (cle) => ({ id: `veh-${cle}`, className: "champ", value: fiche[cle], onChange: (e) => setFiche((f) => ({ ...f, [cle]: e.target.value })) });

  async function enregistrer() {
    setErreur("");
    setEnCours(true);
    try {
      // Vendu : le véhicule et le coûtant sont figés par la facture de vente
      await envoyer(`/api/vehicules-a-vendre/${vv.id}`, "PATCH", vendu ? { prixDemande: fiche.prixDemande, kilometrage: fiche.kilometrage, description: fiche.description } : { ...fiche, vehicule });
      onFait();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnCours(false);
    }
  }
  return (
    <Panneau {...{ id, erreur, enCours, onAnnuler }} icone="crayon" titre="Modifier la fiche" bouton="Enregistrer" onEnvoyer={enregistrer} note={vendu ? "vendu : son coûtant ne change plus" : undefined}>
      <div className={`colonnes${vendu ? "" : " veh-deux"}`}>
        {!vendu && <Colonne icone="vehicule" titre="Le véhicule"><div className="large"><ChampsVehicule valeur={vehicule} onChange={setVehicule} sansKilometrage /></div></Colonne>}
        <Colonne icone="etiquette" titre="Achat et prix">
          <Champ id="veh-prixDemande" nom="Prix demandé, avant taxes"><input inputMode="decimal" placeholder="0,00" autoFocus {...champ("prixDemande")} /></Champ>
          <Champ id="veh-kilometrage" nom="Kilométrage"><input inputMode="numeric" {...champ("kilometrage")} /></Champ>
          {!vendu && <Champ id="veh-coutantAchat" nom="Payé, avant taxes"><input inputMode="decimal" placeholder="0,00" {...champ("coutantAchat")} /></Champ>}
          {!vendu && <Champ id="veh-dateAchat" nom="Date d'achat"><input type="date" max="9999-12-31" {...champ("dateAchat")} /></Champ>}
          {!vendu && <Champ id="veh-provenance" nom="Acheté de" large><input placeholder="Vendeur, encan, échange…" {...champ("provenance")} /></Champ>}
          <Champ id="veh-description" nom="Description" large><textarea rows={4} placeholder="Équipement, état…" {...champ("description")} /></Champ>
        </Colonne>
      </div>
    </Panneau>
  );
}

// Compte où va l'argent, mode et référence
function ChampsPaiement({ comptes, p, setP }) {
  const champ = (cle) => ({ id: `veh-${cle}`, className: "champ", value: p[cle], onChange: (e) => setP((x) => ({ ...x, [cle]: e.target.value })) });
  return (
    <>
      <Champ id="veh-modePaiement" nom="Payé par"><select {...champ("modePaiement")}>{MODES_PAIEMENT.map((m) => <option key={m.valeur} value={m.valeur}>{m.label}</option>)}</select></Champ>
      <Champ id="veh-compteTresorerieId" nom="Déposé dans"><select {...champ("compteTresorerieId")}>{comptes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></Champ>
      <Champ id="veh-reference" nom="No de chèque ou de transaction" large><input placeholder="Facultatif" {...champ("reference")} /></Champ>
    </>
  );
}
const paiementVide = (comptes) => ({ compteTresorerieId: compteParDefaut(comptes), modePaiement: "CHEQUE", reference: "" });

export function Vendre({ vv, clients, comptesTresorerie, taux, onAnnuler, onFait }) {
  const f = useEnvoiVente();
  const [recherche, setRecherche] = useState("");
  const [clientId, setClientId] = useState("");
  const [nouveau, setNouveau] = useState(false);
  const [c, setC] = useState({ clientNom: "", clientTelephone: "", clientCourriel: "", clientAdresse: "", clientVille: "", clientProvince: PROVINCE_DEFAUT, clientCodePostal: "" });
  const [prixVente, setPrixVente] = useState(texte(vv.prixDemande));
  const [note, setNote] = useState("");
  const [payee, setPayee] = useState(true);
  const [p, setP] = useState(paiementVide(comptesTresorerie));
  const [doublon, setDoublon] = useState(false);

  const mettre = (cle) => (valeur) => { setDoublon(false); setC((x) => ({ ...x, [cle]: valeur })); };
  const champ = (cle) => ({ id: `veh-${cle}`, className: "champ", value: c[cle], onChange: (e) => mettre(cle)(e.target.value) });
  const remplir = remplisseurAdresse({ ville: c.clientVille, setAdresse: mettre("clientAdresse"), setVille: mettre("clientVille"), setProvince: mettre("clientProvince"), setCodePostal: mettre("clientCodePostal") });
  const prix = lire(prixVente), tps = Math.round(prix * taux.tps) / 100, tvq = Math.round(prix * taux.tvq) / 100, total = prix + tps + tvq, reste = Math.round((prix - coutantDe(vv)) * 100) / 100;
  const q = recherche.trim(), trouves = q ? clients.filter((x) => correspondRecherche(q, x.nom, x.numero, x.telephone)).slice(0, 6) : [], choisi = clients.find((x) => x.id === clientId);

  async function vendre() {
    if (!window.confirm(`Émettre la facture de vente de ${argent(total)}, taxes comprises ? Le coûtant du véhicule ne changera plus.`)) return;
    const d = await f.partir(() => envoyer(`/api/vehicules-a-vendre/${vv.id}/vente`, "POST", { prixVente, note, confirmerDoublon: doublon, ...(clientId ? { clientId } : c), ...(payee && { payee: true, ...p }) }));
    if (d.refus) return setDoublon(!!d.refus.doublonPossible);
    onFait(d.avertissementComptable ? `Vente enregistrée, mais aucune écriture comptable créée : ${d.avertissementComptable}.` : "Vendu. La facture est prête à imprimer.", d.avertissementComptable);
  }

  return (
    <Panneau {...f} {...{ onAnnuler }} icone="crochet" titre={`Vendre ${nomCourt(vv)}`} bouton={doublon ? "C'est un autre client, émettre" : "Émettre la facture"} bloque={prix <= 0 || (!clientId && !c.clientNom.trim()) || (payee && !p.compteTresorerieId)} onEnvoyer={vendre}>
      <div className="colonnes trois">
        <Colonne icone="personne" titre="Acheteur">
          {choisi ? <div className="large veh-acheteur"><span><b>{choisi.nom}</b>{choisi.telephone && <small>{choisi.telephone}</small>}</span><button type="button" onClick={() => setClientId("")}>Changer</button></div>
            : nouveau ? (
              <>
                <Champ id="veh-clientNom" nom="Nom *" large><input autoFocus autoComplete="off" {...champ("clientNom")} /></Champ>
                <Champ id="veh-clientTelephone" nom="Téléphone"><input type="tel" {...champ("clientTelephone")} onBlur={(e) => mettre("clientTelephone")(formaterTelephone(e.target.value))} /></Champ>
                <Champ id="veh-clientCourriel" nom="Courriel"><input type="email" {...champ("clientCourriel")} /></Champ>
                <Champ id="veh-clientAdresse" nom="Adresse" large><ChampAdresse id="veh-clientAdresse" className="champ" valeur={c.clientAdresse} onChange={mettre("clientAdresse")} onChoisir={remplir.onChoisir} /></Champ>
                <Champ id="veh-clientVille" nom="Ville" large><ChampVille id="veh-clientVille" className="champ" valeur={c.clientVille} onChange={mettre("clientVille")} codePostal={c.clientCodePostal} /></Champ>
                <Champ id="veh-clientProvince" nom="Province"><SelectProvince id="veh-clientProvince" className="champ" valeur={c.clientProvince} onChange={mettre("clientProvince")} /></Champ>
                <Champ id="veh-clientCodePostal" nom="Code postal"><ChampCodePostal id="veh-clientCodePostal" className="champ" valeur={c.clientCodePostal} onChange={mettre("clientCodePostal")} onSecteur={remplir.onSecteur} /></Champ>
                <div className="large"><button type="button" className="veh-lien" onClick={() => { setNouveau(false); mettre("clientNom")(""); }}>Chercher plutôt un client</button></div>
              </>
            ) : (
              <>
                <Champ id="veh-chercher" nom="Chercher un client" large><input id="veh-chercher" className="champ" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom ou téléphone" autoComplete="off" autoFocus /></Champ>
                {q && <div className="large dep-choix">{trouves.map((x) => <button key={x.id} type="button" onClick={() => { setClientId(x.id); setRecherche(""); }}><b>{x.nom}</b>{x.telephone && <small>{x.telephone}</small>}</button>)}{!trouves.length && <p>Aucun client ne correspond.</p>}</div>}
                <div className="large"><button type="button" className="veh-lien" onClick={() => { setNouveau(true); if (q && !/\d/.test(q)) mettre("clientNom")(q); }}>Nouveau client</button></div>
              </>
            )}
        </Colonne>
        <Colonne icone="etiquette" titre="Prix">
          <Champ id="veh-prixVente" nom="Prix de vente, avant taxes" large><input id="veh-prixVente" className="champ" inputMode="decimal" value={prixVente} onChange={(e) => setPrixVente(e.target.value)} /></Champ>
          <dl className="large veh-compte"><div><dt>TPS ({texte(taux.tps)} %)</dt><dd>{argent(tps)}</dd></div><div><dt>TVQ ({texte(taux.tvq)} %)</dt><dd>{argent(tvq)}</dd></div><div className="total"><dt>Total</dt><dd>{argent(total)}</dd></div>
            {prix > 0 && <div className={`reste${reste < 0 ? " perte" : ""}`}><dt>{reste < 0 ? "Perte" : "Profit"}</dt><dd>{argent(Math.abs(reste))}</dd></div>}</dl>
        </Colonne>
        <Colonne icone="carte" titre="Paiement">
          <div className="large bascule"><button type="button" aria-pressed={payee} onClick={() => setPayee(true)}>Payé maintenant</button><button type="button" aria-pressed={!payee} onClick={() => setPayee(false)}>Plus tard</button></div>
          {payee && <ChampsPaiement comptes={comptesTresorerie} {...{ p, setP }} />}
          <Champ id="veh-note" nom="Note sur la facture" large><textarea id="veh-note" className="champ" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Garantie, conditions…" /></Champ>
        </Colonne>
      </div>
    </Panneau>
  );
}

export function Encaisser({ vv, comptesTresorerie, onAnnuler, onFait }) {
  const f = useEnvoiVente();
  const [p, setP] = useState(paiementVide(comptesTresorerie));
  async function encaisser() {
    const d = await f.partir(() => envoyer(`/api/vehicules-a-vendre/${vv.id}/vente`, "PATCH", { statut: "PAYEE", ...p }));
    if (!d.refus) onFait(d.avertissementComptable ? `Vente payée, mais l'écriture comptable n'a pas suivi : ${d.avertissementComptable}.` : `${argent(vv.vente.totalAvecTaxes)} encaissés.`, d.avertissementComptable);
  }
  return (
    <Panneau {...f} {...{ onAnnuler }} icone="carte" titre={`Encaisser ${argent(vv.vente.totalAvecTaxes)}`} note={vv.vente.client.nom} bouton="Encaisser" bloque={!p.compteTresorerieId} onEnvoyer={encaisser}>
      <div className="colonnes"><Colonne icone="carte" titre="Paiement"><ChampsPaiement comptes={comptesTresorerie} {...{ p, setP }} /></Colonne></div>
    </Panneau>
  );
}

export function NouveauBon({ vv, onAnnuler }) {
  const router = useRouter();
  const f = useEnvoiVente();
  const [taches, setTaches] = useState("");
  async function creer() {
    const d = await f.partir(() => envoyer(`/api/vehicules-a-vendre/${vv.id}/bons`, "POST", { problemes: taches.split("\n") }));
    if (!d.refus) router.push(`/bons/${d.id}`);
  }
  return (
    <Panneau {...f} {...{ onAnnuler }} icone="outils" titre="Nouveau bon de travail" note={nomCourt(vv)} bouton="Créer le bon" icoBouton="plus" bloque={!taches.trim()} onEnvoyer={creer}>
      <div className="colonnes"><Colonne icone="outils" titre="Travaux">
        <Champ id="veh-taches" nom="Un par ligne" large><textarea id="veh-taches" className="champ" rows={5} autoFocus value={taches} onChange={(e) => setTaches(e.target.value)} placeholder={"Inspection complète\nRéparer la fuite du toit"} /></Champ>
        <p className="large">Facturé sans taxes : son montant s&apos;ajoute au coûtant du véhicule.</p>
      </Colonne></div>
    </Panneau>
  );
}
