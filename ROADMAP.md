# Feuille de route — Plateforme de clips musicaux 3D (nom provisoire : STUDIO)

> Ce fichier sert de point de départ à Claude Code. Il décrit le concept, les choix techniques et les étapes du prototype.
> Travailler **une phase à la fois** : construire, tester dans le navigateur, faire un commit, puis passer à la suivante.
> Langue du projet : interface et commentaires en **français**.

---

## 1. Le concept en bref

Une plateforme web où quelqu'un qui n'a **jamais fait de musique** compose un morceau en quelques clics, puis obtient un **clip vidéo 3D d'environ 1 minute** : un petit groupe de personnages non humanoïdes joue le morceau dans un studio minimaliste, filmé avec des mouvements de caméra et des changements de plan automatiques. Le clip se télécharge et se partage sur les réseaux (Instagram Reels, TikTok…).

**Public cible** : grand public, débutants. Ça doit sonner bien à tous les coups, être ludique et donner envie de partager.

**Ce qui nous distingue d'Incredibox (à respecter pour ne pas y ressembler)** :
- De **vrais instruments** (guitare, basse, batterie, piano, chant), pas du beatbox.
- Une **scène 3D** filmée comme un live session, pas une rangée de personnages en 2D face caméra.
- Le **clip réalisé automatiquement** est le produit final : caméra, cadrages, montage.
- On **choisit un instrument**, le musicien correspondant entre en scène et commence à jouer. On ne glisse pas d'icônes sur des personnages.
- Pas de fond sombre, pas de silhouettes grises « en attente », pas de costumes à changer sur le personnage comme mécanique principale.

---

## 2. Direction artistique

- **Style** : épuré, minimaliste, coloré, rendu 3D doux (aspect pâte à modeler ou vinyle mat, ombres douces, légère réflexion au sol).
- **Personnages** : **non humanoïdes**, formes simples (galet, goutte, cube arrondi, arche, haricot…), deux petits yeux, éventuellement une bouche minuscule, bras courts en forme de moignons. C'est la **signature visuelle** du site. Ils doivent avoir un style propre : ne pas recopier de personnages existants.
- **Studio** : un sol et un fond d'**une seule couleur** (fond infini, sans arête visible), un micro pour le chanteur, les instruments. Rien d'autre.
- **Instruments** : stylisés, simplifiés, de la même couleur que le décor ou dans une teinte complémentaire (ton sur ton).
- **Palette** : chaque session a une couleur de studio (bleu, pêche, ocre, vert sauge…). L'utilisateur peut la choisir.
- **Interface** : propre, beaucoup d'air, typographie fine et sobre, boutons ronds et doux. Aucune fioriture.

---

## 3. Choix techniques

| Besoin | Outil |
|---|---|
| Projet web | Vite + React + TypeScript |
| 3D temps réel | Three.js via React Three Fiber (+ @react-three/drei) |
| Audio, boucles, effets | Tone.js |
| État de l'application | Zustand |
| Export vidéo | Capture du canvas + audio (MediaRecorder), puis conversion MP4 (ffmpeg.wasm ou WebCodecs) |
| Partage | API Web Share (mobile), téléchargement MP4 sinon |
| Hébergement | Vercel (site statique), dépôt GitHub |
| Plus tard (IA voix/chanson) | Google Colab (GPU) |

**Contraintes musicales (essentielles pour que tout sonne juste)** :
- Un seul tempo pour le prototype : **100 BPM**, mesure 4/4.
- Une seule tonalité pour toutes les boucles (par exemple **la mineur**) pour qu'elles se mélangent sans fausse note.
- Toutes les boucles font **4 mesures** (environ 9,6 s à 100 BPM) et bouclent proprement.
- Quand on ajoute ou change une boucle, elle démarre **au début de la mesure suivante** (quantification).

---

## 4. Les phases du prototype

### Phase 0 — Mise en place
- Créer le projet Vite + React + TS, installer les dépendances, configurer le déploiement Vercel depuis GitHub.
- Arborescence proposée :
  ```
  src/
    audio/        moteur audio (Tone.js), horloge, effets
    scene/        studio 3D, caméra, éclairage
    characters/   personnages + animations
    ui/           interface
    director/     arrangement 1 min + réalisation caméra
    export/       enregistrement et export vidéo
    data/         catalogue des boucles, instruments, personnages (JSON)
  public/
    loops/        fichiers audio
    models/       modèles 3D éventuels (.glb)
  ```
- **Test** : la page s'affiche en local et en ligne sur Vercel.

### Phase 1 — Moteur audio
- 5 pistes : batterie, basse, guitare, piano, chant.
- Catalogue des boucles en JSON (id, instrument, nom, fichier, intensité 1–3).
- **Boucles provisoires** : en attendant les vrais sons, générer des boucles **synthétisées avec Tone.js** (motifs de batterie, ligne de basse, accords) pour pouvoir avancer.
- Lecture synchronisée, démarrage quantifié, coupure (mute), volume par piste.
- Chant : pour le prototype, une ou deux phrases vocales courtes, plus des **effets de voix** au choix : grave, aigu (pitch), robot (vocoder ou bitcrusher), écho, cathédrale (reverb).
- Exposer pour chaque piste un **niveau sonore en temps réel** (analyseur), utilisé par les animations.
- **Test** : on active et coupe des pistes, tout reste calé sur le tempo.

### Phase 2 — Studio et personnages 3D
- Studio : fond infini d'une couleur, sol légèrement réfléchissant, éclairage doux (lumière principale + ambiance), ombres douces.
- **Personnages construits en code** (formes géométriques arrondies : sphères déformées, capsules, cubes arrondis), matière mate type pâte à modeler. Ce choix évite toute dépendance à Blender. On remplacera éventuellement plus tard par des modèles générés via des outils IA de 3D, en vérifiant leurs conditions d'utilisation.
- 5 personnages, chacun avec sa forme et sa couleur, associés à un instrument.
- Instruments stylisés construits en code : batterie, guitare, basse, clavier, micro suspendu.
- Placement en demi-cercle léger, face à la caméra.
- **Test** : la scène est belle en plan fixe, fluide sur un téléphone récent.

### Phase 3 — Animation synchronisée
- Une **horloge musicale** commune (temps, mesure, position) lue depuis Tone.js.
- Pour chaque personnage, deux couches :
  1. **États** : absent → entrée en scène → attente → joue → sortie.
  2. **Réaction à sa piste** : rebond, écrasement-étirement (squash & stretch) et balancement selon le volume de sa piste et les temps forts.
- Gestes propres à chaque instrument : le batteur frappe sur les temps, le guitariste gratte, le pianiste appuie, le bassiste hoche la tête, le chanteur s'étire vers le micro.
- Le **chanteur change selon l'effet de voix** : par exemple, il grandit et s'affine en aigu, s'aplatit en grave, prend des reflets métalliques et bouge par saccades en robot, laisse une traînée en écho.
- Clignements des yeux aléatoires pour donner de la vie.
- **Test** : les mouvements tombent sur le rythme, chaque personnage reste immobile quand sa piste est coupée.

### Phase 4 — Interface de création
- Parcours : **choisir une couleur de studio → ajouter des instruments → choisir une boucle par instrument → écouter → générer le clip**.
- Cliquer sur un instrument fait entrer le musicien en scène, et il commence à jouer immédiatement.
- Pour chaque instrument, 10 boucles présentées comme des pastilles avec un nom évocateur (« Groove du dimanche », « Pluie fine »…), pas comme une liste technique.
- Bouton « Surprends-moi » qui compose un mélange aléatoire qui sonne bien.
- Interface utilisable au doigt sur mobile.
- **Test** : quelqu'un qui n'y connaît rien crée un mélange en moins d'une minute.

### Phase 5 — Arrangement automatique d'environ 1 minute
- À partir des boucles choisies, construire automatiquement une structure d'environ **24 mesures (≈ 58 s)** :
  intro (peu d'instruments) → couplet → refrain (tout le monde) → break (batterie seule ou piano seul) → refrain final → fin.
- Les entrées et sorties d'instruments suivent cette structure. Les personnages entrent et sortent en conséquence.
- **Test** : le morceau a une évolution, on ne s'ennuie pas sur une minute.

### Phase 6 — Réalisation automatique (caméra)
- Un « réalisateur » qui lit la structure et prépare une **liste de plans** :
  plan large, gros plan sur un musicien, travelling latéral, légère rotation autour du groupe, plongée, zoom lent.
- Changement de plan **sur les temps forts ou les débuts de section**. Gros plan sur l'instrument qui entre, plan large au refrain.
- Mouvements doux (interpolation), jamais brusques, sauf les coupes franches voulues.
- Format **vertical 9:16** pour le clip, la scène doit rester bien cadrée dans ce format.
- **Test** : le clip ressemble à une vraie live session filmée.

### Phase 7 — Export et partage
- Rendu du clip en 9:16 (1080×1920 si possible), image et son, environ 1 minute.
- Export en MP4. Afficher une barre de progression pendant l'export.
- Bouton **Partager** : ouvre le menu de partage du téléphone (Instagram, TikTok, messageries). Sur ordinateur, téléchargement du fichier.
- Petite signature discrète du site en fin de clip.
- **Test** : la vidéo se lit correctement sur iPhone et Android et s'importe dans Instagram.

### Phase 8 — Finitions et page d'accueil
- Page d'accueil : un clip de démonstration qui tourne, un seul bouton « Créer mon clip ».
- Transitions et micro-animations de l'interface, sons de clic doux.
- Vérification sur mobile et ordinateur, temps de chargement.
- Mise en ligne propre sur Vercel avec un nom de domaine.

---

## 5. Les sons (à préparer en parallèle)

Format attendu pour chaque boucle : **WAV ou MP3 de bonne qualité, 100 BPM, 4 mesures exactes, tonalité commune, bouclage sans coupure**.

Sources possibles :
- **Bibliothèques gratuites** : par exemple Freesound, en filtrant sur la licence **CC0** (libre, sans attribution) pour éviter tout problème quand les clips sont publiés. Les autres licences demandent une attribution ou interdisent l'usage commercial.
- **Génération IA** : possible, mais il faut vérifier les conditions de l'outil utilisé. Les offres gratuites n'autorisent souvent pas l'usage commercial.
- **Boucles composées en code** (Tone.js) : utiles pour le prototype, à remplacer ensuite.

---

## 6. Après le prototype (hors périmètre pour l'instant)

- Comptes utilisateurs et galerie publique des clips.
- **Déblocages** : une partie par progression (nombre de clips créés, partages), une partie à l'achat (paiement, par exemple Stripe).
- Nouveaux instruments, nouveaux personnages, nouveaux studios.
- Autres tempos et tonalités.
- Génération de voix et de chansons par IA (via Colab ou un service externe).
- Mise en avant des meilleurs clips sur le compte Instagram du projet.

---

## 7. Règles de travail pour Claude Code

- Une phase à la fois. À la fin de chaque phase : expliquer comment tester, puis faire un commit clair.
- Code lisible, commenté en français, découpé en petits fichiers.
- Garder les données (boucles, instruments, personnages) dans des fichiers JSON séparés du code, pour pouvoir en ajouter facilement.
- Priorité à la fluidité sur mobile.
- Avant de passer à la phase suivante, demander validation.
