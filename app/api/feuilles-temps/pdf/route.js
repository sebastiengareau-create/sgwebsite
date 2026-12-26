import { Resend } from "resend";
import { obtenirSession } from "@/lib/auth";
import { courrielValide } from "@/lib/courrielDocuments";
import { obtenirInfosEntreprise } from "@/lib/config";
import { accesFeuillesTemps, chargerFeuillesTemps } from "@/lib/quarts";
import { genererPdfFeuillesTemps } from "@/lib/pdfFeuillesTemps";

const FORMAT = /^\d{4}-\d{2}-\d{2}$/;

// Rapport de temps pour la paie, en PDF : ?debut=AAAA-MM-JJ&fin=AAAA-MM-JJ
// [&vue=sommaire] (sommaire de l'équipe seul ; sinon le rapport détaillé)
// — sommaire de l'équipe, détail et total de chaque employé (lib/pdfFeuillesTemps.js).
// &employe=<id> : la feuille d'une seule personne.
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) return new Response(JSON.stringify({ erreur: "Accès refusé." }), { status: 403 });
  const parametres = new URL(request.url).searchParams;
  const debut = parametres.get("debut") || "";
  const fin = parametres.get("fin") || "";
  if (!FORMAT.test(debut) || !FORMAT.test(fin) || fin < debut) {
    return new Response(JSON.stringify({ erreur: "Période invalide." }), { status: 400 });
  }

  const detail = parametres.get("vue") !== "sommaire";
  const [donnees, { nomEntreprise }] = await Promise.all([chargerFeuillesTemps(debut, fin), obtenirInfosEntreprise()]);
  const employe = parametres.get("employe") || null, lui = employe && donnees.feuilles.find((f) => f.employe.id === employe)?.employe;
  if (employe && !lui) return new Response(JSON.stringify({ erreur: "Aucun pointage de cette personne dans la période." }), { status: 404 });
  const pdf = await genererPdfFeuillesTemps(donnees, { debut, fin, nomEntreprise, detail, employe });
  const nom = lui ? `feuille-de-temps-${lui.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, " ").trim().replace(/ /g, "-").toLowerCase()}` : `rapport-de-temps${detail ? "" : "-sommaire"}`;
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nom}-${debut}-au-${fin}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dateLongue = (s) => { const [a, m, j] = s.split("-").map(Number); return `${j} ${MOIS[m - 1]} ${a}`; };
const json = (corps, status = 200) => new Response(JSON.stringify(corps), { status, headers: { "Content-Type": "application/json" } });

// Envoi du rapport par courriel, en pièce jointe :
// { debut, fin, vue: "sommaire" | "detail", destinataires: "a@b.ca, c@d.ca", message }
export async function POST(request) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) return json({ erreur: "Accès refusé." }, 403);
  if (!process.env.RESEND_API_KEY) return json({ erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY manquant)." }, 400);
  const corps = await request.json().catch(() => ({}));
  const debut = String(corps.debut || "");
  const fin = String(corps.fin || "");
  if (!FORMAT.test(debut) || !FORMAT.test(fin) || fin < debut) return json({ erreur: "Période invalide." }, 400);
  const destinataires = [...new Set(String(corps.destinataires || "").split(/[,;\s]+/).map((a) => a.trim()).filter(Boolean))];
  if (!destinataires.length) return json({ erreur: "Entre au moins un courriel." }, 400);
  if (destinataires.length > 5) return json({ erreur: "Cinq courriels au plus." }, 400);
  const invalide = destinataires.find((a) => !courrielValide(a));
  if (invalide) return json({ erreur: `Courriel invalide : ${invalide}` }, 400);
  const detail = corps.vue !== "sommaire";
  const message = String(corps.message || "").trim().slice(0, 2000);

  const [donnees, entreprise] = await Promise.all([chargerFeuillesTemps(debut, fin), obtenirInfosEntreprise()]);
  const { nomEntreprise } = entreprise;
  const pdf = await genererPdfFeuillesTemps(donnees, { debut, fin, nomEntreprise, detail });
  const periode = `du ${dateLongue(debut)} au ${dateLongue(fin)}`;
  const approuvee = donnees.periode?.statut === "VERROUILLEE";
  const texte = [
    "Bonjour,",
    "",
    `Voici le rapport de temps pour la paie${detail ? " (détaillé)" : " (sommaire)"} de la période ${periode}, en pièce jointe.`,
    approuvee ? "La période est approuvée et verrouillée." : "Attention : la période n'est pas encore approuvée, les heures peuvent encore changer.",
    ...(message ? ["", message] : []),
    "",
    session.nom ? `${session.nom}\n${nomEntreprise}` : nomEntreprise,
  ].join("\n");

  const resend = new Resend(process.env.RESEND_API_KEY);
  const adresseEnvoi = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const { error } = await resend.emails.send({
    from: `${nomEntreprise} <${adresseEnvoi}>`,
    to: destinataires,
    ...(courrielValide(entreprise.courriel) ? { replyTo: entreprise.courriel } : {}),
    subject: `Rapport de temps pour la paie — ${periode} — ${nomEntreprise}`,
    text: texte,
    attachments: [{ filename: `rapport-de-temps${detail ? "" : "-sommaire"}-${debut}-au-${fin}.pdf`, content: pdf.toString("base64") }],
  });
  if (error) return json({ erreur: `Courriel non envoyé : ${error.message || "erreur de Resend"}` }, 502);
  return json({ ok: true, destinataires });
}
