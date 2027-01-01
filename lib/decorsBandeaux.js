// Décors photo des bandeaux de liste (app/components/BandeauPhoto.js) : Bons,
// Factures, Soumissions, Comptes à payer, Inventaire, Fournisseurs, Clients,
// Calendrier et Employés ; le tableau de bord de la Vue d'ensemble
// (app/gerant/BandeauEnsemble.js), ses cadrans et ses voyants éteints ;
// l'horloge à pointer de l'Horodateur (app/mecanicien/BandeauHorodateur.js),
// son cadran sans aiguilles ; le bureau des Feuilles de temps
// (app/gerant/feuilles-temps/BandeauFeuilles.js) ; le coffre de la Paie
// (app/gerant/paie/BandeauPaie.js) ; le présentoir de la Comptabilité
// (app/gerant/comptabilite/BandeauCompta.js), sans ses pièces ; et le coffret de
// chronomètres de la Productivité (app/gerant/rapports/BandeauProductivite.js).
// L'Entreposage de pneus : une étiquette par pile (app/pneus/PneusClient.js).
// Les Notifications : les avis épinglés au babillard
// (app/notifications/NotificationsClient.js). Les Rappels d'entretien, les
// Textos, les Jobs en déplacement (et Mes tâches) et les Véhicules à vendre. Les
// Documents (lettres), la Comptabilité et la Paie (rapports, releves), les
// Paramètres (reglages) et le Barème (bareme).
// Les images (public/bandeaux/) montrent des papiers vierges ; l'appli y imprime
// les vraies données. Voici où se trouvent, dans chaque image, les coins de
// chaque papier et de chaque écran :
// [haut-gauche, haut-droite, bas-droite, bas-gauche], en pixels, dans une image
// de 1380 × 220 (large) ou de 1100 × 220 (étroite).
// l, h : dimensions du papier à plat ; texte : grosseur de base de son texte.
// Géométrie tirée du décor 3D : scripts/decors-bandeaux.py ;
// toute nouvelle image demande de la reprendre (public/bandeaux/SOURCES.md).

export const TAILLES_DECOR = { large: { l: 1380, h: 220 }, etroit: { l: 1100, h: 220 } };

// Vu de face : quatre coins d'équerre
const carre = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const rond = (x, y, r) => carre(x - r, y - r, x + r, y + r); // le carré autour d'un cadran

export const DECORS = {
  pneus: {
    large: {
      papier: { l: 112, h: 142, texte: 9.8 },
      papiers: [
        [[757.8, 43.6], [870.3, 45.3], [868.1, 188.5], [755.5, 187]],
        [[921.1, 43.2], [1035.1, 45.9], [1031.4, 189], [917.7, 185.8]],
        [[1082.9, 44.3], [1196.2, 44.6], [1196.3, 187.9], [1082.9, 187.5]],
        [[1244.5, 45.5], [1357.8, 43.4], [1361.2, 186.7], [1247.8, 188.7]],
      ],
    },
    etroit: {
      papier: { l: 138, h: 172, texte: 11.8 },
      papiers: [
        [[717, 33.5], [855.1, 35.7], [852.8, 209], [714.6, 207.3]],
        [[922.4, 33.1], [1063.6, 36.4], [1058.8, 209.8], [917.9, 205.8]],
      ],
    },
  },
  // Une carte à poster par client ; le délai au calendrier
  rappels: {
    large: {
      papier: { l: 184, h: 133, texte: 13 },
      papiers: [
        [[575.8, 41.3], [757.5, 46.4], [754.9, 179.4], [567.8, 173.9]],
        [[769, 49.3], [950.9, 45], [962.5, 178], [775.2, 182.6]],
        [[967.5, 39.2], [1149.7, 42.4], [1160.5, 175.3], [972.9, 172]],
      ],
      calendrier: { l: 101, h: 104, texte: 11, coins: [[1171.8, 47.8], [1273.2, 52.5], [1280.6, 156.6], [1176.9, 151.6]] },
    },
    etroit: {
      papier: { l: 205, h: 146, texte: 14 },
      papiers: [
        [[551.8, 36.7], [753.7, 41.7], [760.3, 188.4], [551.8, 183]],
        [[762.7, 38.9], [964, 34.5], [986, 180.8], [778.2, 185.5]],
      ],
      calendrier: { l: 88, h: 91, texte: 9.6, coins: [[990.7, 55.4], [1079.3, 59.6], [1087.5, 150.3], [997.1, 146]] },
    },
  },
  // Un téléphone par conversation
  textos: {
    large: {
      papier: { l: 97, h: 180, texte: 11.5 },
      papiers: [
        [[671.3, 15.9], [766.7, 18.9], [762.8, 199.5], [663.5, 196.3]],
        [[819.5, 20.3], [914.8, 18.3], [928.5, 198.9], [829.3, 201]],
        [[976.8, 15.6], [1072.3, 17.1], [1084.3, 197.7], [984.9, 196.1]],
        [[1126.1, 20.7], [1221.2, 17.9], [1249.3, 198.4], [1150.4, 201.5]],
      ],
    },
    etroit: {
      papier: { l: 128, h: 186, texte: 14 },
      papiers: [
        [[696, 12.5], [820.9, 16.8], [830, 203.2], [699.9, 198.5]],
        [[878.6, 18.3], [1002.7, 14.8], [1034, 201.1], [904.7, 204.9]],
      ],
    },
  },
  // Un panneau de route par travail en déplacement (et Mes tâches)
  deplacements: {
    large: {
      papier: { l: 200, h: 146, texte: 13.5 },
      papiers: [
        [[706.2, 25.7], [905.7, 26.2], [905.6, 172], [706, 172.3]],
        [[920, 22], [1120.5, 21.9], [1121, 168.2], [920.3, 168.1]],
        [[1134.8, 26.5], [1333.8, 27.5], [1334.6, 173.6], [1135.1, 172.8]],
      ],
    },
    etroit: {
      papier: { l: 220, h: 158, texte: 15 },
      papiers: [
        [[620, 25.6], [840.2, 26.3], [840.1, 184], [619.9, 184.3]],
        [[853, 24], [1075.8, 23.9], [1076.6, 182.2], [853.5, 182.2]],
      ],
    },
  },
  // Une pancarte par VR à vendre
  vente: {
    large: {
      papier: { l: 185, h: 158, texte: 12.5 },
      papiers: [
        [[743.4, 23.6], [928.7, 24.2], [928.6, 182], [743.1, 182.3]],
        [[947, 21], [1133.5, 20.9], [1134, 179.2], [947.3, 179.2]],
        [[1151.8, 24.5], [1336.8, 25.5], [1337.6, 183.6], [1152.2, 182.9]],
      ],
    },
    etroit: {
      papier: { l: 204, h: 166, texte: 13.5 },
      papiers: [
        [[648.1, 23.6], [852.2, 24.3], [852.2, 190], [648, 190.3]],
        [[871, 22], [1077.8, 21.9], [1078.6, 188.2], [871.6, 188.2]],
      ],
    },
  },
  // Une feuille épinglée par avis pas lu : la punaise est en haut, au milieu
  notifications: {
    large: {
      papier: { l: 140, h: 169, texte: 11 },
      papiers: [
        [[763.3, 28.5], [901.7, 25.6], [905.3, 194.3], [766.7, 196.8]],
        [[918.8, 29.1], [1057.7, 31], [1055.6, 200.1], [916.3, 197.7]],
        [[1069.9, 26.6], [1209.4, 25.4], [1210.9, 194.6], [1071.5, 195.6]],
        [[1225.9, 27.7], [1365.8, 30.4], [1362.9, 199.9], [1222.8, 197]],
      ],
    },
    etroit: {
      papier: { l: 194, h: 186, texte: 13 },
      papiers: [
        [[642.9, 22.9], [836.3, 19.1], [840, 204.3], [646.3, 207.5]],
        [[884.1, 16.4], [1078.6, 19.4], [1076.2, 205.2], [881.1, 201.7]],
      ],
    },
  },
  bons: {
    large: {
      papier: { l: 103, h: 135, texte: 9.6 },
      papiers: [
        [[827.2, 52.6], [930.7, 51.9], [930.9, 187.2], [827.7, 187.9]],
        [[958.4, 52.1], [1061.8, 52.4], [1059.9, 187.6], [956.6, 187.1]],
        [[1090.1, 52.8], [1193.5, 51.8], [1192.3, 186.8], [1089.4, 187.8]],
        [[1221.5, 52.6], [1325, 52], [1322.7, 187.1], [1219.5, 187.5]],
      ],
    },
    etroit: {
      papier: { l: 132, h: 172, texte: 12.4 },
      papiers: [
        [[772.1, 61.6], [904, 60.7], [903.2, 232.9], [772, 233.8]],
        [[944.2, 61], [1076, 61.3], [1072.2, 233.3], [940.3, 232.7]],
      ],
    },
  },
  factures: {
    large: {
      papier: { l: 172, h: 204, texte: 10 },
      papiers: [
        [[590.1, 11.2], [755.1, 16.8], [749.6, 214.7], [576.8, 208.9]],
        [[754.8, 19.1], [920, 15.4], [936.2, 214], [763.3, 217.8]],
        [[931, 9.4], [1096.5, 12.5], [1111.2, 210.1], [937.7, 206.9]],
      ],
      ecran: { l: 60, h: 96, texte: 10, coins: [[1187.1, 34.1], [1247.3, 40.7], [1246.1, 136.5], [1184.6, 129.6]] },
    },
    etroit: {
      papier: { l: 172, h: 204, texte: 12.4 },
      papiers: [
        [[632.7, 11.4], [798.2, 16.6], [808.7, 214.5], [635.3, 209.2]],
        [[799.1, 17.4], [963.9, 13.3], [996, 211.6], [823.5, 215.9]],
      ],
      ecran: { l: 60, h: 96, texte: 10, coins: [[1010.5, 36.8], [1070.8, 41.5], [1075.6, 137.7], [1014, 132.8]] },
    },
  },
  soumissions: {
    large: {
      papier: { l: 174, h: 208, texte: 10 },
      papiers: [
        [[582.2, 39.9], [758.9, 44], [756.2, 251.8], [570.9, 247.2]],
        [[768, 18.7], [932.9, 13], [953, 210.6], [780.2, 217.2]],
        [[949.7, 11.2], [1115.2, 15.9], [1128, 214.4], [954.8, 209.1]],
      ],
      ecran: { l: 56, h: 110, texte: 10, coins: [[1175.3, 52.6], [1230.9, 49], [1252.6, 158.8], [1195.6, 162.5]] },
    },
    etroit: {
      papier: { l: 180, h: 208, texte: 12.4 },
      papiers: [
        [[632.4, 39.9], [809.4, 44], [822.7, 251.8], [637, 247.2]],
        [[820.6, 17.5], [985.2, 12.3], [1020.2, 209.8], [847.7, 215.9]],
      ],
      ecran: { l: 56, h: 110, texte: 10.6, coins: [[1008.3, 52.6], [1063.8, 49], [1088.2, 158.8], [1031.4, 162.5]] },
    },
  },
  inventaire: {
    large: {
      papier: { l: 144, h: 102, texte: 10 },
      papiers: [
        [[734, 62.8], [877.4, 62.4], [876.1, 163.1], [733.7, 163.7]],
        [[901.2, 76.4], [1045.2, 76.6], [1042.8, 177.3], [899.7, 176.9]],
        [[1069.7, 54.7], [1212.8, 54.5], [1209.2, 155.3], [1067.1, 155.7]],
      ],
    },
    etroit: {
      papier: { l: 172, h: 122, texte: 12 },
      papiers: [
        [[640, 58.8], [810.7, 58.4], [807.4, 178.7], [638.1, 179.4]],
        [[839.1, 44.5], [1012.2, 44.8], [1007.2, 165.6], [835.6, 165]],
      ],
    },
  },
  fournisseurs: {
    large: {
      papier: { l: 137, h: 125, texte: 9.6 },
      papiers: [
        [[673.5, 28.6], [810.6, 28.4], [810.6, 153.7], [673.5, 153.6]],
        [[865.6, 28.5], [1002.4, 28.5], [1002.4, 153.6], [865.6, 153.7]],
        [[1058.1, 28.4], [1194, 28.6], [1194, 153.6], [1058.1, 153.7]],
      ],
    },
    etroit: {
      papier: { l: 156, h: 142, texte: 11.2 },
      papiers: [
        [[640.2, 31.3], [796, 31.1], [796, 173.1], [640.2, 173]],
        [[835.8, 31.2], [990.3, 31.3], [990.3, 173], [835.8, 173]],
      ],
    },
  },
  clients: {
    large: {
      papier: { l: 155, h: 122, texte: 10 },
      papiers: [
        [[658.2, 50], [812.4, 48.1], [813.7, 170.2], [659.7, 171.9]],
        [[898.1, 52.3], [1053.1, 54], [1051.3, 176.4], [896.5, 174.5]],
        [[1136.8, 48.7], [1292.7, 47.6], [1292.7, 170.4], [1137.1, 171.2]],
      ],
    },
    etroit: {
      papier: { l: 160, h: 141, texte: 11.4 },
      papiers: [
        [[623.8, 41.9], [782.9, 40.3], [783.8, 180.8], [624.9, 182.2]],
        [[864.2, 43.1], [1024.1, 45.1], [1021.4, 186], [861.8, 183.8]],
      ],
    },
  },
  calendrier: {
    large: {
      papier: { l: 108, h: 156, texte: 9.6 },
      papiers: [
        [[825.2, 21.7], [932.2, 22.3], [931, 178], [824.1, 178.2]],
        [[957.1, 21.8], [1064.1, 22.2], [1063.6, 178.2], [956.5, 178.2]],
        [[1089.4, 21.6], [1197.4, 22.4], [1195.6, 178.4], [1087.7, 177.7]],
        [[1219, 22.4], [1330.6, 21.6], [1330.5, 178.1], [1219.2, 178]],
      ],
    },
    etroit: {
      papier: { l: 134, h: 172, texte: 11.4 },
      papiers: [
        [[773.6, 19.6], [904.6, 20.4], [903, 191.9], [772.1, 192.3]],
        [[945, 19.7], [1076.7, 20.3], [1076.2, 192.1], [944.5, 192.3]],
      ],
    },
  },
  employes: {
    large: {
      papier: { l: 104, h: 148, texte: 9.8 },
      papiers: [
        [[824.9, 49.9], [929.3, 49.8], [929.1, 198.2], [824.9, 198.3]],
        [[958.7, 50.4], [1063, 49.3], [1064.1, 197.7], [959.9, 198.8]],
        [[1094.7, 49.4], [1199.1, 50.4], [1196.9, 198.7], [1092.7, 197.8]],
        [[1227.7, 50.4], [1332.1, 49.3], [1332.7, 197.7], [1228.4, 198.8]],
      ],
    },
    etroit: {
      papier: { l: 132, h: 168, texte: 11.8 },
      papiers: [
        [[769.8, 37.9], [902.3, 37.7], [901.6, 206.2], [769.3, 206.3]],
        [[941.6, 38.6], [1074.1, 37.1], [1074.8, 205.5], [942.6, 207]],
      ],
    },
  },
  // Les cadrans, leurs moyeux et les voyants : pas de papier
  // Chaque cadran est centré sur son anneau chromé
  ensemble: {
    large: {
      papiers: [],
      revenus: rond(802, 120.2, 81.5), revenusCentre: rond(802, 120.2, 47), voyants: carre(890.1, 50.8, 1049, 186.1),
      banque: rond(1151.5, 120.2, 81.5), banqueCentre: rond(1151.5, 120.2, 47), benefice: rond(1321.8, 92, 45.5), beneficeCentre: rond(1321.8, 92, 26.5),
    },
    etroit: { papiers: [], revenus: rond(729.8, 121.5, 83.5), revenusCentre: rond(729.8, 121.5, 48.2), voyants: carre(832.7, 48.8, 1001.4, 188.1) },
  },
  // L'horloge à pointer (son cadran, la carte dans sa fente) et le râtelier :
  // une carte et une étiquette de nom par poche
  horodateur: {
    large: {
      papier: { l: 112, h: 160 },
      papiers: [
        [[848, 18.7], [960.3, 19], [958.8, 179], [847, 178.7]],
        [[980, 19.2], [1092.3, 18.5], [1091.7, 178.5], [979.8, 179.2]],
        [[1111.6, 19], [1223.8, 18.8], [1222, 178.7], [1110.2, 179]],
        [[1244.8, 19.6], [1357.1, 18.2], [1356.4, 178.1], [1244.6, 179.5]],
      ],
      noms: [carre(861, 191.3, 947.1, 208.8), carre(993.1, 191.3, 1079.1, 208.8), carre(1125.1, 191.3, 1211.1, 208.8), carre(1257.2, 191.3, 1343.2, 208.8)],
      cadran: carre(666.9, 13, 787, 133.1), carte: [[678.3, 132.4], [776.7, 133.7], [775.6, 195.6], [677.5, 194.2]],
    },
    etroit: {
      papier: { l: 120, h: 160 },
      papiers: [
        [[832.7, 18.7], [953, 19], [950.4, 179], [830.6, 178.7]],
        [[966.6, 19.3], [1086.9, 18.5], [1085.2, 178.5], [965.4, 179.2]],
      ],
      noms: [carre(849.1, 191.3, 935.1, 208.8), carre(983.2, 191.3, 1069.2, 208.8)],
      cadran: carre(659.6, 13, 779.6, 133.1), carte: [[671.7, 132.4], [770.1, 133.7], [768.3, 195.6], [670.2, 194.2]],
    },
  },
  // Les feuilles de l'équipe sur le sous-main d'un bureau
  // (app/gerant/feuilles-temps/BandeauFeuilles.js)
  feuilles: {
    large: {
      papier: { l: 122, h: 167 },
      papiers: [
        [[658.1, 26.3], [777.2, 28.7], [776.3, 194], [652.7, 191.6]],
        [[782.6, 26.4], [901.6, 24.7], [912.6, 190], [789, 191.8]],
        [[913.1, 27.8], [1032.3, 29.1], [1043.3, 194.3], [919.4, 193]],
        [[1037.8, 27.8], [1156.6, 25.2], [1179.2, 190.1], [1055.8, 192.9]],
      ],
    },
    etroit: {
      papier: { l: 122, h: 167 },
      papiers: [
        [[679.2, 26.3], [798.5, 28.7], [809.2, 194], [685.3, 191.6]],
        [[805.7, 26.4], [924.5, 24.7], [947.1, 190], [823.8, 191.8]],
      ],
    },
  },
  payer: {
    large: {
      papier: { l: 188, h: 77, texte: 10 },
      papiers: [
        [[569.3, 21.9], [754.2, 26.5], [752.9, 102.1], [564.9, 97.3]],
        [[765.3, 22.2], [949.9, 17], [956.9, 92.3], [769.2, 97.7]],
        [[580.3, 119.4], [769.4, 115.1], [772.9, 193.9], [580.5, 198.3]],
        [[788, 115.3], [977.6, 121.9], [979.2, 201], [786.4, 194.1]],
      ],
      calendrier: { l: 92, h: 94, texte: 10, coins: [[1033.8, 50.6], [1125.8, 56.4], [1127.6, 150.8], [1033.7, 144.8]] },
      lcd: { l: 64, h: 19, texte: 10, coins: [[1181.7, 62.9], [1246, 56.7], [1250.5, 75.6], [1186, 81.8]] },
    },
    etroit: {
      papier: { l: 230, h: 94, texte: 12.6 },
      papiers: [
        [[631.8, 11.5], [857.3, 16.4], [864, 108.6], [633.9, 103.5]],
        [[644.9, 116.8], [874.9, 112], [887.1, 208.3], [652.2, 213.2]],
      ],
      calendrier: { l: 126, h: 129, texte: 13.6, coins: [[927.2, 34.6], [1052.6, 42.5], [1061, 171.4], [932, 163.2]] },
    },
  },
  // Les chemises des clients (Abonnements)
  dossiers: {
    large: {
      papier: { l: 178, h: 159, texte: 12 },
      papiers: [
        [[587.5, 37], [761.7, 41.4], [759.3, 200.9], [578.9, 196.2]],
        [[776.8, 42.9], [951, 39.3], [964.3, 198.8], [783.9, 202.6]],
        [[971.4, 36.8], [1145.9, 39.5], [1159, 199], [978.3, 196.1]],
      ],
    },
    etroit: {
      papier: { l: 202, h: 165, texte: 13.4 },
      papiers: [
        [[534.6, 33.1], [732, 37.7], [739.1, 203], [534.3, 198]],
        [[749.4, 35.5], [946.1, 31.5], [970, 196.3], [766, 200.6]],
      ],
    },
  },
  // L'entente à signer, et ses feuilles
  ententes: {
    large: {
      papier: { l: 174, h: 208, texte: 10 },
      papiers: [
        [[582.2, 39.9], [758.9, 44], [756.2, 251.8], [570.9, 247.2]],
        [[768, 18.7], [932.9, 13], [953, 210.6], [780.2, 217.2]],
        [[949.7, 11.2], [1115.2, 15.9], [1128, 214.4], [954.8, 209.1]],
      ],
    },
    etroit: {
      papier: { l: 180, h: 208, texte: 12.4 },
      papiers: [
        [[632.4, 39.9], [809.4, 44], [822.7, 251.8], [637, 247.2]],
        [[820.6, 17.5], [985.2, 12.3], [1020.2, 209.8], [847.7, 215.9]],
      ],
    },
  },
  // Les tablettes du parc des installations
  parc: {
    large: {
      papier: { l: 170, h: 132, texte: 11.4 },
      papiers: [
        [[587.7, 39.4], [753.1, 43.8], [750.6, 175.6], [580.4, 171]],
        [[778, 46.2], [943.3, 42.8], [954.1, 174.6], [783.9, 178.2]],
        [[974.5, 39.3], [1140.1, 41.9], [1150.8, 173.7], [980.3, 170.9]],
      ],
    },
    etroit: {
      papier: { l: 193, h: 143, texte: 12.8 },
      papiers: [
        [[540.1, 34.7], [727.2, 39.4], [732.9, 182.7], [539.8, 177.7]],
        [[755.7, 38.1], [942.1, 34], [962.9, 177], [770.6, 181.4]],
      ],
    },
  },
  // Trois pages côte à côte : les lettres et leurs enveloppes (Documents), les
  // rapports du comptable à côté du grand livre (Comptabilité, Paie), les
  // relevés à côté des pièces de monnaie (banque, ventes)
  lettres: {
    large: {
      papier: { l: 172, h: 204, texte: 10 },
      papiers: [
        [[590.1, 11.2], [755.1, 16.8], [749.6, 214.5], [576.8, 208.4]],
        [[754.8, 19.1], [920.1, 15.4], [936.5, 213.1], [763.4, 217.1]],
        [[931, 9.4], [1096.5, 12.5], [1110.8, 210.8], [937.6, 207.2]],
      ],
    },
    etroit: {
      papier: { l: 172, h: 204, texte: 12.4 },
      papiers: [
        [[632.7, 11.4], [798.2, 16.6], [808.8, 214.2], [635.5, 208.7]],
        [[799.1, 17.4], [963.9, 13.3], [996.6, 210.7], [823.9, 215.3]],
      ],
    },
  },
  // Le tableau de commande : un écran par réglage
  reglages: {
    large: {
      papier: { l: 162, h: 127, texte: 11 },
      papiers: [
        [[619.2, 47.3], [780, 47.4], [779.8, 174], [619.4, 173.6]],
        [[818.3, 47.4], [979.9, 47.5], [979.3, 174.4], [818, 174]],
        [[1018.3, 47.5], [1180.8, 47.6], [1179.8, 174.9], [1017.7, 174.5]],
      ],
    },
    etroit: {
      papier: { l: 183, h: 137, texte: 12.4 },
      papiers: [
        [[602.8, 42.4], [785, 42.5], [784.2, 179.6], [602.4, 179.2]],
        [[823.6, 42.5], [1006.8, 42.6], [1005.6, 180.2], [822.7, 179.7]],
      ],
    },
  },
  // Le coffre de la paie, une enveloppe par personne
  paie: {
    large: {
      papier: { l: 117, h: 152 },
      papiers: [
        [[687.7, 58], [804.2, 59.7], [802.6, 211.3], [685.5, 209.7]], [[808.5, 59.4], [925, 58.3], [927.7, 209.9], [810.6, 211.1]],
        [[935.3, 58.5], [1051.9, 59.1], [1052.8, 210.8], [935.7, 210.2]], [[1060.9, 58.1], [1177.5, 59.6], [1177.9, 211.3], [1060.8, 209.8]],
      ],
    },
    etroit: {
      papier: { l: 117, h: 152 },
      papiers: [[[675.6, 58], [792.1, 59.7], [791.8, 211.3], [674.7, 209.7]], [[796.4, 59.4], [913, 58.3], [916.9, 209.9], [799.8, 211.1]]],
    },
  },
  // Le présentoir des six derniers mois : un carton chacun, et la place de ses
  // deux piles de pièces, posées dessus par l'appli (compta-pieces-or et
  // -argent.webp : vingt cases de 92 × 150, de une à vingt pièces). Une seule
  // image, décalée quand le bandeau est étroit
  compta: {
    large: {
      uneImage: true, // les cartons sont toujours là, remplis ou non
      papier: { l: 80, h: 31 },
      papiers: [
        [[660.7, 181.3], [741.3, 181.3], [741.2, 212.4], [660.8, 212.4]], [[756.8, 181.3], [837.5, 181.3], [837.2, 212.4], [756.7, 212.4]], [[853, 181.3], [933.6, 181.3], [933.1, 212.4], [852.7, 212.4]],
        [[949.1, 181.3], [1029.7, 181.3], [1029.1, 212.4], [948.6, 212.4]], [[1045.2, 181.3], [1125.9, 181.3], [1125.1, 212.4], [1044.6, 212.4]], [[1141.4, 181.3], [1222, 181.3], [1221, 212.4], [1140.5, 212.4]],
      ],
      mois: { x: 653, l: 96 }, pile: { l: 92, h: 150, haut: 26, x: { revenus: -3, depenses: 39 }, cases: 20 },
    },
  },
  // Productivité : un coffret de feutre, une plaque de laiton par employé ; les
  // chronomètres y sont pendus par l'appli (productivite-chrono.webp, 156 × 171,
  // le milieu du cadran à 70 × 97). Une seule image, décalée quand le bandeau
  // est étroit
  productivite: {
    large: {
      uneImage: true, // les plaques sont toujours là, remplies ou non
      papier: { l: 109, h: 27 },
      papiers: [592.4, 726.4, 860.5, 994.5, 1128.6].map((x) => carre(x + 1, 11.5, x + 110, 38.5)),
      chrono: { l: 156, h: 171, x: 70, y: 97, rayon: 52, milieux: [[647.8, 139.1], [782.5, 139.1], [917.1, 139.1], [1051.8, 139.1], [1186.5, 139.1]] },
    },
  },
};

// Mêmes pages, autres objets à côté ; et le panneau des Clients, avec des clés
// d'atelier au lieu des trousseaux (Barème de l'atelier)
DECORS.rapports = DECORS.lettres;
DECORS.releves = DECORS.lettres;
DECORS.bareme = DECORS.clients;

// Une image par nombre de papiers visibles : jamais de papier blanc en trop.
// vr : la déclinaison VR a ses images des Bons (les mêmes planchettes devant un
// motorisé au lieu d'une auto), de l'Inventaire (des pièces de VR sur les
// mêmes tablettes), des Fournisseurs (du propane au lieu des pneus, à côté
// des camions), des Clients (des clés de VR au tableau), du Calendrier (un
// motorisé stationné derrière les panneaux), de la Vue d'ensemble (le tableau
// de bord d'un motorisé, au bord d'un lac), de l'Horodateur (un motorisé
// derrière la porte), des Feuilles de temps (un motorisé miniature sur le
// bureau), de la Paie (la photo d'un motorisé à côté du coffre), de la
// Comptabilité (le motorisé miniature au lieu des bougies d'allumage) et de la
// Productivité (deux motorisés miniatures au lieu des clés) ; les autres images
// ne montrent ni véhicule, ni pièce, ni clé
const AVEC_VR = ["bons", "inventaire", "fournisseurs", "clients", "calendrier", "ensemble", "horodateur", "feuilles", "paie", "compta", "productivite", "pneus"];
// Fournisseurs sans Inventaire (immobilier, ferme…) : les mêmes camions, avec
// seulement des boîtes à côté. L'image étroite, elle, ne montre que des boîtes.
DECORS["fournisseurs-boites"] = DECORS.fournisseurs;
// Comptabilité sans Inventaire : le même présentoir, sans rien à côté
DECORS["compta-livres"] = DECORS.compta;
export function imageDecor(decor, variante, n, vr = false) {
  const seulesBoites = variante === "etroit" && DECORS[decor] === DECORS.fournisseurs;
  const nom = seulesBoites ? "fournisseurs" : `${decor}${vr && AVEC_VR.includes(decor) ? "-vr" : ""}`;
  return `/bandeaux/${nom}-${variante}-${n}.webp`;
}

const n6 = (v) => Math.round(v * 1e6) / 1e6; // même style au serveur et au navigateur

// matrix3d CSS qui couche un rectangle l × h (origine en haut à gauche) sur
// quatre coins : la perspective du papier photographié
export function matriceVers(coins, l, h) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = coins;
  const [dx1, dy1, dx2, dy2] = [x1 - x2, y1 - y2, x3 - x2, y3 - y2];
  const [sx, sy] = [x0 - x1 + x2 - x3, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const k = (dx1 * sy - sx * dy1) / det;
  const m = [
    (x1 - x0 + g * x1) / l, (y1 - y0 + g * y1) / l, 0, g / l,
    (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h,
    0, 0, 1, 0,
    x0, y0, 0, 1,
  ];
  return `matrix3d(${m.map(n6).join(", ")})`;
}

// Style de ce qui est posé sur quatre coins de l'image, à sa grandeur
export function surImage(coins) {
  const l = Math.round(coins[1][0] - coins[0][0]), h = Math.round(coins[2][1] - coins[1][1]);
  return { width: l, height: h, transform: matriceVers(coins, l, h) };
}
