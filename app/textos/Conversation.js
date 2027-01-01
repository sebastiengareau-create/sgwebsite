"use client";

// Une conversation à côté de la liste (par-dessus la page au téléphone), et le
// nouveau texto. Styles : .txt-*, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { heureCourte } from "@/lib/notificationsVisuel";
import { cleJourQuebec, libelleJour } from "@/lib/regroupementDates";
import { numeroE164, numeroLisible, segmentsTexto } from "@/lib/textos";
import Panneau, { envoyer } from "../components/PanneauApercu";
import { Icone } from "../components/StyleSection";
import { LIBELLES_TYPES, STATUTS_TEXTO } from "../gerant/administrateur/textos/TextosSection";

const MAX = 900;
const compte = (corps) => (corps.trim() ? `Compté comme ${segmentsTexto(corps)} texto${segmentsTexto(corps) > 1 ? "s" : ""}.` : "Le texto part du numéro de l'entreprise.");
const auClavier = (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.currentTarget.value.trim()) e.currentTarget.form.requestSubmit(); };

export function Conversation({ fil, dossiers, maintenant, ouvert, onFermer }) {
  const router = useRouter();
  const [corps, setCorps] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(null);
  const liste = useRef(null);
  const aLire = fil.textos.some((t) => t.direction === "ENTRANT" && !t.lu);
  const aujourdhui = cleJourQuebec(maintenant);

  // Ouverte : les réponses sont lues (le compteur du menu se met à jour)
  useEffect(() => {
    if (!aLire) return;
    envoyer("/api/textos/lus", "POST", { telephone: fil.numero }).then(() => router.refresh()).catch(() => {});
  }, [fil.numero, aLire, router]);
  useEffect(() => { if (liste.current) liste.current.scrollTop = liste.current.scrollHeight; }, [fil.textos.length]);

  async function soumettre(e) {
    e.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      await envoyer("/api/textos/envoyer", "POST", { telephone: fil.numero, corps, type: "MESSAGE", clientId: fil.client?.id });
      setCorps("");
      router.refresh();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={fil.client?.nom || numeroLisible(fil.numero)} sous={fil.client ? numeroLisible(fil.numero) : "Numéro sans dossier"} label="Conversation" classe="txt-fil"
      badge={<a className="txt-appel" href={`tel:${fil.numero}`} aria-label="Appeler" title="Appeler"><Icone nom="telephone" taille={18} /></a>}>
      <div ref={liste} className="corps" role="log" aria-label="Textos de la conversation" tabIndex={0}>
        {!fil.textos.length && <p className="txt-jour">Aucun texto avec ce numéro encore.</p>}
        {fil.textos.map((t, i) => {
          const sortant = t.direction === "SORTANT", jour = cleJourQuebec(t.creeLe), statut = sortant && t.statut !== "ENVOYE" ? STATUTS_TEXTO[t.statut] : null;
          return (
            <div key={t.id} className={`txt-bulle ${sortant ? "envoye" : "recu"}`}>
              {(!i || cleJourQuebec(fil.textos[i - 1].creeLe) !== jour) && <p className="txt-jour">{libelleJour(jour, aujourdhui)}</p>}
              <p className="texte">{t.corps}</p>
              <small>
                {[heureCourte(t.creeLe), sortant && (t.employeNom || "parti tout seul"), sortant && t.type !== "MESSAGE" && (LIBELLES_TYPES[t.type] || t.type)].filter(Boolean).join(" · ")}
                {t.bonId && fil.bons[t.bonId] && <> · <Link href={`/bons/${t.bonId}`}>bon {fil.bons[t.bonId]}</Link></>}
                {t.factureAboId && fil.factures[t.factureAboId] && <> · <Link href={`/abonnements/factures/${t.factureAboId}`}>facture {fil.factures[t.factureAboId]}</Link></>}
                {statut && <> · <b style={{ color: statut.couleur }}>{statut.libelle}</b></>}
              </small>
              {t.erreur && <small className="erreur">{t.erreur}</small>}
            </div>
          );
        })}
      </div>
      {fil.refuse ? (
        <div className="pied"><p className="ntf-mot"><Icone nom="bloque" taille={15} /><span>Ce client a répondu ARRET : il ne reçoit plus nos textos. Il peut répondre RETOUR pour les recevoir de nouveau.</span></p></div>
      ) : (
        <form className="pied" onSubmit={soumettre}>
          {erreur && <p className="refus" role="alert">{erreur}</p>}
          <div className="txt-ecrire">
            <textarea className="champ" rows={2} maxLength={MAX} value={corps} onChange={(e) => setCorps(e.target.value)} onKeyDown={auClavier} placeholder="Écrire un texto…" aria-label="Texto à envoyer" />
            <button type="submit" disabled={occupe || !corps.trim()}>{occupe ? "Envoi…" : "Envoyer"}</button>
          </div>
          <div className="txt-bas"><span>{compte(corps)}</span>{fil.client && <Link href={`${dossiers}/${fil.client.id}`}>Son dossier</Link>}</div>
        </form>
      )}
    </Panneau>
  );
}

// À qui : un client cherché par son nom, ou un numéro
export function NouveauTexto({ ouvert, onFermer, onEnvoye }) {
  const [a, setA] = useState("");
  const [client, setClient] = useState(null); // { id, nom, telephone }
  const [trouves, setTrouves] = useState([]);
  const [corps, setCorps] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState(null);
  const numero = numeroE164(client?.telephone || a);

  useEffect(() => {
    const q = a.trim();
    if (client || q.length < 2) return setTrouves([]);
    let actif = true;
    const minuterie = setTimeout(() => envoyer(`/api/textos/clients?q=${encodeURIComponent(q)}`, "GET").then((r) => actif && setTrouves(r.clients)).catch(() => {}), 200);
    return () => { actif = false; clearTimeout(minuterie); };
  }, [a, client]);

  async function soumettre(e) {
    e.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const { texto } = await envoyer("/api/textos/envoyer", "POST", { telephone: numero, corps, type: "MESSAGE", clientId: client?.id });
      onEnvoye(texto.telephone);
    } catch (err) {
      setErreur(err.message);
      setOccupe(false);
    }
  }

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Nouveau texto" sous="Du numéro de l'entreprise">
      <form className="ntf-form" onSubmit={soumettre}>
        <div className="corps">
          {client ? (
            <p className="txt-choisi"><span><b>{client.nom}</b><small>{client.telephone}</small></span><button type="button" onClick={() => { setClient(null); setA(""); }}>Changer</button></p>
          ) : (
            <label>À qui
              <input className="champ" value={a} onChange={(e) => setA(e.target.value)} placeholder="Nom du client ou numéro" autoComplete="off" autoFocus />
            </label>
          )}
          {trouves.length > 0 && <div className="txt-trouves">{trouves.map((c) => <button key={c.id} type="button" onClick={() => { setClient(c); setTrouves([]); }}><b>{c.nom}</b><small>{c.telephone}</small></button>)}</div>}
          <label>Texto
            <textarea className="champ" rows={5} maxLength={MAX} value={corps} onChange={(e) => setCorps(e.target.value)} onKeyDown={auClavier} />
          </label>
          <small>{compte(corps)}</small>
        </div>
        <div className="pied">
          {erreur && <p className="refus" role="alert">{erreur}</p>}
          <button type="submit" className="principal" disabled={occupe || !numero || !corps.trim()}><Icone nom="bulle" taille={17} />{occupe ? "Envoi…" : numero ? `Envoyer à ${client?.nom || numeroLisible(numero)}` : "Choisis à qui l'envoyer"}</button>
        </div>
      </form>
    </Panneau>
  );
}
