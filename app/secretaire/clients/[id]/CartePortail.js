"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MESSAGES_TEXTO } from "@/lib/textos";
import BoutonTexto from "../../../components/BoutonTexto";
import { Tete } from "../../../components/CarteDossier";
import { Icone } from "../../../components/StyleSection";

const DATE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

// Fiche du client → son portail (lib/portailClient.js) : créer le lien,
// l'envoyer par courriel ou texto, le copier, en créer un nouveau ou le retirer
export default function CartePortail({ client, portail }) {
  const router = useRouter();
  const [lien, setLien] = useState(portail.lien);
  const [enCours, setEnCours] = useState(null);
  const [message, setMessage] = useState(null);

  async function action(nom) {
    if (nom === "desactiver" && !window.confirm("Retirer l'accès ? Le lien du client ne fonctionnera plus.")) return;
    if (nom === "activer" && lien && !window.confirm("Créer un nouveau lien ? L'ancien ne fonctionnera plus.")) return;
    setEnCours(nom);
    setMessage(null);
    const res = await fetch(`/api/clients/${client.id}/portail`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: nom }) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnCours(null);
    if (!res?.ok) return setMessage({ texte: data?.erreur || "Pas de réponse du serveur. Réessaie.", erreur: true });
    if (nom === "activer") { setLien(data.lien); setMessage({ texte: "Lien créé. Envoie-le au client." }); }
    if (nom === "desactiver") { setLien(null); setMessage({ texte: "Accès retiré." }); }
    if (nom === "envoyer") setMessage({ texte: `Lien envoyé à ${data.a}.` });
    router.refresh();
  }

  async function copier() {
    const ok = await navigator.clipboard?.writeText(lien).then(() => true).catch(() => false);
    setMessage(ok ? { texte: "Lien copié." } : { texte: lien });
  }

  return (
    <section className="bon-carte">
      <Tete icone="globe" titre="Portail client" />
      <p className="rien">{lien ? (portail.vuLe ? `Dernière visite : ${DATE.format(new Date(portail.vuLe))}.` : "Lien créé, pas encore visité.") : "Son dossier en ligne : factures, travaux, rendez-vous et véhicules."}</p>
      <div className="bon-boutons">
        {lien ? (
          <>
            {client.courriel && portail.courrielPret && <button type="button" className="bon-bouton plein" onClick={() => action("envoyer")} disabled={!!enCours}><Icone nom="courriel" taille={15} />{enCours === "envoyer" ? "Envoi…" : "Envoyer par courriel"}</button>}
            <BoutonTexto telephone={client.telephone} message={MESSAGES_TEXTO.portail({ nom: client.nom, lien, nomEntreprise: portail.nomEntreprise })} type="LIEN" clientId={client.id} className="bon-bouton" libelle={<><Icone nom="bulle" taille={15} />Par texto</>} />
            <button type="button" className="bon-bouton" onClick={copier}>Copier le lien</button>
            <a className="bon-bouton" href={lien} target="_blank" rel="noopener noreferrer">Voir comme le client</a>
            <button type="button" className="bon-bouton" onClick={() => action("activer")} disabled={!!enCours}>Nouveau lien</button>
            <button type="button" className="bon-bouton danger" onClick={() => action("desactiver")} disabled={!!enCours}>Retirer l&apos;accès</button>
          </>
        ) : <button type="button" className="bon-bouton plein" onClick={() => action("activer")} disabled={!!enCours}>{enCours === "activer" ? "Création…" : "Créer le lien du portail"}</button>}
      </div>
      {message && <p className={message.erreur ? "erreur" : "rien"} role={message.erreur ? "alert" : "status"} style={{ overflowWrap: "anywhere" }}>{message.texte}</p>}
    </section>
  );
}
