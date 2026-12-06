# Challenge

Crée des défis sportifs quotidiens à partir du catalogue de Fitness Maker. Choisis 1 à 4 exercices, une durée et une fourchette de répétitions. Une valeur est tirée pour chaque exercice et chaque jour, puis augmentée selon la progression choisie : pourcentage quotidien composé ou nombre fixe de répétitions par jour. Le résultat est arrondi à l'entier le plus proche. La fourchette évolue donc avec la progression et peut dépasser le maximum initial. Les séances sont enregistrées à la création et restent identiques lorsque tu les consultes.

Tu peux aussi fixer un total de répétitions pour l'ensemble des exercices sur toute la durée du défi. Les séances sont adaptées pour atteindre exactement ce total, qui doit être compatible avec la fourchette et sa progression. Le calendrier affiche le total prévu pour le défi et, sous chaque date, le total des répétitions de tous les exercices pour ce jour. Les défis créés auparavant conservent leur programme d'origine.

Marque les séances passées ou du jour comme faites ou non faites depuis le calendrier. Les données restent dans le stockage local du navigateur : elles ne sont ni synchronisées ni sauvegardées sur un serveur, et peuvent être perdues si les données du navigateur sont effacées.

Depuis la page d’un défi, utilise « Partager » pour copier le lien ou l’envoyer par message. Le lien contient le programme, la fourchette, la progression et l’éventuel objectif total, mais pas les bilans personnels. Ton ami peut consulter le calendrier puis l’ajouter à son espace, où il commencera le jour de l’ajout. Les anciens liens restent utilisables, mais ne contiennent pas les réglages qui n’y avaient pas été enregistrés.

Pour un défi en cours, « Partager » propose aussi de copier ou d’envoyer un rappel de la séance du jour. Le message indique les répétitions prévues par exercice. Si ton ami possède déjà le défi, le lien ouvre sa propre séance du jour, avec ses éventuelles modifications ; sinon il voit les répétitions et peut enregistrer le défi avec sa date de début d’origine. Un rappel ouvert plus tard affiche la séance prévue à cette date, ou indique que le défi est terminé. Les nouveaux liens identifient le défi sans partager les bilans ; pour les anciens défis importés avant cette amélioration, la reconnaissance nécessite un programme identique et unique.

Le choix des exercices met en avant les mouvements populaires et permet de rechercher en français ou en anglais, de filtrer par partie du corps, type et matériel disponible, et de mémoriser des favoris. Le tapis est facultatif. Pour chaque défi, le tableau de bord indique la séance du jour et une série 🔥 de jours consécutifs validés. La série reste active tant que la séance du jour est à faire, mais retombe à zéro dès qu'une journée précédente manque ou que la séance du jour est indiquée non faite ; corriger le bilan d'un jour passé recalcule la série. Après la fin du défi, la série finale reste affichée.

## Lancer

Avec Python : `python3 -m http.server 8000`, puis ouvrir http://localhost:8000. Les images et les polices nécessitent une connexion Internet. Tests : `npm test` (Node.js).

Lors du déploiement GitHub Pages, les fichiers CSS et les modules JavaScript sont versionnés avec la révision Git pour que les nouvelles versions ne réutilisent pas les anciennes ressources en cache.

## Crédits

Exercise data by [RepDB (repdb.co)](https://repdb.co). Le catalogue et les images proviennent de [RepDB/exercise-dataset](https://github.com/RepDB/exercise-dataset), révision `f12da458a90f353a86c953f204304d5a8bd98275`, utilisés dans l'application conformément à la [licence gratuite RepDB](https://github.com/RepDB/exercise-dataset/blob/f12da458a90f353a86c953f204304d5a8bd98275/LICENSE-DATA.md). Le catalogue et les images ne peuvent pas être redistribués comme jeu de données. Le code de catalogue repris de Fitness Maker inclut également les anciennes données sous licence MIT ; voir `LICENSE-DATA`. Les anciennes images Gym visual ne sont pas utilisées.

Cette application est informative et ne remplace pas un avis médical. Adapte les exercices et la progression à tes capacités ; consulte un professionnel de santé si nécessaire.

## Modifier un défi

Le bouton « Modifier le défi » permet de changer le nom, la durée, la fourchette, la progression et le total pour les séances à venir (aujourd’hui compris s’il n’est pas fait). Les séances passées et les bilans sont conservés. À la création comme à la modification, le calendrier se met à jour au fil des réglages et affiche les répétitions qui seront réellement enregistrées. Les jours conservés sont grisés.

À la création, le défi commence aujourd’hui par défaut ; choisis une date de début passée ou un raccourci (hier, il y a 3 ou 7 jours) si tu as déjà commencé. Clique sur un jour de l’aperçu pour ajuster les répétitions de chaque exercice avant d’enregistrer. Dans un défi existant, sélectionne un jour du calendrier et modifie les répétitions dans sa séance, même pour un jour passé ou un défi terminé ; son bilan reste inchangé. Les modifications manuelles changent le total prévu et annulent l’objectif de total initial.

Le bouton « Ajouter des jours précédents » avance le début d’un défi existant sans déplacer les séances ni les bilans. Les jours ajoutés reprennent les répétitions du premier jour et peuvent ensuite être modifiés individuellement. La durée totale reste limitée à 365 jours. Si la dernière fourchette enregistrée commence plus tard, la modification reprend ses valeurs sans calculer une progression inverse.
