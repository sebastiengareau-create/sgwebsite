// Documents PDF du module Abonnements (lib/abonnements.js) : facture d'une
// période ou ponctuelle, reçu d'un paiement, lettre d'entente (avec la
// signature du client et son certificat une fois signée) et lettre de
// bienvenue. Même en-tête que
// les factures du garage (logo, coordonnées : enteteDocument).

import PDFDocument from "pdfkit";
import { chargerLogoPdf, dessinerLogo } from "./logoPdf";
import { enteteDocument } from "./pdfFacture";
import { argentPdf } from "./format";
import { lignesAdresse } from "./adresse";
import { lireParametres } from "./parametres";
import { MODES_PAIEMENT, libelle, jourISO, dateLongue, libellePeriode, soldeFacture, etatFacture } from "./abonnementsCalculs";

const NOIR = "#17150f";
const GRIS = "#666666";
const ACCENT = "#c47f1f";
const FOND = "#f2f0ea";
const G = 50; // marge
const L = 512; // largeur utile

const pdfTexte = (t) => String(t ?? "").replace(/⋮/g, "(trois points)").replace(/[  ]/g, " ").replace(/−/g, "-").replace(/→/g, "à").replace(/[“”]/g, "\"").replace(/[‘’]/g, "'");
const argent = (n) => argentPdf(n);
const qte = (q) => String(Math.round((Number(q) || 0) * 100) / 100).replace(".", ",");
const dateHeure = (d) => new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(d)).replace(/^1 /, "1er ");

async function nouveauDoc(titre) {
  await chargerLogoPdf();
  const doc = new PDFDocument({ size: "LETTER", margin: G, bufferPages: true, info: { Title: titre } });
  const morceaux = [];
  const fini = new Promise((resolve, reject) => {
    doc.on("data", (m) => morceaux.push(m));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);
  });
  return { doc, fini };
}

// L'entreprise en haut à gauche : son logo dans ses proportions
// (lib/logoPdf.js), son nom et ses coordonnées à droite du logo. Retourne
// le bas du logo (0 sans logo).
function enTeteEntreprise(doc, entreprise) {
  const logo = dessinerLogo(doc, G, G, { largeur: 120, hauteur: 46 });
  const x = logo ? G + logo.largeur + 12 : G;
  const w = G + 300 - x;
  doc.font("Helvetica-Bold").fontSize(12).fillColor(NOIR).text(pdfTexte(entreprise.nomEntreprise), x, G, { width: w });
  doc.font("Helvetica").fontSize(9).fillColor(GRIS);
  const ville = [entreprise.ville, entreprise.province, entreprise.codePostal].filter(Boolean).join(" ");
  for (const l of [entreprise.adresseLigne1, ville || entreprise.adresseLigne2, entreprise.telephone, entreprise.courriel]) if (l) doc.text(pdfTexte(l), x, doc.y, { width: w });
  return logo ? G + logo.hauteur : 0;
}

function piedPage(doc, texte) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const bas = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font("Helvetica").fontSize(7.5).fillColor(GRIS).text(pdfTexte(`${texte}${range.count > 1 ? ` — page ${i - range.start + 1} de ${range.count}` : ""}`), G, 792 - 34, { width: L, align: "center" });
    doc.page.margins.bottom = bas;
  }
}

// Bloc « Facturé à » à gauche, détails à droite
function blocClient(doc, facture, details) {
  const y0 = doc.y;
  const c = facture.client;
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(GRIS).text("FACTURÉ À", G, y0);
  doc.font("Helvetica-Bold").fontSize(11).fillColor(NOIR).text(pdfTexte(c.nom), G, doc.y + 2, { width: 260 });
  doc.font("Helvetica").fontSize(9.5).fillColor(NOIR);
  if (facture.abonnement?.contactNom && facture.abonnement.contactNom !== c.nom) doc.text(pdfTexte(`a/s de ${facture.abonnement.contactNom}`), { width: 260 });
  for (const l of lignesAdresse(c)) doc.text(pdfTexte(l), { width: 260 });
  for (const l of [c.telephone, facture.abonnement?.contactCourriel || c.courriel]) if (l) doc.fillColor(GRIS).text(pdfTexte(l), { width: 260 });
  const basGauche = doc.y;
  let y = y0;
  for (const [l, v] of details) {
    if (!v) continue;
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(pdfTexte(l), 330, y, { width: 100 });
    doc.font("Helvetica-Bold").fillColor(NOIR).text(pdfTexte(v), 430, y, { width: 132, align: "right" });
    y = Math.max(doc.y, y + 13) + 2;
  }
  doc.y = Math.max(basGauche, y) + 14;
  doc.x = G;
}

function tableauLignes(doc, lignes) {
  const cols = [{ t: "Description", x: G, w: 300 }, { t: "Qté", x: G + 300, w: 50, a: "right" }, { t: "Prix", x: G + 355, w: 72, a: "right" }, { t: "Montant", x: G + 432, w: 80, a: "right" }];
  const yT = doc.y;
  doc.rect(G, yT, L, 20).fill(FOND);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(NOIR);
  for (const c of cols) doc.text(c.t, c.x + 6, yT + 6, { width: c.w - 12, align: c.a || "left" });
  doc.y = yT + 26;
  for (const l of lignes) {
    if (doc.y > 680) doc.addPage();
    const y = doc.y;
    doc.font("Helvetica").fontSize(9.5).fillColor(NOIR).text(pdfTexte(l.description), cols[0].x + 6, y, { width: cols[0].w - 12 });
    const bas = doc.y;
    doc.text(qte(l.quantite), cols[1].x + 6, y, { width: cols[1].w - 12, align: "right" });
    doc.text(argent(l.prixUnitaire), cols[2].x + 6, y, { width: cols[2].w - 12, align: "right" });
    doc.font("Helvetica-Bold").text(argent(l.montant), cols[3].x + 6, y, { width: cols[3].w - 12, align: "right" });
    doc.y = Math.max(bas, doc.y) + 6;
    doc.strokeColor("#e2ded4").lineWidth(0.5).moveTo(G, doc.y - 3).lineTo(G + L, doc.y - 3).stroke();
  }
  doc.moveDown(0.6);
}

function ligneTotal(doc, libelleTotal, montant, { gras = false, couleur = NOIR, taille = 10 } = {}) {
  const y = doc.y;
  doc.font(gras ? "Helvetica-Bold" : "Helvetica").fontSize(taille).fillColor(couleur).text(pdfTexte(libelleTotal), 300, y, { width: 150, align: "right" });
  doc.text(montant, 452, y, { width: 104, align: "right" });
  doc.y = Math.max(doc.y, y + taille + 2) + 3;
}

// lien : { texte, url } en tête du bloc — l'adresse sur sa propre ligne,
// cliquable et jamais coupée (pdfkit la brisait au trait d'union du jeton)
function encadre(doc, titreBloc, texte, lien = null) {
  if (!String(texte || "").trim() && !lien) return;
  if (doc.y > 650) doc.addPage();
  const y = doc.y;
  doc.font("Helvetica").fontSize(9);
  const hTexte = String(texte || "").trim() ? doc.heightOfString(pdfTexte(texte), { width: L - 24 }) : 0;
  const hLien = lien ? doc.heightOfString(pdfTexte(lien.texte), { width: L - 24 }) + 16 : 0;
  const h = hTexte + hLien + 30;
  doc.roundedRect(G, y, L, h, 6).fill(FOND);
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(GRIS).text(pdfTexte(titreBloc.toUpperCase()), G + 12, y + 9, { width: L - 24 });
  let yt = y + 21;
  if (lien) {
    doc.font("Helvetica").fontSize(9).fillColor(NOIR).text(pdfTexte(lien.texte), G + 12, yt, { width: L - 24 });
    yt = doc.y + 2;
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(ACCENT).text(lien.url, G + 12, yt, { width: L - 24, link: lien.url, underline: true, lineBreak: false });
    yt += 14;
  }
  if (hTexte) doc.font("Helvetica").fontSize(9).fillColor(NOIR).text(pdfTexte(texte), G + 12, yt, { width: L - 24 });
  doc.y = y + h + 10;
  doc.x = G;
}

// Facture. f : FactureAbonnement avec client, abonnement, lignes, paiements ;
// reglages : lireReglagesAbo()
// options.lienCarte : page de paiement en ligne de la facture, si offerte ;
// quoiLien : comment on y paie (libellePaiementEnLigne : « par carte de crédit
// ou par virement Interac ») ; prelevement : état du prélèvement automatique
// de la facture (etatPrelevementDeFacture, lib/prelevements.js) — prévu ou en
// cours, il remplace « Pour payer »
export async function pdfFactureAbonnement(f, entreprise, reglages, { lienCarte = null, quoiLien = "par carte de crédit", prelevement = null } = {}) {
  const dict = await lireParametres(["tps_numero", "tvq_numero"]);
  const { doc, fini } = await nouveauDoc(`Facture ${f.numero}`);
  const etat = etatFacture(f);
  enteteDocument(doc, entreprise, { titre: "FACTURE", numero: f.numero, date: f.dateEmission, statut: etat === "PAYEE" ? "PAYÉE" : etat === "ANNULEE" ? "ANNULÉE" : null });
  blocClient(doc, f, [
    ["Date", dateLongue(jourISO(f.dateEmission))],
    ["Échéance", f.statut === "ANNULEE" ? null : dateLongue(jourISO(f.dateEcheance))],
    ["Période", f.periodeDebut ? libellePeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin)) : null],
    ["Abonnement", f.abonnement?.titre],
  ]);
  tableauLignes(doc, f.lignes);

  ligneTotal(doc, "Sous-total", argent(f.sousTotal));
  if (f.tpsMontant > 0 || f.tpsTaux > 0) ligneTotal(doc, `TPS (${String(f.tpsTaux).replace(".", ",")} %)${dict.tps_numero ? ` n° ${dict.tps_numero}` : ""}`, argent(f.tpsMontant), { taille: 9 });
  if (f.tvqMontant > 0 || f.tvqTaux > 0) ligneTotal(doc, `TVQ (${String(f.tvqTaux).replace(".", ",")} %)${dict.tvq_numero ? ` n° ${dict.tvq_numero}` : ""}`, argent(f.tvqMontant), { taille: 9 });
  doc.strokeColor(NOIR).lineWidth(1).moveTo(380, doc.y).lineTo(G + L, doc.y).stroke();
  doc.y += 4;
  ligneTotal(doc, "Total", argent(f.total), { gras: true, taille: 12 });
  if (f.montantPaye > 0.005 && f.statut !== "ANNULEE") {
    ligneTotal(doc, "Payé", `-${argent(f.montantPaye)}`, { taille: 9.5 });
    ligneTotal(doc, "Solde à payer", argent(soldeFacture(f)), { gras: true, couleur: soldeFacture(f) > 0.005 ? ACCENT : NOIR });
  }
  if (!f.tpsTaux && !f.tvqTaux) {
    doc.font("Helvetica").fontSize(8).fillColor(GRIS).text("Aucune taxe facturée : fournisseur non inscrit aux fichiers de la TPS et de la TVQ (petit fournisseur).", 300, doc.y + 2, { width: 256, align: "right" });
  }
  doc.x = G;
  doc.moveDown(1.2);

  if (f.statut === "ANNULEE") encadre(doc, "Facture annulée", `Annulée le ${f.annuleeLe ? dateLongue(jourISO(f.annuleeLe)) : ""}${f.motifAnnulation ? ` — ${f.motifAnnulation}` : ""}. Rien n'est à payer.`);
  if (f.paiements?.length && f.statut !== "ANNULEE") {
    encadre(doc, "Paiements reçus", f.paiements.map((p) => `${dateLongue(jourISO(p.date))} — ${argent(p.montant)} (${libelle(MODES_PAIEMENT, p.mode)}${p.reference ? `, réf. ${p.reference}` : ""})`).join("\n"));
  }
  if (f.note) encadre(doc, "Note", f.note);
  const automatique = f.statut === "IMPAYEE" && ["PREVU", "EN_COURS"].includes(prelevement?.code);
  if (automatique) {
    const compte = prelevement.banque ? ` (${prelevement.banque})` : "";
    encadre(doc, "Prélèvement automatique", prelevement.code === "PREVU"
      ? `Le solde de cette facture sera prélevé dans votre compte de banque${compte} le ${dateLongue(prelevement.date)}, selon votre accord de débit préautorisé : rien à faire.`
      : `Le prélèvement de cette facture est en cours depuis le ${dateLongue(prelevement.date)}${compte} : rien à faire.`);
  } else if (f.statut !== "ANNULEE" && soldeFacture(f) > 0.005) {
    const modes = reglages.modalites || "Virement bancaire ou comptant.";
    encadre(doc, "Pour payer", lienCarte ? `Ou encore : ${modes}` : modes, lienCarte ? { texte: `En ligne, ${quoiLien} :`, url: lienCarte } : null);
  }
  if (reglages.piedFacture) {
    doc.font("Helvetica-Oblique").fontSize(9.5).fillColor(GRIS).text(pdfTexte(reglages.piedFacture), G, doc.y + 6, { width: L, align: "center" });
  }
  piedPage(doc, `${entreprise.nomEntreprise} — facture ${f.numero}`);
  doc.end();
  return fini;
}

// Reçu d'un paiement
export async function pdfRecuAbonnement(f, paiement, entreprise) {
  const { doc, fini } = await nouveauDoc(`Reçu ${f.numero}`);
  const rang = f.paiements.findIndex((p) => p.id === paiement.id) + 1;
  const numero = `${f.numero}-R${rang || 1}`;
  enteteDocument(doc, entreprise, { titre: "REÇU", numero, date: paiement.date });
  const avant = f.paiements.filter((p, i) => i < rang - 1).reduce((s, p) => s + p.montant, 0);
  const solde = Math.max(0, Math.round((f.total - avant - paiement.montant) * 100) / 100);
  blocClient(doc, f, [
    ["Date du paiement", dateLongue(jourISO(paiement.date))],
    ["Facture", f.numero],
  ]);
  const y = doc.y;
  doc.roundedRect(G, y, L, 70, 8).fill(FOND);
  doc.font("Helvetica").fontSize(10).fillColor(GRIS).text("Montant reçu", G + 16, y + 14);
  doc.font("Helvetica-Bold").fontSize(22).fillColor(NOIR).text(argent(paiement.montant), G + 16, y + 30);
  doc.font("Helvetica").fontSize(10).fillColor(GRIS).text(pdfTexte(`${libelle(MODES_PAIEMENT, paiement.mode)}${paiement.reference ? ` — réf. ${paiement.reference}` : ""}`), G + 260, y + 18, { width: L - 276, align: "right" });
  doc.text(pdfTexte(solde > 0.005 ? `Solde de la facture après ce paiement : ${argent(solde)}` : "Facture payée au complet"), G + 260, y + 38, { width: L - 276, align: "right" });
  doc.y = y + 86;
  doc.x = G;
  if (paiement.note) encadre(doc, "Note", paiement.note);
  doc.font("Helvetica-Oblique").fontSize(9.5).fillColor(GRIS).text("Merci !", G, doc.y + 6, { width: L, align: "center" });
  piedPage(doc, `${entreprise.nomEntreprise} — reçu ${numero}, à conserver`);
  doc.end();
  return fini;
}

// Image d'une signature (data URL PNG) ; rien si elle est illisible
function imageSignature(doc, dataUrl, x, y, largeur, hauteur) {
  const m = /^data:image\/png;base64,(.+)$/.exec(dataUrl || "");
  if (!m) return false;
  try {
    doc.image(Buffer.from(m[1], "base64"), x, y, { fit: [largeur, hauteur], valign: "bottom" });
    return true;
  } catch {
    return false;
  }
}

const navigateurCourt = (ua) => {
  const s = String(ua || "");
  const appareil = /iPhone|iPad/.test(s) ? "iPhone/iPad" : /Android/.test(s) ? "Android" : /Windows/.test(s) ? "Windows" : /Mac OS X|Macintosh/.test(s) ? "Mac" : /Linux/.test(s) ? "Linux" : "";
  const nav = /Edg\//.test(s) ? "Edge" : /Firefox\//.test(s) ? "Firefox" : /Chrome\//.test(s) ? "Chrome" : /Safari\//.test(s) ? "Safari" : "";
  return [nav, appareil].filter(Boolean).join(" sur ") || s.slice(0, 60);
};

// Lettre d'entente. v : { titre, contenu, entreprise, client, abonnement,
// fournisseur, signee } — fournisseur : sa signature apposée avant l'envoi
// ({ nom, signature, le }), dans sa case ; signee : l'entente avec la
// réponse du client (nomInscrit, signature, reponduLe, ip, navigateur,
// empreinte…) : la signature s'imprime dans sa case et le certificat
// s'ajoute à la fin.
export async function pdfEntente({ titre, contenu, entreprise, client, abonnement, fournisseur = null, signee = null }) {
  const { doc, fini } = await nouveauDoc(titre);
  // En-tête : l'entreprise à gauche, la date à droite
  const basLogo = enTeteEntreprise(doc, entreprise);
  doc.y = Math.max(doc.y, basLogo, G + 40) + 18;

  const paragraphes = String(contenu || "").replace(/\r/g, "").split(/\n{2,}/);
  for (const [i, p] of paragraphes.entries()) {
    const lignesP = p.split("\n");
    if (doc.y > 700) doc.addPage();
    if (i === 0 && lignesP.length === 1 && lignesP[0] === lignesP[0].toUpperCase() && lignesP[0].length < 80) {
      doc.font("Helvetica-Bold").fontSize(15).fillColor(NOIR).text(pdfTexte(lignesP[0]), G, doc.y, { width: L, align: "center" });
      doc.moveDown(1);
      continue;
    }
    for (const [j, l] of lignesP.entries()) {
      // Titre d'article : « 3. Début et durée » seul sur sa ligne
      const titreArticle = j === 0 && /^\d+[.)]\s+\S/.test(l) && l.length < 70 && lignesP.length > 1;
      doc.font(titreArticle ? "Helvetica-Bold" : "Helvetica").fontSize(titreArticle ? 10.5 : 10).fillColor(NOIR)
        .text(pdfTexte(l), /^- /.test(l) ? G + 14 : G, doc.y, { width: /^- /.test(l) ? L - 14 : L, lineGap: 1.5 });
      if (titreArticle) doc.moveDown(0.15);
    }
    doc.moveDown(0.7);
  }

  // Signatures
  if (doc.y > 600) doc.addPage();
  doc.moveDown(1);
  const y = doc.y;
  const largeur = 236;
  const caseSignature = (x, qui, nom, sous, image, quand) => {
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(GRIS).text(pdfTexte(qui.toUpperCase()), x, y, { width: largeur });
    if (image) imageSignature(doc, image, x, y + 14, largeur, 52);
    doc.strokeColor(NOIR).lineWidth(0.6).moveTo(x, y + 70).lineTo(x + largeur, y + 70).stroke();
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(NOIR).text(pdfTexte(nom), x, y + 74, { width: largeur });
    doc.font("Helvetica").fontSize(8.5).fillColor(GRIS).text(pdfTexte(sous), x, doc.y + 1, { width: largeur });
    if (quand) doc.text(pdfTexte(quand), x, doc.y + 1, { width: largeur });
  };
  const sigF = fournisseur?.signature ? fournisseur : null;
  caseSignature(
    G, "Le fournisseur", sigF?.nom || entreprise.personneResponsable || entreprise.nomEntreprise, `pour ${entreprise.nomEntreprise}`, sigF?.signature,
    sigF?.le ? `Signé électroniquement le ${dateHeure(sigF.le)}` : signee ? "Entente transmise pour signature par le fournisseur" : null,
  );
  caseSignature(G + L - largeur, "Le client", signee?.nomInscrit || abonnement?.contactNom || client?.nom || "", `pour ${client?.nom || ""}`, signee?.signature, signee?.reponduLe ? `Signé électroniquement le ${dateHeure(signee.reponduLe)}` : null);
  doc.y = y + 120;
  doc.x = G;

  if (signee) {
    doc.addPage();
    doc.font("Helvetica-Bold").fontSize(15).fillColor(NOIR).text("Certificat de signature électronique", G, G, { width: L });
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(pdfTexte(`${entreprise.nomEntreprise} — produit le ${dateHeure(signee.reponduLe || new Date())}`));
    doc.moveDown(1);
    const paires = [
      ["Document", titre],
      ["Référence", signee.id],
      ["Empreinte SHA-256 du document présenté", signee.empreinte],
      ["Signé pour le fournisseur par", sigF?.nom],
      ["Signé par le fournisseur le", sigF?.le ? dateHeure(sigF.le) : null],
      ["Signataire attendu", signee.signataireNom],
      ["Nom inscrit en signant", signee.nomInscrit],
      ["Lien envoyé à", signee.courriel],
      ["Demande faite le", signee.demandeLe ? dateHeure(signee.demandeLe) : null],
      ["Document ouvert le", signee.vuLe ? dateHeure(signee.vuLe) : null],
      ["Signé le", signee.reponduLe ? dateHeure(signee.reponduLe) : null],
      ["Adresse IP", signee.ip],
      ["Navigateur", signee.navigateur ? navigateurCourt(signee.navigateur) : null],
    ];
    for (const [l, v] of paires) {
      if (!v) continue;
      const yy = doc.y;
      doc.font("Helvetica").fontSize(9.5).fillColor(GRIS).text(pdfTexte(l), G, yy, { width: 190 });
      const h = doc.y;
      doc.font("Helvetica-Bold").fillColor(NOIR).text(pdfTexte(v), G + 190, yy, { width: L - 190 });
      doc.y = Math.max(h, doc.y) + 4;
    }
    doc.moveDown(0.5);
    doc.font("Helvetica").fontSize(9).fillColor(GRIS).text(pdfTexte("Le signataire a reçu un lien personnel et secret, a ouvert l'entente, a déclaré l'avoir lue et a consenti à la signer électroniquement en traçant sa signature et en inscrivant son nom. L'empreinte SHA-256 identifie le document présenté : toute modification du fichier la changerait, et elle est vérifiée au moment de la signature."), G, doc.y, { width: L });
    if (signee.signature) {
      doc.moveDown(0.8);
      const yy = doc.y;
      imageSignature(doc, signee.signature, G, yy, 220, 60);
      doc.y = yy + 66;
    }
  }
  piedPage(doc, `${titre}${signee ? " — signée électroniquement" : ""}`);
  doc.end();
  return fini;
}

// Lettre (bienvenue…) : en-tête de l'entreprise, date, destinataire, objet
// en gras, puis le texte ; les lignes « 1. … » et « - … » en retrait.
export async function pdfLettre({ titre, sujet, corps, entreprise, client = null, date = new Date() }) {
  const { doc, fini } = await nouveauDoc(titre);
  const bas = Math.max(doc.y, enTeteEntreprise(doc, entreprise));
  const jour = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto" }).format(date).replace(/^1 /, "1er ");
  doc.font("Helvetica").fontSize(9.5).fillColor(NOIR).text(pdfTexte(`Le ${jour}`), G + L - 200, G, { width: 200, align: "right" });
  doc.y = Math.max(doc.y, bas, G + 70) + 14;
  doc.x = G;
  if (client?.nom) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(NOIR).text(pdfTexte(client.nom), G, doc.y, { width: 300 });
    doc.font("Helvetica").fontSize(9.5);
    for (const l of lignesAdresse(client)) doc.text(pdfTexte(l), { width: 300 });
    doc.moveDown(1.2);
  }
  if (sujet) {
    doc.font("Helvetica-Bold").fontSize(11).fillColor(NOIR).text(pdfTexte(`Objet : ${sujet}`), G, doc.y, { width: L });
    doc.moveDown(1);
  }
  for (const p of String(corps || "").replace(/\r/g, "").split(/\n{2,}/)) {
    if (doc.y > 690) doc.addPage();
    for (const l of p.split("\n")) {
      const retrait = /^(\d+[.)]|-)\s/.test(l);
      doc.font("Helvetica").fontSize(10).fillColor(NOIR).text(pdfTexte(l), retrait ? G + 14 : G, doc.y, { width: retrait ? L - 14 : L, lineGap: 1.5 });
    }
    doc.moveDown(0.7);
  }
  piedPage(doc, `${titre} — ${entreprise.nomEntreprise}`);
  doc.end();
  return fini;
}
