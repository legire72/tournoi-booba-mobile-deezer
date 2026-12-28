# tournoi-booba-mobile-deezer

Tournoi à élimination directe entre des morceaux de Booba (8, 16, 32 ou 64), pensé pour le téléphone.

- `index.html` : le site. Il lit `morceaux.json`, il faut donc un hébergement ou un serveur local (`python3 -m http.server`).
- `Booba-le-tournoi.html` : la même chose en un seul fichier, à ouvrir directement dans un navigateur.
- `morceaux.json` : la discographie, générée par `node scripts/generer.mjs`.
- `tests/tournoi.mjs` : tests iPhone (WebKit) et Android (Chromium) avec de vrais extraits.
- `hamza/` : le même tournoi avec Hamza, liste générée par `node scripts/generer-hamza.mjs`.

Les sons et les pochettes viennent de Deezer et d'Apple, rien n'est hébergé ici. Après une nouvelle génération de `morceaux.json`, `Booba-le-tournoi.html` est à refaire.
