"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icone } from "./StyleSection";
import { TuileMenu } from "./MenuNavigation";
import { TYPES_RECHERCHE, pagesOffertes, chercherPages, decouper, assezLong } from "@/lib/rechercheRapideCalculs";
import { motsRecherche } from "@/lib/recherche";

// Recherche rapide, dans la bande du haut de toutes les pages : Ctrl+K (⌘K
// sur Mac) ou un clic ouvre une fenêtre où taper un nom, un téléphone, une
// plaque ou un numéro — les fiches (GET /api/recherche, seulement celles que
// la personne peut ouvrir), et les pages et actions par leur nom. Flèches et
// Entrée, ou un clic ; Ctrl+Entrée ouvre dans un nouvel onglet. Vide, elle
// montre les dernières fiches ouvertes d'ici, gardées sur l'appareil pour
// cette personne, et ce qu'on peut créer.
const DELAI = 180; // ms après la dernière lettre
const NB_RECENTS = 6;
const NB_CREER = 8; // bon, soumission, facture comptoir, client, pièce, scan, rendez-vous, pneus

function lireRecents(cle) {
  try {
    const liste = JSON.parse(localStorage.getItem(cle) || "[]");
    return Array.isArray(liste) ? liste.filter((r) => r?.titre && String(r.href).startsWith("/") && TYPES_RECHERCHE[r.type]).slice(0, NB_RECENTS) : [];
  } catch { return []; }
}

const dePage = (p) => ({ cle: p.href, href: p.href, titre: p.label, detail: p.sous || (p.groupe !== "Accueil" ? p.groupe : null), tuile: { icone: p.icone, groupe: p.groupe, couleur: p.couleur } });
const deFiche = (type, r) => ({ cle: `${type}:${r.id}`, href: r.href, titre: r.titre, detail: r.detail, etat: r.etat, type, id: r.id, tuile: TYPES_RECHERCHE[type] });

export default function RechercheRapide({ liens, gerant, personne }) {
  const [ouvert, setOuvert] = useState(false);
  const [mac, setMac] = useState(false);
  const bouton = useRef(null);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform || ""));
    const raccourci = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault(); // Ctrl+K du navigateur : sa barre d'adresse
        setOuvert((v) => !v);
      }
    };
    window.addEventListener("keydown", raccourci);
    return () => window.removeEventListener("keydown", raccourci);
  }, []);

  function fermer() {
    setOuvert(false);
    bouton.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <button ref={bouton} type="button" className="recherche-champ" onClick={() => setOuvert(true)} aria-label="Rechercher" aria-haspopup="dialog" title={`Rechercher (${mac ? "⌘" : "Ctrl+"}K)`}>
        <Icone nom="loupe" taille={18} />
        <span>Rechercher…</span>
        <kbd className="touche">{mac ? "⌘ K" : "Ctrl K"}</kbd>
      </button>
      {ouvert && createPortal(<Fenetre liens={liens} gerant={gerant} personne={personne} onFermer={fermer} />, document.body)}
    </>
  );
}

function Fenetre({ liens, gerant, personne, onFermer }) {
  const router = useRouter();
  const idListe = useId();
  const champ = useRef(null);
  const entree = useRef(null); // Entrée faite avant la réponse : la recherche à ouvrir dès qu'elle arrive
  const cleRecents = `recherche-recents:${personne}`;
  const [texte, setTexte] = useState("");
  const [recents, setRecents] = useState(() => lireRecents(cleRecents));
  const [reponse, setReponse] = useState({ q: "", groupes: [], mots: [] });
  const [erreur, setErreur] = useState("");
  const [choix, setChoix] = useState(0);
  const pages = useMemo(() => pagesOffertes(liens, { gerant }), [liens, gerant]);
  const q = texte.trim();
  const cherche = assezLong(q);
  const enAttente = cherche && reponse.q !== q && !erreur;

  // La page derrière ne défile pas tant que la fenêtre est ouverte
  useEffect(() => {
    champ.current?.focus();
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = avant; };
  }, []);

  // Une seule recherche à la fois : la précédente est abandonnée dès qu'une
  // autre lettre est tapée, sa réponse ne peut donc pas arriver après
  useEffect(() => {
    setErreur("");
    if (!cherche) { setReponse({ q: "", groupes: [], mots: [] }); return; }
    const controleur = new AbortController();
    const minuterie = setTimeout(async () => {
      try {
        const res = await fetch(`/api/recherche?q=${encodeURIComponent(q)}`, { signal: controleur.signal });
        if (!res.ok) { setErreur(res.status === 401 ? "Ta session est terminée : reconnecte-toi." : "La recherche n'a pas répondu. Réessaie."); return; }
        const data = await res.json();
        setReponse({ q, groupes: data.groupes, mots: data.mots });
      } catch (e) {
        if (e.name !== "AbortError") setErreur("Pas de réponse — vérifie ta connexion.");
      }
    }, DELAI);
    return () => { clearTimeout(minuterie); controleur.abort(); };
  }, [q, cherche]);

  // Ce qui est affiché, par groupe. Les pages dont le nom commence par la
  // recherche passent devant les fiches ; les autres, à la fin.
  const groupes = useMemo(() => {
    if (!q) {
      const creer = pages.filter((p) => p.creer).slice(0, NB_CREER);
      return [
        { titre: "Ouvertes récemment", lignes: recents.map((r) => deFiche(r.type, r)), effacer: true },
        creer.length ? { titre: "Créer", lignes: creer.map(dePage) } : { titre: "Aller à", lignes: pages.slice(0, 8).map(dePage) },
      ].filter((g) => g.lignes.length);
    }
    const trouvees = chercherPages(q, pages);
    const groupe = (titre, liste) => ({ titre, lignes: liste.map(dePage) });
    return [
      groupe("Aller à", trouvees.filter((p) => p.rang === 0)),
      ...(cherche && !erreur ? reponse.groupes : []).map((g) => ({ titre: TYPES_RECHERCHE[g.type].label, lignes: g.resultats.map((r) => deFiche(g.type, r)), plus: g.plus })),
      groupe("Pages", trouvees.filter((p) => p.rang > 0)),
    ].filter((g) => g.lignes.length);
  }, [q, cherche, erreur, pages, recents, reponse]);
  const lignes = groupes.flatMap((g) => g.lignes);
  const actif = Math.min(choix, Math.max(0, lignes.length - 1));
  const mots = cherche && reponse.q ? reponse.mots : motsRecherche(q);

  useEffect(() => { setChoix(0); }, [q]);
  useEffect(() => { document.getElementById(`${idListe}-${actif}`)?.scrollIntoView({ block: "nearest" }); }, [actif, idListe]);

  // Entrée tapée avant la réponse (ou code lu par un lecteur) : le premier
  // résultat s'ouvre dès qu'il arrive, si la recherche n'a pas changé
  useEffect(() => {
    if (!entree.current || reponse.q !== q) return;
    const voulue = entree.current;
    entree.current = null;
    if (voulue === q && lignes.length) ouvrir(lignes[0]);
  }, [reponse]); // eslint-disable-line react-hooks/exhaustive-deps

  function ouvrir(ligne) {
    retenir(ligne);
    onFermer();
    router.push(ligne.href);
  }
  function retenir(ligne) {
    if (!ligne.type) return;
    const { type, id, titre, detail, href } = ligne;
    const suite = [{ type, id, titre, detail, href }, ...recents.filter((r) => r.href !== href || r.type !== type)].slice(0, NB_RECENTS);
    try { localStorage.setItem(cleRecents, JSON.stringify(suite)); } catch { /* stockage refusé : pas de fiches récentes */ }
  }
  function effacerRecents() {
    try { localStorage.removeItem(cleRecents); } catch { /* rien à effacer */ }
    setRecents([]);
    champ.current?.focus();
  }

  function touche(e) {
    if (e.key === "Escape") { e.preventDefault(); onFermer(); return; }
    // La fenêtre garde la tabulation : le champ, la liste aux flèches
    if (e.key === "Tab") { e.preventDefault(); champ.current?.focus(); return; }
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && e.target === champ.current && enAttente && !(lignes[actif] && !lignes[actif].type)) { e.preventDefault(); entree.current = q; return; }
    if (!lignes.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setChoix((actif + 1) % lignes.length); }
    if (e.key === "ArrowUp") { e.preventDefault(); setChoix((actif - 1 + lignes.length) % lignes.length); }
    if (e.key === "Enter" && e.target === champ.current) {
      e.preventDefault();
      const ligne = lignes[actif];
      if (e.ctrlKey || e.metaKey) { retenir(ligne); window.open(ligne.href, "_blank", "noopener"); return; }
      ouvrir(ligne);
    }
  }

  let rang = -1;
  return (
    <div className="recherche-fond" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }} onKeyDown={touche}>
      <div className="recherche-boite" role="dialog" aria-modal="true" aria-label="Recherche rapide">
        <div className="recherche-saisie">
          <Icone nom="loupe" taille={21} />
          <input
            ref={champ} type="search" value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={100}
            placeholder="Nom, téléphone, numéro, page…" aria-label="Rechercher"
            role="combobox" aria-expanded={lignes.length > 0} aria-controls={idListe} aria-autocomplete="list" aria-activedescendant={lignes.length ? `${idListe}-${actif}` : undefined}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
          />
          {enAttente && <span className="recherche-attente" aria-hidden="true" />}
          <button type="button" className="touche" onClick={onFermer} aria-label="Fermer la recherche" style={{ padding: "8px 10px" }}><span className="recherche-echap">Échap</span><span className="recherche-fermer">Fermer</span></button>
        </div>

        <div className="recherche-liste" id={idListe} role="listbox" aria-label="Résultats">
          {groupes.map((g) => (
            <div key={g.titre} role="group" aria-label={g.titre}>
              <div className="recherche-groupe">
                <span>{g.titre}</span>
                {g.plus && <small>Les {g.lignes.length} premiers — précise pour en voir d'autres</small>}
                {g.effacer && <button type="button" onClick={effacerRecents} style={{ border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 600, letterSpacing: 0, textTransform: "none", color: "var(--text-muted)", cursor: "pointer", textDecoration: "underline" }}>Effacer</button>}
              </div>
              {g.lignes.map((ligne) => {
                rang += 1;
                const i = rang;
                return (
                  <Link
                    key={ligne.cle} id={`${idListe}-${i}`} href={ligne.href} prefetch={false} className="recherche-ligne" role="option" aria-selected={i === actif} tabIndex={-1}
                    onMouseMove={() => { if (i !== actif) setChoix(i); }}
                    onClick={(e) => { retenir(ligne); if (!e.ctrlKey && !e.metaKey && !e.shiftKey) onFermer(); }}
                  >
                    <TuileMenu lien={ligne.tuile} taille={34} />
                    <span className="recherche-texte">
                      <span className="recherche-titre"><Evidence texte={ligne.titre} mots={q ? mots : []} /></span>
                      {ligne.detail && <span className="recherche-detail"><Evidence texte={ligne.detail} mots={q && ligne.type ? mots : []} /></span>}
                    </span>
                    {ligne.etat && <span className="recherche-etat" style={{ "--etat": ligne.etat.couleur }}>{ligne.etat.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
          <div role="status">
            {erreur && <p className="recherche-message">{erreur}</p>}
            {q && !erreur && !enAttente && !lignes.length && (
              <p className="recherche-message">{cherche ? <>Rien trouvé pour <strong>« {q} »</strong>.<br />Essaie une partie du nom, les derniers chiffres du téléphone ou un numéro.</> : "Continue à taper : au moins deux caractères."}</p>
            )}
          </div>
        </div>

        <div className="recherche-pied" aria-hidden="true">
          <span><kbd className="touche">↑ ↓</kbd>choisir</span>
          <span><kbd className="touche">Entrée</kbd>ouvrir</span>
          <span><kbd className="touche">Ctrl Entrée</kbd>nouvel onglet</span>
        </div>
      </div>
    </div>
  );
}

function Evidence({ texte, mots }) {
  return mots.length ? decouper(texte, mots).map((m, i) => (m.trouve ? <mark key={i}>{m.texte}</mark> : m.texte)) : texte;
}
