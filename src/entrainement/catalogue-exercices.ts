import type { Exercice } from './exercices'

/**
 * Bibliothèque d'exercices. L'historique des charges retient un exercice par
 * son identifiant : on ne change jamais celui d'un exercice publié.
 *
 * Au sein d'un mouvement, l'ordre est celui de préférence : la Rotation prend
 * les premiers exercices faisables dans le Lieu d'entraînement. Un nouvel
 * exercice s'ajoute donc à la fin de son mouvement, sauf pour changer
 * volontairement les programmes en cours.
 */
const CATALOGUE = {
  // Squat
  'squat-barre': {
    nom: 'Squat à la barre',
    mouvement: 'squat',
    materiel: ['barre'],
    consignes: [
      'Barre posée sur les trapèzes, pieds à largeur d’épaules, pointes légèrement ouvertes.',
      'Descendez dos droit, les genoux dans l’axe des pieds, jusqu’à avoir les cuisses au moins parallèles au sol.',
      'Remontez en poussant dans tout le pied, sans décoller les talons.',
      'Réglez les barres de sécurité du rack juste sous votre position basse.',
    ],
  },
  'presse-a-cuisses': {
    nom: 'Presse à cuisses',
    mouvement: 'squat',
    materiel: ['machine'],
    consignes: [
      'Dos et bassin plaqués au dossier, pieds à largeur d’épaules au milieu du plateau.',
      'Descendez tant que le bas du dos reste collé au dossier.',
      'Poussez dans tout le pied, sans verrouiller les genoux en haut.',
    ],
  },
  'goblet-squat': {
    nom: 'Goblet squat',
    mouvement: 'squat',
    materiel: ['halteres'],
    consignes: [
      'Tenez un haltère à la verticale contre la poitrine, coudes vers le bas.',
      'Descendez entre vos jambes, buste droit et talons au sol.',
      'Remontez en gardant l’haltère collé à vous.',
    ],
  },
  'squat-halteres': {
    nom: 'Squat avec haltères',
    mouvement: 'squat',
    materiel: ['halteres'],
    consignes: [
      'Un haltère dans chaque main, bras le long du corps.',
      'Descendez dos droit, les genoux dans l’axe des pieds, jusqu’à avoir les cuisses parallèles au sol.',
      'Remontez sans tirer sur les bras, talons au sol.',
    ],
  },
  'squat-sac-a-dos': {
    nom: 'Squat avec sac à dos',
    mouvement: 'squat',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté serré contre la poitrine, pieds à largeur d’épaules.',
      'Descendez en 3 secondes, buste droit et talons au sol.',
      'Remontez sans verrouiller brusquement les genoux.',
    ],
  },
  'squat-une-jambe-chaise': {
    nom: 'Squat sur une jambe vers une chaise',
    mouvement: 'squat',
    materiel: ['chaise'],
    parCote: true,
    consignes: [
      'Debout dos à la chaise calée contre un mur, un pied décollé devant vous.',
      'Descendez lentement jusqu’à effleurer l’assise, sans vous y laisser tomber.',
      'Remontez sur la même jambe, le genou dans l’axe du pied ; tenez un appui si besoin.',
    ],
  },
  'squat-lent': {
    nom: 'Squat lent sans charge',
    mouvement: 'squat',
    materiel: [],
    consignes: [
      'Pieds à largeur d’épaules, bras tendus devant vous pour l’équilibre.',
      'Descendez en 5 secondes, puis tenez 2 secondes en bas.',
      'Remontez sans tendre complètement les jambes, pour garder la tension.',
    ],
  },

  // Charnière de hanche
  'souleve-de-terre-roumain-barre': {
    nom: 'Soulevé de terre roumain à la barre',
    mouvement: 'charniere',
    materiel: ['barre'],
    consignes: [
      'Debout, barre contre les cuisses, genoux à peine fléchis.',
      'Reculez les fesses, dos plat, en faisant glisser la barre le long des jambes.',
      'Arrêtez-vous quand l’arrière des cuisses est bien étiré, puis ramenez les hanches vers l’avant.',
    ],
  },
  'hip-thrust-barre': {
    nom: 'Hip thrust à la barre',
    mouvement: 'charniere',
    materiel: ['barre', 'banc'],
    consignes: [
      'Haut du dos sur le banc, barre sur le pli des hanches avec une protection.',
      'Poussez dans les talons jusqu’à aligner épaules, hanches et genoux.',
      'Serrez les fessiers une seconde en haut, menton rentré, sans cambrer.',
    ],
  },
  'souleve-de-terre-roumain-halteres': {
    nom: 'Soulevé de terre roumain avec haltères',
    mouvement: 'charniere',
    materiel: ['halteres'],
    consignes: [
      'Debout, haltères devant les cuisses, genoux à peine fléchis.',
      'Reculez les fesses, dos plat, haltères près des jambes.',
      'Remontez en ramenant les hanches vers l’avant quand l’arrière des cuisses est bien étiré.',
    ],
  },
  'hip-thrust-haltere': {
    nom: 'Hip thrust avec haltère',
    mouvement: 'charniere',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Haut du dos sur le banc, haltère maintenu sur le pli des hanches.',
      'Poussez dans les talons jusqu’à aligner épaules, hanches et genoux.',
      'Serrez les fessiers une seconde en haut, sans cambrer.',
    ],
  },
  'tirage-entre-jambes-poulie': {
    nom: 'Tirage entre les jambes à la poulie',
    mouvement: 'charniere',
    materiel: ['poulie'],
    consignes: [
      'Dos à la poulie basse, corde tenue entre les jambes, un pas en avant.',
      'Reculez les fesses, dos plat, en laissant la corde passer entre les jambes.',
      'Redressez-vous en serrant les fessiers, bras relâchés.',
    ],
  },
  'souleve-de-terre-une-jambe-sac': {
    nom: 'Soulevé de terre sur une jambe avec sac à dos',
    mouvement: 'charniere',
    materiel: ['sac-a-dos'],
    parCote: true,
    consignes: [
      'Sac tenu à deux mains, en appui sur une jambe légèrement fléchie.',
      'Penchez-vous dos plat pendant que l’autre jambe part vers l’arrière, hanches face au sol.',
      'Remontez en serrant le fessier ; touchez un mur si l’équilibre manque.',
    ],
  },
  'pont-fessier-une-jambe': {
    nom: 'Pont fessier sur une jambe',
    mouvement: 'charniere',
    materiel: [],
    parCote: true,
    consignes: [
      'Allongé sur le dos, un pied au sol près des fesses, l’autre jambe tendue.',
      'Poussez dans le talon jusqu’à aligner épaule, hanche et genou.',
      'Tenez 2 secondes en haut, puis redescendez lentement.',
    ],
  },
  'souleve-de-terre-roumain-sac': {
    nom: 'Soulevé de terre roumain avec sac à dos',
    mouvement: 'charniere',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté tenu à deux mains devant les cuisses, genoux à peine fléchis.',
      'Reculez les fesses, dos plat, en 3 secondes.',
      'Ramenez les hanches vers l’avant quand l’arrière des cuisses est bien étiré.',
    ],
  },

  // Fente
  'squat-bulgare-halteres': {
    nom: 'Squat bulgare avec haltères',
    mouvement: 'fente',
    materiel: ['halteres', 'banc'],
    parCote: true,
    consignes: [
      'Dessus du pied arrière posé sur le banc, haltères le long du corps.',
      'Descendez à la verticale jusqu’à ce que le genou arrière frôle le sol.',
      'Poussez dans tout le pied avant, le genou dans l’axe du pied.',
    ],
  },
  'fentes-arriere-halteres': {
    nom: 'Fentes arrière avec haltères',
    mouvement: 'fente',
    materiel: ['halteres'],
    parCote: true,
    consignes: [
      'Debout, haltères le long du corps, faites un grand pas en arrière.',
      'Descendez jusqu’à ce que le genou arrière frôle le sol, buste droit.',
      'Revenez en poussant dans le pied avant.',
    ],
  },
  'fentes-smith': {
    nom: 'Fentes à la machine Smith',
    mouvement: 'fente',
    materiel: ['machine'],
    parCote: true,
    consignes: [
      'Barre guidée sur les trapèzes, un pied loin devant l’autre.',
      'Descendez à la verticale jusqu’à ce que le genou arrière frôle le sol.',
      'Poussez dans le pied avant, sans changer d’appuis entre les répétitions.',
    ],
  },
  'fentes-arriere-sac': {
    nom: 'Fentes arrière avec sac à dos',
    mouvement: 'fente',
    materiel: ['sac-a-dos'],
    parCote: true,
    consignes: [
      'Sac lesté bien serré sur le dos, faites un grand pas en arrière.',
      'Descendez jusqu’à ce que le genou arrière frôle le sol, buste droit.',
      'Revenez en poussant dans le pied avant.',
    ],
  },
  'squat-bulgare-chaise': {
    nom: 'Squat bulgare sur chaise',
    mouvement: 'fente',
    materiel: ['chaise'],
    parCote: true,
    consignes: [
      'Dessus du pied arrière posé sur la chaise calée contre un mur.',
      'Descendez en 3 secondes, à la verticale, jusqu’à ce que le genou arrière frôle le sol.',
      'Poussez dans tout le pied avant, le genou dans l’axe du pied.',
    ],
  },
  'fentes-arriere': {
    nom: 'Fentes arrière sans charge',
    mouvement: 'fente',
    materiel: [],
    parCote: true,
    consignes: [
      'Mains sur les hanches, faites un grand pas en arrière.',
      'Descendez en 3 secondes, puis tenez 2 secondes, genou arrière juste au-dessus du sol.',
      'Revenez en poussant dans le pied avant.',
    ],
  },

  // Poussée horizontale
  'developpe-couche-barre': {
    nom: 'Développé couché à la barre',
    mouvement: 'poussee-horizontale',
    materiel: ['barre', 'banc'],
    consignes: [
      'Omoplates serrées sur le banc, pieds à plat au sol, mains un peu plus larges que les épaules.',
      'Descendez la barre jusqu’au bas des pectoraux, coudes à environ 45° du buste.',
      'Poussez sans décoller les fesses ni les omoplates.',
      'Réglez les sécurités, ou faites-vous assurer.',
    ],
  },
  'developpe-incline-halteres': {
    nom: 'Développé incliné avec haltères',
    mouvement: 'poussee-horizontale',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Banc incliné à 30° environ, omoplates serrées.',
      'Descendez les haltères de chaque côté de la poitrine, avant-bras verticaux.',
      'Poussez vers le haut en les rapprochant, sans les cogner.',
    ],
  },
  'developpe-machine': {
    nom: 'Développé assis à la machine',
    mouvement: 'poussee-horizontale',
    materiel: ['machine'],
    consignes: [
      'Réglez le siège pour avoir les poignées à hauteur du milieu de la poitrine.',
      'Poussez sans décoller le dos du dossier.',
      'Revenez lentement jusqu’à sentir les pectoraux s’étirer.',
    ],
  },
  'developpe-couche-halteres': {
    nom: 'Développé couché avec haltères',
    mouvement: 'poussee-horizontale',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Allongé sur le banc à plat, omoplates serrées, pieds au sol.',
      'Descendez les haltères de chaque côté de la poitrine, coudes à environ 45° du buste.',
      'Poussez vers le haut en les rapprochant.',
    ],
  },
  dips: {
    nom: 'Dips aux barres parallèles',
    mouvement: 'poussee-horizontale',
    materiel: ['barres-paralleles'],
    consignes: [
      'Bras tendus sur les barres, buste légèrement penché en avant.',
      'Descendez jusqu’à avoir les bras parallèles au sol, sans aller plus bas.',
      'Poussez en gardant les épaules basses.',
    ],
  },
  'pompes-elastique': {
    nom: 'Pompes avec élastique',
    mouvement: 'poussee-horizontale',
    materiel: ['elastique'],
    consignes: [
      'Élastique passé dans le dos, sous les aisselles, une extrémité sous chaque main.',
      'Descendez le corps gainé, coudes à environ 45° du buste, poitrine près du sol.',
      'Poussez jusqu’à tendre les bras contre l’élastique.',
    ],
  },
  'pompes-sac-a-dos': {
    nom: 'Pompes avec sac à dos',
    mouvement: 'poussee-horizontale',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté serré haut sur le dos, mains un peu plus larges que les épaules.',
      'Descendez le corps gainé, coudes à environ 45° du buste, poitrine près du sol.',
      'Poussez sans creuser le bas du dos.',
    ],
  },
  'pompes-pieds-sureleves': {
    nom: 'Pompes pieds surélevés',
    mouvement: 'poussee-horizontale',
    materiel: ['chaise'],
    consignes: [
      'Pieds sur la chaise calée contre un mur, mains un peu plus larges que les épaules.',
      'Descendez en 3 secondes, corps aligné de la tête aux talons.',
      'Poussez sans creuser le bas du dos.',
    ],
  },
  pompes: {
    nom: 'Pompes',
    mouvement: 'poussee-horizontale',
    materiel: [],
    consignes: [
      'Mains un peu plus larges que les épaules, corps gainé de la tête aux talons.',
      'Descendez en 3 secondes, poitrine près du sol, coudes à environ 45° du buste.',
      'Si vous n’atteignez pas 6 répétitions, posez les genoux au sol.',
    ],
  },

  // Poussée verticale
  'developpe-epaules-halteres': {
    nom: 'Développé épaules assis avec haltères',
    mouvement: 'poussee-verticale',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Dossier presque vertical, haltères à hauteur des oreilles, avant-bras verticaux.',
      'Poussez au-dessus de la tête sans cambrer.',
      'Redescendez lentement jusqu’à la hauteur de départ.',
    ],
  },
  'developpe-militaire-barre': {
    nom: 'Développé militaire à la barre',
    mouvement: 'poussee-verticale',
    materiel: ['barre'],
    consignes: [
      'Debout, barre sur le haut de la poitrine, mains juste plus larges que les épaules.',
      'Serrez abdos et fessiers, puis poussez la barre à la verticale en reculant un peu la tête.',
      'Finissez bras tendus au-dessus de la tête, sans cambrer.',
    ],
  },
  'developpe-epaules-machine': {
    nom: 'Développé épaules à la machine',
    mouvement: 'poussee-verticale',
    materiel: ['machine'],
    consignes: [
      'Réglez le siège pour avoir les poignées à hauteur des épaules.',
      'Poussez vers le haut, dos collé au dossier.',
      'Redescendez lentement sans laisser reposer la charge.',
    ],
  },
  'developpe-epaules-debout-halteres': {
    nom: 'Développé épaules debout avec haltères',
    mouvement: 'poussee-verticale',
    materiel: ['halteres'],
    consignes: [
      'Debout, haltères à hauteur des épaules, abdos et fessiers serrés.',
      'Poussez au-dessus de la tête sans cambrer ni plier les genoux.',
      'Redescendez lentement jusqu’aux épaules.',
    ],
  },
  'developpe-epaules-elastique': {
    nom: 'Développé épaules avec élastique',
    mouvement: 'poussee-verticale',
    materiel: ['elastique'],
    consignes: [
      'Debout sur l’élastique, une extrémité dans chaque main à hauteur des épaules.',
      'Poussez au-dessus de la tête sans cambrer.',
      'Redescendez en freinant l’élastique.',
    ],
  },
  'pompes-piquees': {
    nom: 'Pompes piquées',
    mouvement: 'poussee-verticale',
    materiel: [],
    consignes: [
      'Mains et pieds au sol, fesses hautes, corps en V renversé.',
      'Descendez le sommet du crâne vers le sol, un peu en avant des mains.',
      'Poussez pour revenir en V, sans retomber en position de pompe.',
    ],
  },
  'developpe-epaules-sac': {
    nom: 'Développé épaules avec sac à dos',
    mouvement: 'poussee-verticale',
    materiel: ['sac-a-dos'],
    consignes: [
      'Debout, sac lesté et bien fermé tenu par les côtés, à hauteur de poitrine.',
      'Poussez-le au-dessus de la tête, abdos et fessiers serrés.',
      'Redescendez en 3 secondes.',
    ],
  },
  'pompes-piquees-surelevees': {
    nom: 'Pompes piquées pieds surélevés',
    mouvement: 'poussee-verticale',
    materiel: ['chaise'],
    consignes: [
      'Pieds sur la chaise calée contre un mur, mains au sol, buste proche de la verticale.',
      'Descendez lentement le sommet du crâne vers le sol, un peu en avant des mains.',
      'Poussez en gardant les fesses hautes.',
    ],
  },

  // Tirage horizontal
  'rowing-barre': {
    nom: 'Rowing buste penché à la barre',
    mouvement: 'tirage-horizontal',
    materiel: ['barre'],
    consignes: [
      'Buste penché à 45° environ, dos plat, genoux légèrement fléchis.',
      'Tirez la barre vers le nombril en serrant les omoplates.',
      'Redescendez lentement, sans donner d’élan avec le buste.',
    ],
  },
  'rowing-poulie': {
    nom: 'Tirage horizontal à la poulie',
    mouvement: 'tirage-horizontal',
    materiel: ['poulie'],
    consignes: [
      'Assis, dos droit, genoux légèrement fléchis.',
      'Tirez la poignée vers le nombril, coudes près du corps.',
      'Serrez les omoplates une seconde, puis revenez sans arrondir le dos.',
    ],
  },
  'rowing-haltere-un-bras': {
    nom: 'Rowing à un bras avec haltère',
    mouvement: 'tirage-horizontal',
    materiel: ['halteres', 'banc'],
    parCote: true,
    consignes: [
      'Un genou et une main sur le banc, dos plat.',
      'Tirez l’haltère vers la hanche, le coude près du corps.',
      'Redescendez jusqu’à étirer le dos, sans tourner le buste.',
    ],
  },
  'rowing-buste-appuye-halteres': {
    nom: 'Rowing buste appuyé avec haltères',
    mouvement: 'tirage-horizontal',
    materiel: ['halteres', 'banc'],
    consignes: [
      'À plat ventre sur le banc incliné à 30° environ, un haltère dans chaque main.',
      'Tirez les coudes vers l’arrière en serrant les omoplates.',
      'Redescendez lentement, la poitrine toujours en appui.',
    ],
  },
  'rowing-machine': {
    nom: 'Rowing assis à la machine',
    mouvement: 'tirage-horizontal',
    materiel: ['machine'],
    consignes: [
      'Poitrine contre l’appui, siège réglé pour avoir les poignées à hauteur du bas des côtes.',
      'Tirez les coudes vers l’arrière en serrant les omoplates.',
      'Revenez lentement, bras presque tendus.',
    ],
  },
  'rowing-elastique': {
    nom: 'Rowing assis avec élastique',
    mouvement: 'tirage-horizontal',
    materiel: ['elastique'],
    consignes: [
      'Assis au sol, jambes presque tendues, élastique passé autour des pieds.',
      'Tirez vers le nombril, dos droit, en serrant les omoplates.',
      'Revenez en freinant l’élastique.',
    ],
  },
  'rowing-sac': {
    nom: 'Rowing buste penché avec sac à dos',
    mouvement: 'tirage-horizontal',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté tenu à deux mains, buste penché à 45° environ, dos plat.',
      'Tirez le sac vers le nombril en serrant les omoplates.',
      'Redescendez en 3 secondes, sans arrondir le dos.',
    ],
  },
  'rowing-inverse-table': {
    nom: 'Rowing inversé sous une table',
    mouvement: 'tirage-horizontal',
    materiel: ['table'],
    consignes: [
      'Vérifiez d’abord que la table est lourde et ne bascule pas.',
      'Allongé dessous, mains au bord du plateau, corps gainé et talons au sol.',
      'Tirez la poitrine vers la table, puis redescendez lentement ; pliez les genoux pour faciliter.',
    ],
  },
  'rowing-sac-un-bras': {
    nom: 'Rowing à un bras avec sac à dos',
    mouvement: 'tirage-horizontal',
    materiel: ['sac-a-dos', 'chaise'],
    parCote: true,
    consignes: [
      'Une main en appui sur la chaise, dos plat, le sac tenu par sa poignée.',
      'Tirez le sac vers la hanche, le coude près du corps.',
      'Redescendez jusqu’à étirer le dos, sans tourner le buste.',
    ],
  },

  // Tirage vertical
  'tirage-poitrine-poulie': {
    nom: 'Tirage poitrine à la poulie haute',
    mouvement: 'tirage-vertical',
    materiel: ['poulie'],
    consignes: [
      'Cuisses calées, mains un peu plus larges que les épaules.',
      'Tirez la barre vers le haut de la poitrine, coudes vers le bas.',
      'Remontez lentement jusqu’à étirer le dos, sans vous balancer.',
    ],
  },
  'tractions-elastique': {
    nom: 'Tractions assistées par élastique',
    mouvement: 'tirage-vertical',
    materiel: ['barre-traction', 'elastique'],
    consignes: [
      'Élastique accroché à la barre, un pied ou un genou dedans.',
      'Tirez les coudes vers les côtes jusqu’à passer le menton au-dessus de la barre.',
      'Redescendez lentement, bras presque tendus ; prenez un élastique plus fin pour progresser.',
    ],
  },
  tractions: {
    nom: 'Tractions',
    mouvement: 'tirage-vertical',
    materiel: ['barre-traction'],
    consignes: [
      'Suspendu, mains un peu plus larges que les épaules, abdos serrés.',
      'Tirez les coudes vers les côtes jusqu’à passer le menton au-dessus de la barre.',
      'Redescendez lentement jusqu’à avoir les bras tendus, sans élan.',
    ],
  },
  'tirage-elastique': {
    nom: 'Tirage vertical avec élastique',
    mouvement: 'tirage-vertical',
    materiel: ['elastique'],
    consignes: [
      'À genoux, élastique fixé en hauteur à un point solide, bras tendus vers le haut.',
      'Tirez les coudes vers les côtes, buste droit.',
      'Remontez en freinant l’élastique.',
    ],
  },
  'tirage-au-sol-serviette': {
    nom: 'Tirage au sol avec serviette',
    mouvement: 'tirage-vertical',
    materiel: ['serviette'],
    consignes: [
      'À plat ventre sur une serviette, sur un sol glissant, bras tendus devant vous, mains à plat.',
      'Tirez votre corps vers l’avant jusqu’à avoir les mains à hauteur de poitrine.',
      'Repoussez-vous lentement jusqu’au départ ; gardez les jambes relâchées.',
    ],
  },
  'tirage-a-plat-ventre': {
    nom: 'Tirage à plat ventre',
    mouvement: 'tirage-vertical',
    materiel: [],
    consignes: [
      'À plat ventre, poitrine légèrement décollée, bras tendus devant vous.',
      'Ramenez les coudes vers les côtes en serrant fort le dos pendant 3 secondes.',
      'Tendez de nouveau les bras sans reposer la poitrine.',
    ],
  },

  // Flexion du genou
  'leg-curl-allonge': {
    nom: 'Leg curl allongé',
    mouvement: 'flexion-genou',
    materiel: ['machine'],
    consignes: [
      'Genoux alignés avec l’axe de la machine, boudin juste au-dessus des talons.',
      'Fléchissez les genoux sans décoller le bassin.',
      'Redescendez en 3 secondes.',
    ],
  },
  'leg-curl-assis': {
    nom: 'Leg curl assis',
    mouvement: 'flexion-genou',
    materiel: ['machine'],
    consignes: [
      'Genoux alignés avec l’axe de la machine, cuisses bien calées.',
      'Ramenez les talons sous le siège.',
      'Revenez en 3 secondes, jambes presque tendues.',
    ],
  },
  'leg-curl-haltere': {
    nom: 'Leg curl allongé avec haltère',
    mouvement: 'flexion-genou',
    materiel: ['halteres', 'banc'],
    consignes: [
      'À plat ventre sur le banc, genoux au bord, un haltère léger serré entre les pieds.',
      'Fléchissez les genoux jusqu’à avoir les tibias presque à la verticale.',
      'Redescendez en 3 secondes sans creuser le dos.',
    ],
  },
  'leg-curl-elastique': {
    nom: 'Leg curl avec élastique',
    mouvement: 'flexion-genou',
    materiel: ['elastique'],
    consignes: [
      'À plat ventre, élastique autour des chevilles, fixé bas à un point solide derrière vous.',
      'Ramenez les talons vers les fesses, bassin au sol.',
      'Revenez en freinant l’élastique.',
    ],
  },
  'leg-curl-glisse': {
    nom: 'Leg curl glissé avec serviette',
    mouvement: 'flexion-genou',
    materiel: ['serviette'],
    consignes: [
      'Allongé sur le dos, sur un sol glissant, talons sur la serviette, bassin décollé.',
      'Éloignez lentement les talons sans laisser tomber le bassin.',
      'Ramenez-les vers les fesses ; faites seulement l’aller si c’est trop dur.',
    ],
  },
  'pont-talons-chaise': {
    nom: 'Pont, talons sur une chaise',
    mouvement: 'flexion-genou',
    materiel: ['chaise'],
    consignes: [
      'Allongé sur le dos, talons sur la chaise calée contre un mur, genoux à 90°.',
      'Appuyez dans les talons comme pour les ramener vers vous, et montez le bassin.',
      'Tenez 2 secondes en haut, puis redescendez lentement.',
    ],
  },

  // Extension du genou
  'leg-extension': {
    nom: 'Leg extension',
    mouvement: 'extension-genou',
    materiel: ['machine'],
    consignes: [
      'Genoux alignés avec l’axe de la machine, dos contre le dossier.',
      'Tendez les jambes et serrez les cuisses une seconde.',
      'Redescendez en 3 secondes.',
    ],
  },
  'leg-extension-elastique': {
    nom: 'Leg extension avec élastique',
    mouvement: 'extension-genou',
    materiel: ['elastique', 'banc'],
    consignes: [
      'Assis sur le banc, élastique autour des chevilles, fixé bas derrière vous.',
      'Tendez les jambes et serrez les cuisses une seconde.',
      'Revenez en freinant l’élastique.',
    ],
  },
  'nordic-inverse': {
    nom: 'Extension du genou à genoux (nordic inversé)',
    mouvement: 'extension-genou',
    materiel: [],
    consignes: [
      'À genoux sur un support souple, corps droit des genoux à la tête.',
      'Penchez-vous lentement vers l’arrière sans plier les hanches.',
      'Revenez en contractant les cuisses ; réduisez l’amplitude si les genoux tirent.',
    ],
  },
  'sissy-squat': {
    nom: 'Sissy squat avec appui',
    mouvement: 'extension-genou',
    materiel: [],
    consignes: [
      'Debout, une main sur un mur, montez sur la pointe des pieds.',
      'Pliez les genoux vers l’avant en gardant genoux, hanches et épaules alignés.',
      'Remontez en contractant les cuisses ; réduisez l’amplitude si les genoux tirent.',
    ],
  },

  // Extension de la cheville
  'mollets-debout-machine': {
    nom: 'Mollets debout à la machine',
    mouvement: 'mollets',
    materiel: ['machine'],
    consignes: [
      'Avant du pied sur la cale, jambes presque tendues.',
      'Descendez les talons jusqu’à bien étirer les mollets.',
      'Montez le plus haut possible et tenez une seconde.',
    ],
  },
  'mollets-assis-machine': {
    nom: 'Mollets assis à la machine',
    mouvement: 'mollets',
    materiel: ['machine'],
    consignes: [
      'Avant du pied sur la cale, genoux calés sous l’appui.',
      'Descendez les talons jusqu’à bien étirer les mollets.',
      'Montez le plus haut possible et tenez une seconde.',
    ],
  },
  'mollets-une-jambe-haltere': {
    nom: 'Mollets sur une jambe avec haltère',
    mouvement: 'mollets',
    materiel: ['halteres'],
    parCote: true,
    consignes: [
      'Avant du pied sur une marche ou un disque, haltère du côté qui travaille.',
      'Descendez le talon jusqu’à bien étirer le mollet, l’autre main en appui.',
      'Montez le plus haut possible et tenez une seconde.',
    ],
  },
  'mollets-debout-halteres': {
    nom: 'Mollets debout avec haltères',
    mouvement: 'mollets',
    materiel: ['halteres'],
    consignes: [
      'Un haltère dans chaque main, avant des pieds sur une marche ou un disque.',
      'Descendez les talons jusqu’à bien étirer les mollets.',
      'Montez le plus haut possible et tenez une seconde.',
    ],
  },
  'mollets-sac': {
    nom: 'Mollets debout avec sac à dos',
    mouvement: 'mollets',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté sur le dos, avant des pieds sur une marche, une main en appui.',
      'Descendez les talons jusqu’à bien étirer les mollets.',
      'Montez le plus haut possible et tenez 2 secondes.',
    ],
  },
  'mollets-une-jambe': {
    nom: 'Mollets sur une jambe',
    mouvement: 'mollets',
    materiel: [],
    parCote: true,
    consignes: [
      'Avant du pied sur une marche, une main en appui contre un mur.',
      'Descendez le talon en 3 secondes jusqu’à bien étirer le mollet.',
      'Montez le plus haut possible et tenez 2 secondes.',
    ],
  },

  // Écarté
  'ecarte-poulie': {
    nom: 'Écarté à la poulie',
    mouvement: 'ecarte',
    materiel: ['poulie'],
    consignes: [
      'Debout entre les deux poulies, un pied devant l’autre, coudes légèrement fléchis.',
      'Ramenez les mains devant la poitrine en gardant le même angle aux coudes.',
      'Revenez lentement jusqu’à étirer les pectoraux.',
    ],
  },
  'pec-deck': {
    nom: 'Pec deck',
    mouvement: 'ecarte',
    materiel: ['machine'],
    consignes: [
      'Siège réglé pour avoir les mains à hauteur de poitrine, dos collé au dossier.',
      'Rapprochez les poignées et serrez une seconde.',
      'Revenez lentement, sans forcer sur l’étirement.',
    ],
  },
  'ecarte-halteres': {
    nom: 'Écarté couché avec haltères',
    mouvement: 'ecarte',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Allongé sur le banc, haltères légers au-dessus de la poitrine, coudes légèrement fléchis.',
      'Ouvrez les bras jusqu’à la hauteur du banc.',
      'Refermez comme pour enlacer un arbre, sans plier davantage les coudes.',
    ],
  },
  'ecarte-elastique': {
    nom: 'Écarté debout avec élastique',
    mouvement: 'ecarte',
    materiel: ['elastique'],
    consignes: [
      'Élastique passé dans le dos à hauteur des omoplates, une extrémité dans chaque main.',
      'Ramenez les mains devant la poitrine, coudes légèrement fléchis.',
      'Revenez en freinant l’élastique.',
    ],
  },
  'ecarte-glisse': {
    nom: 'Écarté glissé avec serviette',
    mouvement: 'ecarte',
    materiel: ['serviette'],
    consignes: [
      'À genoux en position de pompe sur un sol glissant, une serviette sous chaque main.',
      'Écartez les mains lentement, coudes légèrement fléchis, sans descendre trop bas.',
      'Ramenez-les sous la poitrine en serrant les pectoraux.',
    ],
  },
  'ecarte-bouteilles': {
    nom: 'Écarté au sol avec bouteilles',
    mouvement: 'ecarte',
    materiel: ['bouteilles'],
    consignes: [
      'Allongé sur le dos, une grande bouteille pleine dans chaque main, bras vers le plafond.',
      'Ouvrez les bras en 3 secondes, coudes légèrement fléchis, jusqu’à frôler le sol.',
      'Refermez en serrant les pectoraux 2 secondes.',
    ],
  },

  // Élévation latérale
  'elevations-laterales-halteres': {
    nom: 'Élévations latérales avec haltères',
    mouvement: 'elevation-laterale',
    materiel: ['halteres'],
    consignes: [
      'Debout, haltères légers le long du corps, coudes légèrement fléchis.',
      'Montez les bras sur les côtés jusqu’à hauteur d’épaules, sans hausser les trapèzes.',
      'Redescendez en 3 secondes, sans élan.',
    ],
  },
  'elevations-laterales-poulie': {
    nom: 'Élévations latérales à la poulie',
    mouvement: 'elevation-laterale',
    materiel: ['poulie'],
    parCote: true,
    consignes: [
      'De profil à la poulie basse, poignée dans la main la plus éloignée.',
      'Montez le bras sur le côté jusqu’à hauteur d’épaule.',
      'Redescendez lentement, sans pencher le buste.',
    ],
  },
  'elevations-laterales-machine': {
    nom: 'Élévations latérales à la machine',
    mouvement: 'elevation-laterale',
    materiel: ['machine'],
    consignes: [
      'Épaules alignées avec les axes de la machine, bras contre les appuis.',
      'Montez les coudes jusqu’à hauteur d’épaules.',
      'Redescendez lentement sans laisser reposer la charge.',
    ],
  },
  'elevations-laterales-elastique': {
    nom: 'Élévations latérales avec élastique',
    mouvement: 'elevation-laterale',
    materiel: ['elastique'],
    consignes: [
      'Debout sur l’élastique, une extrémité dans chaque main.',
      'Montez les bras sur les côtés jusqu’à hauteur d’épaules.',
      'Redescendez en freinant l’élastique.',
    ],
  },
  'elevations-laterales-bouteilles': {
    nom: 'Élévations latérales avec bouteilles',
    mouvement: 'elevation-laterale',
    materiel: ['bouteilles'],
    consignes: [
      'Debout, une grande bouteille pleine dans chaque main, coudes légèrement fléchis.',
      'Montez les bras sur les côtés jusqu’à hauteur d’épaules et tenez 2 secondes.',
      'Redescendez en 3 secondes, sans élan.',
    ],
  },
  'elevations-laterales-sac': {
    nom: 'Élévations latérales avec sac à dos',
    mouvement: 'elevation-laterale',
    materiel: ['sac-a-dos'],
    parCote: true,
    consignes: [
      'Debout, le sac peu chargé tenu d’une main par sa poignée.',
      'Montez le bras sur le côté jusqu’à hauteur d’épaule, sans pencher le buste.',
      'Redescendez en 3 secondes.',
    ],
  },

  // Oiseau
  'face-pull': {
    nom: 'Face pull à la poulie',
    mouvement: 'oiseau',
    materiel: ['poulie'],
    consignes: [
      'Corde à hauteur du visage, bras tendus, un pas en arrière.',
      'Tirez la corde vers le front, coudes hauts et mains écartées.',
      'Serrez les omoplates une seconde, puis revenez lentement.',
    ],
  },
  'oiseau-machine': {
    nom: 'Oiseau à la machine (pec deck inversé)',
    mouvement: 'oiseau',
    materiel: ['machine'],
    consignes: [
      'Poitrine contre l’appui, poignées à hauteur d’épaules.',
      'Écartez les bras vers l’arrière, coudes légèrement fléchis.',
      'Revenez lentement sans laisser reposer la charge.',
    ],
  },
  'oiseau-halteres': {
    nom: 'Oiseau buste penché avec haltères',
    mouvement: 'oiseau',
    materiel: ['halteres'],
    consignes: [
      'Buste penché presque à l’horizontale, dos plat, haltères légers sous la poitrine.',
      'Écartez les bras sur les côtés, coudes légèrement fléchis.',
      'Redescendez lentement, sans élan.',
    ],
  },
  'oiseau-elastique': {
    nom: 'Écartés arrière avec élastique',
    mouvement: 'oiseau',
    materiel: ['elastique'],
    consignes: [
      'Élastique tenu devant vous, bras tendus à hauteur d’épaules.',
      'Écartez les mains jusqu’à ce que l’élastique touche la poitrine.',
      'Revenez en freinant l’élastique, épaules basses.',
    ],
  },
  'oiseau-bouteilles': {
    nom: 'Oiseau buste penché avec bouteilles',
    mouvement: 'oiseau',
    materiel: ['bouteilles'],
    consignes: [
      'Buste penché presque à l’horizontale, dos plat, une bouteille pleine dans chaque main.',
      'Écartez les bras sur les côtés et tenez 2 secondes en haut.',
      'Redescendez en 3 secondes.',
    ],
  },
  'oiseau-au-sol': {
    nom: 'Élévations en T à plat ventre',
    mouvement: 'oiseau',
    materiel: [],
    consignes: [
      'À plat ventre, front au sol, bras en T, pouces vers le plafond.',
      'Décollez les bras en serrant les omoplates et tenez 3 secondes.',
      'Redescendez lentement sans relâcher complètement.',
    ],
  },

  // Flexion du coude
  'curl-barre': {
    nom: 'Curl à la barre',
    mouvement: 'flexion-coude',
    materiel: ['barre'],
    consignes: [
      'Debout, mains à largeur d’épaules, paumes vers l’avant.',
      'Montez la barre sans avancer les coudes ni balancer le buste.',
      'Redescendez en 3 secondes jusqu’à avoir les bras tendus.',
    ],
  },
  'curl-incline-halteres': {
    nom: 'Curl incliné avec haltères',
    mouvement: 'flexion-coude',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Assis sur le banc incliné à 60° environ, bras pendants vers l’arrière.',
      'Montez les haltères paumes vers le haut, coudes immobiles.',
      'Redescendez lentement jusqu’à étirer les biceps.',
    ],
  },
  'curl-marteau': {
    nom: 'Curl marteau avec haltères',
    mouvement: 'flexion-coude',
    materiel: ['halteres'],
    consignes: [
      'Debout, haltères le long du corps, paumes face à face.',
      'Montez sans tourner les poignets ni avancer les coudes.',
      'Redescendez en 3 secondes.',
    ],
  },
  'curl-poulie': {
    nom: 'Curl à la poulie basse',
    mouvement: 'flexion-coude',
    materiel: ['poulie'],
    consignes: [
      'Face à la poulie basse, coudes près du corps, paumes vers le haut.',
      'Montez la barre sans bouger les coudes.',
      'Redescendez lentement, sans laisser reposer la charge.',
    ],
  },
  'curl-elastique': {
    nom: 'Curl avec élastique',
    mouvement: 'flexion-coude',
    materiel: ['elastique'],
    consignes: [
      'Debout sur l’élastique, une extrémité dans chaque main, paumes vers l’avant.',
      'Montez les mains vers les épaules, coudes près du corps.',
      'Redescendez en freinant l’élastique.',
    ],
  },
  'curl-sac': {
    nom: 'Curl avec sac à dos',
    mouvement: 'flexion-coude',
    materiel: ['sac-a-dos'],
    consignes: [
      'Debout, le sac lesté tenu à deux mains par ses bretelles, coudes près du corps.',
      'Montez le sac vers la poitrine sans balancer le buste.',
      'Redescendez en 3 secondes.',
    ],
  },
  'curl-concentre-sac': {
    nom: 'Curl concentré avec sac à dos',
    mouvement: 'flexion-coude',
    materiel: ['sac-a-dos', 'chaise'],
    parCote: true,
    consignes: [
      'Assis, le coude calé contre l’intérieur de la cuisse, le sac tenu par sa poignée.',
      'Montez le sac vers l’épaule sans décoller le coude.',
      'Redescendez en 3 secondes.',
    ],
  },
  'curl-serviette': {
    nom: 'Curl à la serviette',
    mouvement: 'flexion-coude',
    materiel: ['serviette'],
    parCote: true,
    consignes: [
      'Dos contre un mur, serviette passée sous le pied, une extrémité dans chaque main.',
      'Montez les mains en résistant avec la jambe, coudes près du corps.',
      'Réglez la résistance avec le pied pour que chaque montée dure 3 secondes.',
    ],
  },

  // Extension du coude
  'extension-triceps-poulie': {
    nom: 'Extension des triceps à la poulie haute',
    mouvement: 'extension-coude',
    materiel: ['poulie'],
    consignes: [
      'Face à la poulie haute, coudes collés au corps.',
      'Tendez les bras vers le bas et serrez une seconde.',
      'Remontez lentement sans avancer les coudes.',
    ],
  },
  'extension-nuque-haltere': {
    nom: 'Extension au-dessus de la tête avec haltère',
    mouvement: 'extension-coude',
    materiel: ['halteres'],
    consignes: [
      'Un haltère tenu à deux mains au-dessus de la tête, coudes vers l’avant.',
      'Descendez-le derrière la tête sans écarter les coudes.',
      'Tendez les bras sans cambrer.',
    ],
  },
  'barre-au-front': {
    nom: 'Barre au front',
    mouvement: 'extension-coude',
    materiel: ['barre', 'banc'],
    consignes: [
      'Allongé sur le banc, barre au-dessus des épaules, mains à largeur d’épaules.',
      'Pliez les coudes pour descendre la barre vers le haut du front.',
      'Tendez les bras sans bouger les coudes.',
    ],
  },
  'extension-couchee-halteres': {
    nom: 'Extension des triceps couché avec haltères',
    mouvement: 'extension-coude',
    materiel: ['halteres', 'banc'],
    consignes: [
      'Allongé sur le banc, haltères au-dessus des épaules, paumes face à face.',
      'Pliez les coudes pour descendre les haltères de chaque côté de la tête.',
      'Tendez les bras sans bouger les coudes.',
    ],
  },
  'extension-nuque-elastique': {
    nom: 'Extension au-dessus de la tête avec élastique',
    mouvement: 'extension-coude',
    materiel: ['elastique'],
    consignes: [
      'Debout sur l’élastique, qui passe dans votre dos, mains derrière la tête.',
      'Tendez les bras vers le haut, coudes serrés.',
      'Redescendez en freinant l’élastique, sans cambrer.',
    ],
  },
  'extension-nuque-sac': {
    nom: 'Extension au-dessus de la tête avec sac à dos',
    mouvement: 'extension-coude',
    materiel: ['sac-a-dos'],
    consignes: [
      'Sac lesté et bien fermé tenu à deux mains au-dessus de la tête.',
      'Descendez-le derrière la tête en 3 secondes, coudes vers l’avant.',
      'Tendez les bras sans cambrer.',
    ],
  },
  'extension-triceps-table': {
    nom: 'Extension des triceps contre une table',
    mouvement: 'extension-coude',
    materiel: ['table'],
    consignes: [
      'Mains au bord d’une table qui ne glisse pas, corps gainé et incliné.',
      'Pliez seulement les coudes jusqu’à amener le front près des mains.',
      'Tendez les bras ; reculez les pieds pour durcir.',
    ],
  },

  // Flexion du tronc
  'crunch-poulie': {
    nom: 'Crunch à la poulie haute',
    mouvement: 'abdos',
    materiel: ['poulie'],
    consignes: [
      'À genoux face à la poulie, corde tenue de chaque côté de la tête.',
      'Enroulez le buste pour rapprocher les côtes du bassin, hanches immobiles.',
      'Remontez lentement.',
    ],
  },
  'releves-de-genoux-suspendu': {
    nom: 'Relevés de genoux suspendu',
    mouvement: 'abdos',
    materiel: ['barre-traction'],
    consignes: [
      'Suspendu à la barre, épaules engagées.',
      'Montez les genoux vers la poitrine en enroulant le bassin.',
      'Redescendez lentement, sans vous balancer.',
    ],
  },
  'crunch-sac': {
    nom: 'Crunch avec sac à dos',
    mouvement: 'abdos',
    materiel: ['sac-a-dos'],
    consignes: [
      'Allongé sur le dos, genoux pliés, sac lesté serré contre la poitrine.',
      'Enroulez le buste pour décoller les omoplates, le bas du dos au sol.',
      'Redescendez en 3 secondes.',
    ],
  },
  'crunch-inverse': {
    nom: 'Crunch inversé',
    mouvement: 'abdos',
    materiel: [],
    consignes: [
      'Allongé sur le dos, genoux au-dessus des hanches, mains au sol.',
      'Enroulez le bassin pour décoller les fesses, genoux vers la poitrine.',
      'Redescendez en 3 secondes sans creuser le bas du dos.',
    ],
  },
} satisfies Record<string, Exercice>

export type IdExercice = keyof typeof CATALOGUE

export const EXERCICES: Readonly<Record<IdExercice, Exercice>> = CATALOGUE

export function estIdExercice(id: string): id is IdExercice {
  return Object.hasOwn(EXERCICES, id)
}
