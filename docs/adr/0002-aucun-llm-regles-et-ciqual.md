# Aucun LLM : règles déterministes et données embarquées

L'app doit être gratuite. Appeler un LLM pour générer menus ou programmes demanderait une clé API payante. Les plans sont donc produits par des règles déterministes : formule de Mifflin-St Jeor pour l'Objectif nutritionnel, modèles de programmes éprouvés pour la Rotation, et un algorithme qui sélectionne des Recettes dans une base embarquée. Les valeurs nutritionnelles viennent de la table Ciqual de l'ANSES (gratuite, en français). L'enrichissement de la base de Recettes se fait hors de l'app (à la main, ou avec un assistant pendant le développement), jamais à l'exécution.

## Considered Options

- **API de recettes (Spoonacular, Edamam)** : en anglais, quotas, offres gratuites limitées ou payantes.
- **LLM à l'exécution** : flexible, mais payant, non déterministe et dépendant du réseau.
