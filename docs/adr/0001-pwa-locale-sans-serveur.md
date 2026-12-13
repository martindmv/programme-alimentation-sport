# PWA locale, sans serveur ni compte

L'app doit tourner sur iPhone sans aucun frais. On la construit en PWA hébergée sur GitHub Pages, ajoutée à l'écran d'accueil, utilisable hors-ligne, avec toutes les données stockées sur l'appareil (sauvegarde par export/import JSON). Pas de compte, pas de backend, un seul Profil par appareil.

## Considered Options

- **App native iOS** : demande l'Apple Developer Program (99 €/an) ou une réinstallation tous les 7 jours depuis Xcode.
- **PWA + backend gratuit (Supabase, Firebase)** : apporterait synchro multi-appareil et notifications push, au prix de comptes, de quotas et d'une dépendance externe, sans besoin réel pour un usage solo.

## Consequences

- Pas de notifications programmées : une PWA iOS ne peut pas en planifier sans un serveur d'envoi push. Tout passe par l'écran « Aujourd'hui », ouvert par l'utilisateur.
- Si les données de l'appareil sont effacées, seul le dernier export permet de les récupérer.
