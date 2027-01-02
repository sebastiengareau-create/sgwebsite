// Texte obligatoire de l'avis de modification du bail d'un logement : annexe I
// du Règlement sur le contenu obligatoire de l'avis de modification du bail
// d'un logement (RLRQ, c. T-15.01, r. 1.1), à reproduire mot à mot dans
// chaque avis. Décret 1733-2024 (Gazette officielle du 11 décembre 2024),
// modifié par le décret 1489-2026 (16 décembre 2026) pour les avis transmis
// depuis le 1er janvier 2027 : paragraphe 2, 1° (coopératives).
//
// Le TAL annonce les changements chaque décembre (page d'accueil de
// tal.gouv.qc.ca, « Modifications législatives et réglementaires »). Nouveau
// texte : ajouter une version, sans toucher aux anciennes — un avis déjà
// envoyé se reproduit avec sa version quand le locataire le signe.
//
// retrait : 1 pour une ligne numérotée (1°, 2°, 3°).

export const VERSION_TEXTE_AVIS = "2027-01-01";

const TEXTES = {
  "2027-01-01": [
    { texte: "1. Le locataire qui reçoit cet avis a le choix entre trois réponses :" },
    { texte: "1° J'accepte le renouvellement du bail avec ses modifications;", retrait: 1 },
    { texte: "2° Je refuse les modifications proposées et je renouvelle mon bail;", retrait: 1 },
    { texte: "3° Je ne renouvelle pas mon bail et je quitterai le logement à la fin du bail.", retrait: 1 },
    { texte: "Le locataire qui refuse les modifications ou qui a l'intention de quitter le logement à la fin du bail doit en aviser le locateur dans le mois de la réception de l'avis de modification du bail. S'il omet de le faire, il est réputé avoir accepté la reconduction du bail aux conditions proposées par le locateur." },
    { texte: "2. Le refus des modifications proposées oblige toutefois le locataire à quitter le logement à la fin du bail dans les cas suivants (art. 1945 et 1955 C.c.Q) :" },
    { texte: "1° la section du bail relative aux restrictions au droit à la fixation du loyer et à la modification du bail d'un logement situé dans une coopérative d'habitation a été cochée selon la restriction applicable;", retrait: 1 },
    { texte: "2° la section du bail relative aux restrictions au droit à la fixation du loyer et à la modification du bail indique que le logement est situé dans un immeuble construit ou dont l'affectation a été changée depuis cinq ans ou moins.", retrait: 1 },
    { texte: "Dans ce dernier cas, si le bail a été conclu après le 20 février 2024 et que l'immeuble était prêt à l'usage auquel il est destiné après cette date, le locateur doit également, pour invoquer la restriction au droit à la fixation du loyer à l'encontre du locataire, indiquer au bail le loyer maximal qu'il pourra imposer dans les 5 années qui suivent la date à laquelle l'immeuble était prêt à l'habitation." },
    { texte: "3. Si le locataire refuse les modifications proposées, telle une augmentation de loyer, le locateur peut, dans le mois de la réception de l'avis de refus, s'adresser au Tribunal administratif du logement pour faire fixer le loyer ou faire statuer sur toute autre modification du bail." },
    { texte: "Le locataire et le locateur devront alors respecter la décision du Tribunal. Si le locateur ne s'adresse pas au Tribunal dans le mois suivant le refus, le bail est renouvelé au même loyer et aux mêmes autres conditions." },
    { texte: "Les frais liés à la demande du locateur sont à sa charge. Le Tribunal a toutefois la discrétion d'ordonner au locataire de rembourser ces frais, notamment lorsque le Tribunal accorde une augmentation au moins égale à celle demandée par le locateur dans l'avis de modification du bail et que celui-ci avait, avant le dépôt de son recours, permis au locataire d'avoir accès aux données pertinentes afin de prendre une décision éclairée sur l'augmentation." },
  ],
};

// Texte d'une version, ou null (avis produit avant que le texte y soit)
export const texteObligatoireAvis = (version = VERSION_TEXTE_AVIS) => TEXTES[version] || null;
