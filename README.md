# Pokéfolio

## Relevés et publication

Les relevés des cartes sélectionnées sont enregistrés dans card-history.js. Le script
scripts/collect-card-history.py collecte au plus un relevé de prix tendance Cardmarket
par jour UTC. Les points représentent les observations de la source, pas les ventes
individuelles. Une seule observation ne suffit pas à tracer une évolution.

Le workflow de mise à jour des produits scellés collecte également les relevés des
cartes sélectionnées. Son exécution planifiée dépend de GitHub Actions et des
autorisations du dépôt. Les historiques existants restent disponibles en cas d’échec
de la source. La collecte ne couvre pas toutes les cartes du catalogue.

La page mentions.html présente les sources, les limites et les droits des visuels.
Les coordonnées de l’éditeur et les conditions commerciales doivent être complétées
avant une exploitation commerciale. Le plan sitemap.xml facilite la découverte des
pages par les moteurs de recherche. Aucun trafic ou revenu n’est garanti.

Un prototype de tableau de bord pour explorer le catalogue de cartes Pokémon : choix de langue et de collection, recherche par nom, fiches détaillées avec image, prix et repères Cardmarket, liens de recherche pour acheter ou comparer les ventes, assistant de collection selon le budget et la tendance, estimations de taux de tirage, watchlist locale et calculateur de budget.

Ouvre `index.html` dans un navigateur. La watchlist est enregistrée dans le navigateur.

Le menu ouvre des pages séparées pour Explorer, Produits scellés, Assistant, Watchlist, Budget, Taux de tirage et le guide. Garde tous les fichiers HTML et les fichiers CSS et JavaScript dans le même dossier lors de la publication. Après une modification de la structure de `index.html`, lance `python3 scripts/build-pages.py` pour régénérer les autres pages.

## Produits scellés

La rubrique Produits scellés contient les boosters, bundles, displays et coffrets identifiés dans le catalogue Pokémon de TCGCSV. Les prix de marché TCGplayer sont en dollars américains. La couverture dépend des produits référencés et la classification des types est automatique. Les produits sans prix restent visibles.

Choisis un produit pour voir ses relevés, ouvrir sa fiche TCGplayer et créer une alerte sous la moyenne des relevés précédents, sous un montant cible ou sous un prix par booster. Pour ce dernier choix, indique le nombre de boosters du produit. Le prix par booster répartit tout le prix du coffret entre les boosters et ne valorise pas les accessoires.

Les alertes sont enregistrées dans le navigateur et évaluées à l’ouverture du site avec le dernier relevé publié. Les notifications facultatives demandent l’autorisation du navigateur. Elles ne sont pas envoyées lorsque le site est fermé. Le catalogue fourni contient des relevés historiques hebdomadaires lorsque disponibles.

Pour actualiser les prix, exécute `python3 scripts/sync-sealed.py` depuis ce dossier. Le script conserve les relevés précédents et ajoute au plus un relevé par jour UTC. Le workflow `.github/workflows/sealed-prices.yml` peut effectuer cette mise à jour chaque jour après publication sur GitHub si les actions et l’écriture du dépôt sont autorisées. Le site doit ensuite être publié à nouveau pour afficher les nouvelles données. `scripts/backfill-sealed.py` permet d’importer des archives hebdomadaires avec 7-Zip installé.

Sources et limites sont décrites dans la [documentation TCGCSV](https://tcgcsv.com/docs) et sa [FAQ](https://tcgcsv.com/faq). Les prix sont des indicateurs de marché américains et peuvent différer des offres françaises. Aucune disponibilité ni vente future n’est garantie.

## Données

Le catalogue français est inclus dans card-cache.js pour permettre la recherche et la navigation même si TCGdex est temporairement inaccessible. Il représente les cartes référencées par TCGdex lors du dernier relevé. Les autres langues sont chargées depuis TCGdex. Les images restent hébergées par TCGdex. Une sélection de prix est enregistrée avec sa date de relevé ; les autres fiches demandent leur prix à TCGdex. Le bouton d’actualisation d’une fiche tente de récupérer le dernier prix disponible. Les prix peuvent manquer ou correspondre à une variante différente.

Pour reconstruire le catalogue, lance python3 scripts/build-card-cache.py. Le graphique compare les moyennes 30 jours, 7 jours et 1 jour fournies par la source. Il ne représente pas des cotations quotidiennes. Les liens Cardmarket, eBay et Leboncoin ouvrent des recherches ; le site ne dispose pas de données fiables sur les délais, le nombre d’offres ou la facilité réelle de vente.

Dans Ma watchlist, les boutons de sauvegarde exportent et importent les cartes suivies et les alertes sur les produits scellés. L’import ajoute les données à celles déjà présentes. Il n’existe pas de compte ni de synchronisation automatique entre appareils.

L’assistant de collection applique des règles explicites aux prix connus de la page courante et de la watchlist. Il classe des pistes selon le budget, la proximité des moyennes, les baisses récentes ou la rareté indiquée. Il n’appelle pas de modèle génératif externe et n’est pas une recommandation d’investissement.

Les taux de tirage présentés pour 30th Celebration et Pitch Black viennent d’échantillons d’ouvertures compilés par la communauté. TCGdex ne fournit pas de taux de tirage par collection, rareté ou carte ; la probabilité exacte d’une carte précise n’est pas connue. Aucun pourcentage n’est inventé pour les autres extensions. Ces estimations ne sont pas publiées officiellement par Pokémon et ne garantissent pas le résultat d’un paquet.

Ce prototype sert à comparer et suivre des cartes ; ses indicateurs ne sont pas des recommandations personnalisées ni une promesse de rendement. Les cartes peuvent perdre de la valeur, être difficiles à revendre ou être contrefaites. Il n’est pas affilié à Pokémon.

## Mon classeur et fiches indexables

Mon classeur enregistre les exemplaires, leur coût, leur état et leur note dans le navigateur.
Le total compare le coût aux tendances Cardmarket disponibles, sans ajustement de grade ou de frais.
Les cartes sans cote sont exclues de la valeur estimée. Le CSV et la sauvegarde JSON sont disponibles.
Les fiches publiques sous carte/ couvrent actuellement la sélection de cartes cotées en cache.
Pour les régénérer, lancer python3 scripts/build-card-pages.py après scripts/build-pages.py.

## Conversion et partenaires

Les prix scellés restent exprimés en USD avec une conversion indicative en EUR au taux daté
de Frankfurter. Le dernier taux publié reste disponible hors ligne. Les alertes scellées
continuent de comparer leurs seuils en USD. Le script scripts/update-fx.py actualise le taux.

Pour activer les liens partenaires, renseigner dans partners.js les URL fournies par les
programmes auxquels l’éditeur a été accepté. Les liens sont alors signalés comme affiliés.
Aucun compte partenaire ni abonnement payant n’est créé par ce projet.

## Services restant à mettre en place

GitHub Pages héberge les fichiers statiques. Les comptes synchronisés et alertes par e-mail
nécessitent un service hébergé et un fournisseur de messagerie configurés par l’éditeur.
Les alertes actuelles sont vérifiées dans le navigateur ouvert. Le workflow GitHub Actions
fourni nécessite l’activation des actions et la publication des nouvelles données sur Pages.
Un domaine personnalisé doit être enregistré et configuré par son propriétaire.
Les options Pro proposées restent à définir et à mettre en place avant toute facturation.

## Publication

Copier le contenu du dossier à la racine du dépôt GitHub Pages existant, y compris
les dossiers carte/, scripts/ et .github/. Le site fonctionne sans installation.
Les pages HTML et fichiers JavaScript générés sont inclus. Vérifier ensuite que Pages
publie la branche voulue. Les changements effectués par GitHub Actions avec le jeton
standard ne déclenchent pas automatiquement une publication Pages depuis une branche.
Pour publier automatiquement les relevés, configurer Pages avec un workflow de
déploiement ou republier la branche après la collecte.

Les pages individuelles couvrent la sélection actuellement cotée, soit 25 fiches.
Le catalogue français contient les références de TCGdex enregistrées lors du dernier relevé.
Une fiche sans cote peut demander une actualisation à la source. Les autres langues
dépendent de TCGdex. Le catalogue et les cotes peuvent être incomplets.

## Brouillons d’alertes

Lorsqu’un seuil est franchi sur la page Produits scellés, un lien prépare un
brouillon dans la messagerie de l’utilisateur. L’envoi reste manuel et nécessite
une messagerie configurée. Les alertes ne sont pas envoyées lorsque le site est fermé.

Le script `python3 scripts/price-alert-digest.py scripts/alerts-example.json`
prépare aussi des brouillons au format JSON à partir des prix publiés. Il ne
stocke aucune adresse et n’envoie aucun message.

La sauvegarde JSON permet de transférer manuellement le classeur, les favoris
et les alertes entre appareils. Les comptes synchronisés et l’envoi automatique
par e-mail restent à mettre en place avec un service hébergé.
