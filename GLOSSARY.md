# Programme alimentation & sport

Outil personnel pour mener une prise de masse dans la durée : il planifie l'entraînement et les repas de la semaine, produit la liste de courses et suit la progression, en faisant une place prévue au plaisir (restos, autres sports).

## Language

### Profil

**Profil**:
L'ensemble des caractéristiques d'une personne (corps, mode de vie, préférences) à partir desquelles tout le plan est calculé. Un seul profil par appareil.
_Avoid_: Compte, utilisateur

**Questionnaire initial**:
La suite de questions posées au premier démarrage pour construire le Profil ; rejouable pour le mettre à jour.
_Avoid_: Onboarding, setup

**Lieu d'entraînement**:
Le matériel disponible pour s'entraîner (salle complète, maison équipée, poids du corps), qui détermine les exercices proposés.
_Avoid_: Équipement, environnement

### Entraînement

**Séance**:
Un entraînement de musculation prévu par le programme.
_Avoid_: Workout, training, session

**Rotation**:
La suite ordonnée des Séances du programme (A → B → C → A…), suivie dans l'ordre quel que soit le jour.
_Avoid_: Split, planning, calendrier

**Prochaine Séance**:
La Séance suivante dans la Rotation ; les jours où la faire sont suggérés et recalculés à chaque déclaration de Sport annexe. Une Séance manquée n'est pas rattrapée : la Rotation reprend où elle en était.
_Avoid_: Séance du jour

**Variante**:
Un exercice qui peut en remplacer un autre, y compris pendant la Séance (machine prise) : même mouvement, autre exécution ou autre matériel, disponible dans le Lieu d'entraînement.
_Avoid_: Alternative, substitut

**Sport annexe**:
Un sport pratiqué hors du programme de musculation (ex. foot, tennis), à des jours non fixes, déclaré à tout moment, y compris le jour même.
_Avoid_: Autre sport, sport plaisir, activité

**Calibrage**:
La première exécution d'un exercice, qui sert à fixer sa charge de départ (2 à 3 répétitions en réserve sur la dernière série).
_Avoid_: Test, séance d'essai

**Décharge**:
Une semaine volontairement allégée, déclenchée périodiquement ou après une stagnation des charges.
_Avoid_: Deload, semaine off, repos

### Alimentation

**Objectif nutritionnel**:
Les calories et macronutriments quotidiens visés, calculés depuis le Profil et révisés à chaque Bilan.
_Avoid_: Besoins, macros, cible

**Repas principal**:
Un déjeuner ou un dîner ; couvert soit par une portion de Batch, soit par un Repas hors plan.
_Avoid_: Plat principal

**Formule**:
Un petit-déjeuner, un goûter ou une collation simple, sans cuisine, dont les quantités s'ajustent pour atteindre l'Objectif nutritionnel.
_Avoid_: Snack, en-cas

**Complément protéiné**:
Un skyr, deux œufs ou un verre de lait ajouté à une Formule pauvre en protéines, ou à une autre quand la journée n'atteint pas l'objectif de protéines. Il fait partie du repas, rien à voir avec les compléments alimentaires.
_Avoid_: Supplément, complément alimentaire, shaker

**Recette**:
Un plat de la base intégrée ou ajouté par l'utilisateur, décrit par ses ingrédients quantifiés par portion, ses valeurs nutritionnelles, son Temps actif et sa taille de Batch max.
_Avoid_: Plat, repas

**Temps actif**:
Le temps où il faut réellement être en cuisine pour une Recette ; la cuisson passive (four, mijotage sans surveillance) n'en fait pas partie.
_Avoid_: Temps de préparation, temps de cuisine

**Produit de saison**:
Un fruit ou légume consommé pendant ses mois de saison ; un légume surgelé compte comme de saison toute l'année, tout comme l'oignon, l'ail et l'échalote, qui se conservent. La saison est une préférence, jamais un filtre.
_Avoid_: Produit local, produit frais

**Légume variable**:
Un emplacement d'une Recette que l'app remplit avec un Produit de saison (ou un légume surgelé), pour qu'une même Recette change au fil de l'année.
_Avoid_: Légume au choix, garniture, légume libre

**Batch**:
Une Recette cuisinée en une seule fois en au moins 3 portions (4 ou plus de préférence), mangées à la suite sur les Repas principaux suivants.
_Avoid_: Fournée, restes, meal prep

**Réserve**:
Le stock de portions de Batch surgelées, utilisé en priorité pour couvrir les derniers Repas principaux des Menus suivants. Une portion y entre quand on confirme l'avoir congelée ; elle est proposée à partir de 2 semaines après sa cuisson, et pendant 3 mois.
_Avoid_: Congélo, stock, restes

**Menu de la semaine**:
L'ensemble des Batchs et des portions de la Réserve proposés le jour des courses pour couvrir la semaine, modifiable puis validé ; la validation produit la Liste de courses.
_Avoid_: Planning repas, meal plan

**Liste de courses**:
Ce qu'il faut acheter pour un Menu de la semaine validé : les ingrédients de ses Batchs et des Formules de la semaine, en unités d'achat, par rayon. Elle garde l'Objectif nutritionnel du jour de la validation. On y coche les articles au fil des courses.
_Avoid_: Panier, shopping list, liste d'achats

**Produit de placard**:
Un ingrédient de longue conservation (huile, épices, riz…) qu'on a généralement déjà ; la Liste de courses demande de vérifier le stock au lieu de l'acheter d'office.
_Avoid_: Basique, fond de placard

**Repas hors plan**:
Un Repas principal qui n'est pas une portion de Batch (resto, invitation, pizza commandée…), déclaré à tout moment, même après coup. Il n'est ni compensé ni estimé en calories, et ce n'est pas une faute.
_Avoid_: Repas dehors, repas remplacé, écart, cheat meal, repas libre

**Exclusion**:
Une préférence du Profil qui écarte définitivement une Recette, soit par un ingrédient, soit par une étiquette (ex. pimenté, wrap). L'étiquette « pimenté » vise le piquant (harissa, piment…), pas les épices (curry, cumin…).
_Avoid_: Interdit, allergie

**Limite de fréquence**:
Une préférence du Profil qui plafonne la présence d'un ingrédient dans les Menus de la semaine (ex. bœuf : 1 Batch toutes les 2 semaines).
_Avoid_: Quota, restriction

**Date limite de cuisson**:
Le dernier jour où un Batch doit être cuisiné pour couvrir ses Repas principaux ; on peut le cuisiner plus tôt.
_Avoid_: Jour de cuisine

### Suivi

**Pesée**:
Une mesure du poids, prise le matin.
_Avoid_: Poids du jour

**Poids tendance**:
La moyenne glissante des Pesées sur 7 jours, à partir de 3 Pesées ; c'est elle, et non une Pesée isolée, qui juge la progression.
_Avoid_: Poids moyen, poids lissé

**Bilan**:
La révision automatique, toutes les 2 semaines, de l'Objectif nutritionnel selon l'évolution du Poids tendance, qui devient alors le poids du Profil. Il est reporté tant que 7 jours ne comptent pas 3 Pesées ; le premier part du Poids tendance de la première semaine de Pesées.
_Avoid_: Check-in, ajustement

**Mensurations**:
Tours de taille et de bras, relevés de façon optionnelle et ponctuelle.
_Avoid_: Mesures

### Conseils

**Fiche conseil**:
Un court texte factuel, avec sa source, lu à l'endroit de l'app où il sert (sommeil, poisson, échauffement, compléments alimentaires…). Elle explique ou informe, sans jamais modifier le plan.
_Avoid_: Astuce, article, aide
