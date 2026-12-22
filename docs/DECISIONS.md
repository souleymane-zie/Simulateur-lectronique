# Journal des décisions (ADR)

Ajoutez une entrée pour chaque décision structurante (nouvelle dépendance, changement
d'architecture, format…). Format : contexte → décision → conséquences.

## ADR-001 — Pile technique : Vite + React + TypeScript + zustand + Vitest

- **Contexte** : application web 100 % client, interface riche (SVG interactif), tests rapides.
- **Décision** : Vite (build/dev), React 19, TypeScript strict, zustand (état global simple),
  Vitest (tests en Node). Pas de framework UI lourd ; CSS simple dans `src/styles.css`.
- **Conséquences** : démarrage instantané, tests du moteur sans navigateur.

## ADR-002 — Transpilation du sketch plutôt qu'émulation du CPU (phase 1)

- **Contexte** : émuler un ESP32 (Xtensa LX6 double cœur + périphériques) dans le navigateur
  est un chantier considérable et nécessite une chaîne de compilation C++.
- **Décision** : transpiler un sous-ensemble du C++ Arduino en JavaScript asynchrone et
  fournir l'API Arduino/ESP32 en JS. Le runtime ne parle au circuit que via `McuHost`.
- **Conséquences** : fonctionne hors-ligne, instantané, couvre les sketchs pédagogiques. Les
  sketchs avancés (classes, pointeurs, FreeRTOS) ne sont pas supportés. L'émulation réelle
  pourra être ajoutée derrière la même interface (ROADMAP X1–X2).

## ADR-003 — Solveur électrique DC par analyse nodale

- **Contexte** : il faut que « LED sans résistance », pont diviseur, pull-up, etc. se
  comportent de façon réaliste (comme Tinkercad), sans simulateur SPICE complet.
- **Décision** : analyse nodale avec résistances, sources de Thévenin et diodes linéaires par
  morceaux ; PWM moyenné par échantillonnage de phase.
- **Conséquences** : rapide (résolution à la demande), suffisant pour les circuits numériques
  et résistifs. Pas de régime transitoire (ROADMAP X4).

## ADR-004 — Simulation dans un Web Worker

- **Décision** : le `Simulator` et le `SketchRunner` tournent dans un worker ; l'UI reçoit des
  snapshots ~30 fois par seconde. Arrêt = `terminate()`.
- **Conséquences** : une boucle infinie ne gèle jamais l'interface. Les états des composants
  (`read`) doivent être sérialisables.

## ADR-006 — Vue 3D avec three.js, chargée à la demande

- **Contexte** : on veut une vue 3D réaliste du montage (comme une photo de l'atelier), sans
  écrire un second rendu par composant ni alourdir l'éditeur.
- **Décision** : three.js (dépendance la plus répandue et stable pour WebGL), importé
  uniquement par `editor/scene3d/` via `React.lazy` : ~210 ko gzip téléchargés seulement à
  l'ouverture de la vue 3D. Les composants réutilisent leur vue SVG comme texture vivante ;
  seuls quelques composants (LED, résistance, buzzer) ont un modèle 3D dédié.
- **Conséquences** : tout nouveau composant apparaît en 3D sans travail supplémentaire
  (plaque à plat par défaut) ; un rendu plus fidèle s'obtient en ajoutant une entrée à `MODULES`
  dans `parts3d.ts`. La vue 3D est en lecture seule pour le câblage (on édite en 2D).

## ADR-005 — Composants découpés en modèle pur + vue React

- **Décision** : `model.ts` (pur, chargé par le worker et les tests) et `view.tsx` (SVG), deux
  registres vérifiés par un test.
- **Conséquences** : ajout d'un composant = un dossier + deux lignes de registre ; le moteur
  reste testable sans DOM.

## ADR-007 — Câblage 3D orthogonal, indépendant du plan 2D

- **Contexte** : les fils du plan 2D passent par-dessus les composants ; repris tels quels en
  3D, ils traversaient les boîtiers.
- **Décision** : `wiring3d.ts` calcule son propre tracé, en segments droits et angles droits,
  sans dépendance (A* sur une grille contenant les coordonnées exactes des broches).
- **Conséquences** : montage lisible quel que soit le plan ; un coude 2D n'est qu'une zone de
  passage (20 unités), ignorée si elle tombe sur un composant ou contre un connecteur.
