# Challenge

Crée des défis sportifs quotidiens à partir du catalogue de Fitness Maker. Choisis 1 à 4 exercices, une durée et une fourchette de répétitions. Pour chaque exercice, une valeur initiale est tirée dans cette fourchette à la création. Elle augmente ensuite chaque jour du pourcentage choisi, avec un arrondi à l'entier le plus proche. La fourchette concerne donc le premier jour et peut être dépassée ensuite.

Marque les séances passées ou du jour comme faites ou non faites depuis le calendrier. Les données restent dans le stockage local du navigateur : elles ne sont ni synchronisées ni sauvegardées sur un serveur, et peuvent être perdues si les données du navigateur sont effacées.

## Lancer

Avec Python : `python3 -m http.server 8000`, puis ouvrir http://localhost:8000. Les images et les polices nécessitent une connexion Internet. Tests : `npm test` (Node.js).

## Crédits

Exercise data by [RepDB (repdb.co)](https://repdb.co). Le catalogue et les images proviennent de [RepDB/exercise-dataset](https://github.com/RepDB/exercise-dataset), révision `f12da458a90f353a86c953f204304d5a8bd98275`, utilisés dans l'application conformément à la [licence gratuite RepDB](https://github.com/RepDB/exercise-dataset/blob/f12da458a90f353a86c953f204304d5a8bd98275/LICENSE-DATA.md). Le catalogue et les images ne peuvent pas être redistribués comme jeu de données. Le code de catalogue repris de Fitness Maker inclut également les anciennes données sous licence MIT ; voir `LICENSE-DATA`. Les anciennes images Gym visual ne sont pas utilisées.

Cette application est informative et ne remplace pas un avis médical. Adapte les exercices et la progression à tes capacités ; consulte un professionnel de santé si nécessaire.
