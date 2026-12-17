# Feuille de route — Plateforme de clips musicaux 3D (nom provisoire : STUDIO)

> Ce fichier sert de point de départ à Claude Code. Il décrit le concept, les choix techniques et les étapes du prototype.
> Travailler **une phase à la fois** : construire, tester dans le navigateur, faire un commit, puis passer à la suivante.
> Langue du projet : interface et commentaires en **français**.

---

## 1. Le concept en bref

Une plateforme web où quelqu'un qui n'a **jamais fait de musique** compose un morceau en quelques clics, puis obtient un **clip vidéo 3D d'environ 1 minute** : un petit groupe de robots musiciens joue le morceau sur une scène de nuit éclairée aux néons, filmé avec des mouvements de caméra et des changements de plan automatiques. Le clip se télécharge et se partage sur les réseaux (Instagram Reels, TikTok…).

**Public cible** : grand public, débutants. Ça doit sonner bien à tous les coups, être ludique et donner envie de partager.

**Ce qui nous distingue d'Incredibox (à respecter pour ne pas y ressembler)** :
- De **vrais instruments** (guitare, basse, batterie, piano, chant), pas du beatbox.
- Une **scène 3D** filmée comme un live session, pas une rangée de personnages en 2D face caméra.
- Le **clip réalisé automatiquement** est le produit final : caméra, cadrages, montage.
- On **choisit un instrument**, le musicien correspondant entre en scène et commence à jouer. On ne glisse pas d'icônes sur des personnages.
- Pas de silhouettes grises « en attente », pas de costumes à changer sur le personnage comme mécanique principale.

---

## 2. Direction artistique

> Mise à jour après validation des maquettes (dossier `maquettes/`, routes `/robots` et `/robot/:id`).

- **Style** : scène de nuit, fond brun très sombre et infini, sol légèrement réfléchissant, éclairage néon. Rendu 3D doux et propre, matières mates (plastique satiné, toile), ombres douces.
- **Personnages** : cinq **petits robots musiciens** à grosse tête-écran (yeux lumineux qui changent d'expression), casque audio, antenne lumineuse, tenues streetwear (veste, sweat, manteau, cargo, grosses baskets). Chacun a sa couleur néon, sa silhouette et sa tenue pour être reconnaissable même en petit :
  - **Nébule** — guitare — orange `#FF6A3D`, gabarit standard, blouson à capuche.
  - **Brutus** — basse — jaune `#FFC300`, le plus massif, sweat moutarde.
  - **Pixel** — claviers — violet `#B245FF`, le plus petit, bomber, yeux en lunettes.
  - **Pogo** — batterie — ambre `#FF8A00`, trapu, bretelles croisées, toujours souriant.
  - **Mellow** — chant — turquoise `#00D1C1`, le plus grand, long manteau.
- **Studio** : arc de tubes néon au fond, rampe de petites barres lumineuses au sol devant le groupe, les instruments. Rien d'autre.
- **Palette** : l'utilisateur choisit la **couleur des néons** du studio (ambre, corail, rose, violet, bleu, turquoise). Les robots gardent leur couleur propre.
- **Instruments** : stylisés, simplifiés, dans les couleurs de leur musicien (guitare crème, basse jaune, clavier sur pied en X, batterie à grosse caisse lumineuse, micro sur pied).
- **Interface** : sombre et sobre, beaucoup d'air, typographie fine, boutons ronds translucides, accent à la couleur des néons choisie. Aucune fioriture.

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
- Studio de nuit : fond infini sombre, sol légèrement réfléchissant, décor néon à la couleur choisie, ombres douces.
- **Robots construits en code** (repris des maquettes validées : `maquettes/src/three/Robots.tsx`). On les remplacera éventuellement par des modèles GLB riggés (Tripo, Meshy + Mixamo), en vérifiant leurs conditions d'utilisation.
- 5 robots, chacun avec sa couleur, sa silhouette et sa tenue, associés à un instrument.
- Instruments stylisés construits en code : batterie, guitare, basse, clavier, micro sur pied.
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
- Parcours : **choisir une couleur de néons → ajouter des instruments → choisir une boucle par instrument → écouter → générer le clip**.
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
- *Réalisé* : 24 mesures + un accord final qui résonne (≈ 61 s). La structure est dans `src/data/arrangement.json`,
  les règles dans `src/director/arrangeur.ts`. Les robots montent sur scène un peu avant leur entrée, saluent tous ensemble à la fin.

### Phase 6 — Réalisation automatique (caméra)
- Un « réalisateur » qui lit la structure et prépare une **liste de plans** :
  plan large, gros plan sur un musicien, travelling latéral, légère rotation autour du groupe, plongée, zoom lent.
- Changement de plan **sur les temps forts ou les débuts de section**. Gros plan sur l'instrument qui entre, plan large au refrain.
- Mouvements doux (interpolation), jamais brusques, sauf les coupes franches voulues.
- Format **vertical 9:16** pour le clip, la scène doit rester bien cadrée dans ce format.
- **Test** : le clip ressemble à une vraie live session filmée.
- *Réalisé* : 15 plans environ par morceau, choisis par `src/director/realisateur.ts` d'après `src/data/realisation.json`
  (suite de plans par section, réglages de chaque sorte de plan) ; cadrage 9:16 calculé dans `src/director/cadrage.ts`.
  Coupes franches au début des sections et sur les temps forts, glissé possible, légère « respiration » de caméra à l'épaule.
  À l'écran, le cadre 9:16 du clip apparaît au-dessus du panneau, la scène restant visible autour, assombrie.

### Phase 7 — Export et partage
- Rendu du clip en 9:16 (1080×1920 si possible), image et son, environ 1 minute.
- Export en MP4. Afficher une barre de progression pendant l'export.
- Bouton **Partager** : ouvre le menu de partage du téléphone (Instagram, TikTok, messageries). Sur ordinateur, téléchargement du fichier.
- Petite signature discrète du site en fin de clip.
- **Test** : la vidéo se lit correctement sur iPhone et Android et s'importe dans Instagram.
- *Réalisé* : le clip n'est pas filmé en temps réel mais calculé image par image (horloge imposée, `src/export/exporter.ts`) :
  1080 × 1920, 30 images/s constantes quelle que soit la puissance de l'appareil, son rendu hors ligne avec le même mixage
  (`src/export/son.ts`), image et son parfaitement calés. Encodage H.264 + AAC en MP4 par le navigateur (WebCodecs, via
  Mediabunny ; encodeur AAC de secours chargé seulement si besoin). Barre de progression, Annuler, aperçu des images.
  Signature « STUDIO » discrète sur les 3 dernières secondes, puis fondu au noir. Partager (menu du téléphone) ou
  Télécharger (ordinateur) ; sur la page de test claude.ai, « Enregistrer la vidéo » passe par la plateforme.
  Vérifié : clip complet de 62,7 s (1881 images) fabriqué sans blocage ; sur un serveur sans carte graphique il faut
  ~21 min, un téléphone récent avec GPU est bien plus rapide. Tests : `npm run test:export` (`COMPLET=1` pour le clip entier).

### Phase 8 — Finitions et page d'accueil
- **Reprise des animations de chaque personnage** (demandée après la phase 3, le prototype actuel étant une première base) : gestes plus propres, plus esthétiques et plus variés, une vraie personnalité de mouvement par robot.
- Page d'accueil : un clip de démonstration qui tourne, un seul bouton « Créer mon clip ».
- Transitions et micro-animations de l'interface, sons de clic doux.
- Vérification sur mobile et ordinateur, temps de chargement.
- Mise en ligne propre sur Vercel avec un nom de domaine. *(reportée à plus tard, à la demande)*
- *Réalisé* :
  - Animations : bras articulés (épaule, coude, main par cinématique inverse, `src/characters/rig.ts`) ; les mains
    visent de vrais points (médiator sur les cordes, main gauche qui glisse le long du manche selon la note, touches du
    clavier selon la hauteur des notes, baguettes pointées sur les fûts, main sur le micro). Mouvements adoucis par
    des ressorts (la tête et le corps suivent avec un léger retard). Personnalité de chaque robot et « figures » de
    scène tirées toutes les deux mesures (`src/data/personnages.json`) : manche levé, saut, headbang (Nébule) ; groove
    lourd, regard vers le batteur (Brutus) ; envolées de la main (Pixel) ; crash, roulements (Pogo) ; micro en main,
    bras tendu vers le public (Mellow). Planches de contrôle : `node scripts/captures-animation.mjs`.
  - Page d'accueil : le clip de démonstration (`src/data/demo.json`) tourne sans son derrière le titre, un seul
    bouton « Créer mon clip ».
  - Interface : apparitions en douceur, boutons qui s'enfoncent au toucher, sons de clic doux (`src/ui/clic.ts`),
    animations coupées si le téléphone demande moins de mouvement.
  - Chargement : écran d'attente instantané ; le moteur audio (Tone.js) est chargé après l'affichage puis préchargé en
    arrière-plan (programme initial : 380 → 307 Ko compressés).

### Phase 9 — Styles musicaux (variété, richesse, harmonie)
Objectif : un STUDIO plus riche et plus varié. L'utilisateur choisit un **style** puis une **ambiance** (sous-catégorie) ;
tout le groupe s'adapte : tempo, groove, accords, sons, instruments et gestes des robots.

- **Catalogue des styles** (`src/data/styles.json`) : hip-hop (boom bap, old school, jazzy), rap (trap, drill, cloud),
  soul (classique, néo-soul), funk (années 70, électro-funk), blues (shuffle, lent), R'n'B (années 90, moderne),
  disco (classique, nu-disco), lo-fi (chill, jazzy), house (deep house, French touch), pop (le style actuel).
- **Par ambiance** : tempo, swing, une ou plusieurs grilles d'accords (accords enrichis : septièmes, neuvièmes),
  **10 boucles par instrument**, un jeu de sons (kit de batterie, basse, claviers…), une texture éventuelle
  (craquement de vinyle en lo-fi).
- **Instruments selon le style** : un robot peut changer d'instrument (platines ou pad de samples pour Pogo en rap
  et lo-fi, piano électrique ou synthé pour Pixel, basse 808 pour Brutus…), avec ses modèles 3D et ses gestes.
- **Plus d'harmonie** : grilles propres à chaque ambiance, voicings plus riches, lignes de basse qui relient les
  accords (notes de passage), mélodies proposées dans la gamme du style.
- **Premier lot** : hip-hop boom bap, funk années 70, lo-fi chill (complets, pour valider la structure), puis un style
  à la fois au rythme de la bibliothèque sonore.

*Réalisé (étape 1)* : pastille « Style » au-dessus des instruments et panneau de choix (Pop · Néon, Hip-hop · Boom bap,
Funk · Années 70, Lo-fi · Chill ; les autres styles affichés « Bientôt »). Chaque ambiance a son fichier de 50 boucles
(`src/data/ambiances/`), son tempo (90 / 108 / 76 BPM), son swing, sa grille d'accords enrichis (Am9, Fmaj9, Dm9…), ses
sons (batterie poussiéreuse ou feutrée, basse ronde, guitare étouffée, Rhodes, clavinet) et sa couleur sonore
(filtre, craquement de vinyle, bande qui pleure : `src/audio/couleur.ts`). Changer de style garde les musiciens sur scène
et leur donne la boucle de même rang ; le morceau et la vidéo suivent le tempo du style.
*Réalisé (étape 2)* : les robots changent d'instrument avec le style (`src/director/materiel.ts`, réglé par
ambiance dans `styles.json`). Boom bap : Pogo aux platines (il scratche sur la caisse claire, coupe au crossfader sur
le charleston, écoute au casque). Lo-fi : Pogo au pad de samples (grosse caisse et caisse claire à gauche, charleston
à droite, le pad frappé s'allume). Pixel joue sur un piano électrique ou un clavinet quand la boucle en a le son ;
Mellow prend un micro vintage en funk. Au changement, le musicien fait un petit saut et le nouvel instrument sort
de terre. Le panneau des styles annonce qui change d'instrument.
*Réalisé (étape 3, rap)* : ambiance **Rap · Trap** (140 BPM, sans swing, grille sombre Am – Fmaj7 – Dm – E,
50 boucles `rt-`). Basse 808 enregistrée, transposée note par note et monophonique, qui glisse à l'octave et revient
(symboles `^` et `_` des lignes de basse) ; kit trap sec avec roulements de charleston (`r` : deux frappes dans la
double-croche, `t` : triolet) ; ad-libs du rappeur (« ayy », « yeah », « hold up »… : ligne `adlibs` des boucles de
chant). Sur scène : Pogo aux platines, Brutus à une boîte à rythmes 808 (il frappe la touche du pas de chaque note,
le pas en cours défile en lumière, la molette tourne sur les glissés), Mellow rappe micro à la main (micro contre la
bouche pendant les phrases, petit coup de la main libre sur chaque syllabe, bras levé sur chaque ad-lib).
*Réalisé (étape 4, soul)* : ambiance **Soul · Années 60** (92 BPM, léger swing, grille Cmaj7 – Am7 – Dm7 – G7,
50 boucles `so-`). Trompette enregistrée (notes piquées pour les coups de cuivres, notes tenues avec vibrato pour les
phrases longues : son « cuivres » de la guitare) et orgue à tirettes de synthèse avec cabine tournante (vibrato et
trémolo : son « orgue » du clavier). Sur scène : Nébule joue de la trompette (de trois quarts, instrument à la bouche
sur les notes et baissé dans les silences, pistons qui s'enfoncent, pavillon relevé sur les notes tenues), Pixel passe
à un orgue en bois dont le haut-parleur tourne plus vite quand la musique s'anime, Mellow chante au micro vintage.
*Réalisé (étape 5, house)* : ambiance **House · Club** (124 BPM, droit, grille Am9 – Dm9 – Fmaj9 – G6, 50 boucles
`ho-`). Kit TR-909 enregistré avec charleston ouvert sur les contretemps (symbole `h` des motifs ; le charleston
fermé suivant le coupe), basse synthé enregistrée (son « synthe »), synthé analogique de Pixel (dents de scie
désaccordées, filtre résonant, chorus : son « synthe » du clavier) ; une boucle peut avoir un **balayage**
(`"balayage": true`) : le filtre s'ouvre de mesure en mesure. Quelques boucles gardent un piano house. Sur scène :
Pogo mixe aux platines, Pixel passe à un synthé noir (potentiomètres, écran, module latéral) et tourne le gros
bouton du filtre de la main gauche pendant les balayages.
*Réalisé (étape 6, blues)* : ambiance **Blues · Chicago** (88 BPM, grille A7 – D7 – A7 – E7, 50 boucles `bl-`).
Shuffle en triolets : le swing porte sur les croches (`"swingCroches": true` dans `styles.json`). Basse boogie
(nouveau symbole `6`, la sixte), notes bleues tirées à la guitare (symbole `b` des arpèges : la tierce mineure
qui monte jusqu'à la tierce majeure, sur les vrais sons comme en synthèse), piano boogie-woogie, orgue et piano
électrique. Harmonica de synthèse (anche, mains en coupe, souffle) sur les boucles de chant `"harmonica": true`,
avec notes tirées (`A4~`). Pas de nouveaux enregistrements : aucun pack disponible ne contient d'harmonica.
Sur scène : Pogo retrouve sa batterie, Nébule pousse la corde et penche la tête sur chaque bend, Mellow chante
au micro vintage ou passe à l'harmonica (sur un support autour du cou, mains en coupe devant la bouche, la main
gauche qui s'ouvre et se ferme sur les notes longues).
*Fin de la phase* : on s'arrête à ces huit ambiances (pop, hip-hop, lo-fi, funk, rap, soul, house, blues).
Le R'n'B et le disco ne seront pas faits ; la ligne « Bientôt » du studio disparaît quand sa liste est vide.

### Phase 10 — Un son plus humain (en cours)
Objectif : des boucles plus lisses, plus naturelles, plus « humaines », et plus variées. Le moteur joue
aujourd'hui des partitions exactes (au pas de double-croche près, mêmes nuances à chaque tour) : c'est ce qui
sonne encore « robotique ».

*Réalisé (étape 1, audit et égalisation des niveaux)* : chaque boucle des 8 ambiances est rendue avec les vrais
sons et mesurée en volume perçu (sonie en LUFS, norme EBU R128 : silences exclus, graves extrêmes moins comptés).
Constat : basse environ 9 dB au-dessus des autres instruments (sauf en house, 3 dB en dessous), boucles de chant
écartées jusqu'à 17 dB dans un même style. Désormais, chaque boucle a son gain (`src/data/niveaux.json`), appliqué
après l'instrument (le grain des saturations ne change pas), et toutes sonnent à −20 LUFS ; les volumes de départ
des pistes sont tous à 0 dB. Rapport complet : `sons/AUDIT-NIVEAUX.md`. Après chaque ajout de sons ou de boucles :
`npm run build && npm run niveaux && npm run build` (le test audio vérifie chaque boucle à ±1 dB).
L'audit a aussi révélé que le limiteur du mixage laissait passer les attaques de batterie au-dessus de 0 dB
(crêtes jusqu'à 1,3, donc écrêtage à l'écoute et dans l'export) : il est remplacé par un vrai limiteur
(genou franc, −2 dB) suivi d'une sécurité douce ; le test audio vérifie le mélange complet de chaque style.

*Réalisé (étape 2, humanisation du rythme et des nuances)* : chaque note est jouée « comme par un musicien »
au moment où elle part (`src/audio/humain.ts`, réglages par instrument dans `src/data/humain.json`, « toucher »
de chaque ambiance dans `styles.json`) :
- placement : petit flou par note (4 à 9 ms selon l'instrument), caisse claire derrière le temps en hip-hop
  (16 ms), lo-fi (20 ms), soul et blues ; jeu quasi mécanique en trap et en house (boîtes à rythmes) ;
- nuances : force qui varie autour de la partition (±8 à 10 %), charleston accentué sur les temps, ampleur
  générale qui change d'un tour de boucle à l'autre ;
- notes fantômes : caisse claire très douce sur quelques doubles-croches libres, présentes ou non selon le tour
  (45 % en funk, 30 % en hip-hop et soul, 25 % en blues, 20 % en lo-fi) ;
- accords : guitare grattée vers le bas sur les temps, vers le haut entre deux (cordes aiguës d'abord, plus
  douces en bas) ; accords de piano légèrement roulés, note du dessus mise en avant.
Le hasard est reproductible (il dépend de la boucle, de la note et du tour) : deux tours diffèrent, mais
l'écoute, l'export et les tests entendent la même chose. Les robots restent calés sur la grille.

*Réalisé (étape 3, fluidité)* : les notes s'enchaînent comme sous les doigts ou dans le souffle d'un musicien
(`lier()` dans `src/audio/motifs.ts`, `jeuLie()` dans `src/audio/instruments.ts`) :
- legato : dans une ligne d'une note à la fois (basse, mélodie, harmonica), une note suivie immédiatement d'une
  autre de hauteur différente lui est liée. La basse déborde de 40 ms sur la suivante (plus de trou entre deux
  notes : le niveau à la jonction passe de 22 % à 97 % du niveau de la note en lo-fi) ; la voix et l'harmonica
  changent de note sans réattaque (sur « la », la consonne est rejouée). Une note répétée reste rejouée ;
- arpèges : au piano et à la guitare claire, chaque note d'un arpège sonne jusqu'à la fin de la mesure au lieu
  d'être coupée (les sons courts — étouffé, funk, cuivres, orgue, clavinet, synthé — gardent leur durée) ;
- timbre selon la nuance : une note douce est plus sombre, une forte plus brillante (basse, voix).
Liste des sons à enregistrer pour remplacer les derniers sons de synthèse : `sons/A-ENREGISTRER.md`.

*Abandonné* : les « humeurs » (une même ambiance jouée plus joyeuse, plus sombre…) changeaient trop peu le
son. La variété viendra de nouvelles boucles, rangées en sous-catégories de chaque style.

*À venir* :
- **Chant enregistré** : la mélodie chantée est encore une voix de synthèse (voir `sons/A-ENREGISTRER.md`).

### Phase 11 — Sous-catégories de styles (en cours)
Objectif : plus de variété par de **nouvelles boucles**. Chaque style se décline en sous-catégories (ambiances),
chacune avec ses 50 boucles, sa grille, son tempo, ses sons et son toucher. On choisit le style, puis la
sous-catégorie. Pilote : le Blues (Chicago, blues-rock, roots, nu-blues, modern blues), une sous-catégorie à la fois.

*Réalisé (étape 1, Blues · Blues-rock)* : 116 BPM, rythme droit (pas de shuffle), grille d'accords de puissance
A5 – C5 – D5 – E5 (fondamentale et quinte, sans tierce : le son du rock), 50 boucles `br-` (fichier
`src/data/ambiances/blues-rock.json`). Nouveau son de guitare **« sature »** : les mêmes cordes enregistrées
poussées dans une forte distorsion, graves nettoyés avant, « baffle » d'ampli après. Orgue par défaut aux claviers,
basse au médiator en croches, galops et riffs, batterie rock (quatre temps, galop, demi-tempo, arrêts),
chant et harmonica en gamme blues. Gains mesurés pour ces seules boucles : `npm run niveaux -- --ambiance=blues-rock`.

*Réalisé (étape 2, Blues · Roots)* : blues rural, acoustique. 78 BPM en shuffle, grille A7 – A7 – D7 – E7,
50 boucles `ro-` (`src/data/ambiances/blues-roots.json`). Nouveau son de guitare **« acoustique »** (cordes
enregistrées sans chorus, grave électrique retiré, aigus des cordes métal relevés, petite pièce, résonance plus
longue) et **glissé au bottleneck** (symbole `g` des arpèges : la fondamentale aiguë atteinte en glissant depuis
3 demi-tons plus bas, plus lentement qu'un bend ; la main de Nébule glisse le long du manche). Contrebasse,
batterie feutrée (pied qui tape, balais, « valise »), piano bastringue, harmonica et chant ; son de vieux disque
(vinyle, aigus adoucis).

*Réalisé (étape 3, Blues · Nu-blues)* : le blues sur un beat hip-hop. 92 BPM, swing sur les doubles-croches,
grille de blues mineur Am7 – Dm7 – Am7 – E7, 50 boucles `nb-` (`src/data/ambiances/blues-nu.json`). Batterie du
kit boom bap (Pogo au pad de samples), basse 808 qui glisse (Brutus à la boîte à rythmes), piano électrique,
nappe de synthé. Nouveau son de guitare **« tremolo »** : guitare claire dans le trémolo d'un ampli vintage (le
volume ondule 5,5 fois par seconde) et une réverbération à ressort ; glissés au bottleneck. Grain de vinyle et
de cassette léger, comme un vieux disque de blues échantillonné.
Économie de calcul : les sons de guitare propres à une sous-catégorie (saturé, acoustique, trémolo) ne sont
construits que la première fois qu'une boucle les joue, et leurs réverbérations sont des convolutions natives
(au repos pendant les silences) au lieu de Freeverb, dont les filtres tournent sans arrêt : chaque Freeverb de
plus ralentissait l'horloge audio, ce qui ferait craquer le son sur un téléphone.

*Réalisé (étape 4, Blues · Modern blues)* : le blues d'aujourd'hui, propre et soul. 96 BPM, à peine balancé,
grille soul A9 – D9 – F#m7 – E9, 50 boucles `mb-` (`src/data/ambiances/blues-moderne.json`). Nouveau son de
guitare **« brillant »** : guitare claire compressée, à peine poussée, aigus de Stratocaster relevés, écho discret
et un peu de salle. Kit acoustique avec notes fantômes, basse au médiator, piano électrique et orgue, chant
soul et harmonica. Note bleue corrigée sur les accords mineurs : la tierce mineure est tirée d'un ton (la tierce
majeure sonnerait faux).

*Le Blues compte désormais cinq sous-catégories* (Chicago, Blues-rock, Roots, Nu-blues, Modern blues : 250 boucles).

---

## 5. Les sons (à préparer en parallèle)

Format attendu pour chaque boucle : **WAV ou MP3 de bonne qualité, 100 BPM, 4 mesures exactes, tonalité commune, bouclage sans coupure**.

Sources possibles :
- **Bibliothèques gratuites** : par exemple Freesound, en filtrant sur la licence **CC0** (libre, sans attribution) pour éviter tout problème quand les clips sont publiés. Les autres licences demandent une attribution ou interdisent l'usage commercial.
- **Génération IA** : possible, mais il faut vérifier les conditions de l'outil utilisé. Les offres gratuites n'autorisent souvent pas l'usage commercial.
- **Boucles composées en code** (Tone.js) : utiles pour le prototype, à remplacer ensuite.

*Réalisé (bibliothèque sonore, premier lot)* : plutôt que des boucles enregistrées, le moteur rejoue les partitions
avec de **vraies notes isolées** (CC0, Freesound) : batterie acoustique, basse au médiator, guitare, piano droit.
Les packs complets sont gardés dans une release GitHub en brouillon (`sons-bruts-1`) ; les sons retenus, en qualité
d'origine, sont dans `sons/` (avec `credits.md` et un `LISEZMOI.md` par instrument : utilisé, réserve, écarté), et
leur version légère (≈ 1 Mo de MP3) dans `public/sons/`. Préparation : `scripts/preparer-sons.py`. Chargement en
arrière-plan (`src/audio/echantillons.ts`) ; le synthé joue en attendant, au même volume. Le chant reste synthétisé
tant qu'aucun pack de voix n'est disponible.

*Réalisé (deuxième lot, release `sons-bruts-2`)* : 36 packs analysés (tous CC0). Retenus et intégrés : un kit
boom bap et un kit lo-fi (sons « vinyle », charleston old school), des scratchs (joués aux mesures 2 et 4 des
boucles boom bap, quand Pogo scratche), une contrebasse (son « ronde » du boom bap et du lo-fi), une Stratocaster
funk claire et étouffée ; puis pour le rap, un kit trap (909, claps et charlestons très courts), une basse 808
(hauteur mesurée, stable sur 8 s) et huit ad-libs de voix. En réserve pour les prochains styles : TR-909 et
CR-5000 (house, disco), percussions (funk, soul), trompette (cuivres), autres interjections de voix.
Préparation : `scripts/preparer-sons-2.py`.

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

### Modèles 3D importés (Tripo) — premier test
Objectif : remplacer les robots construits en code par des modèles GLB riggés (Tripo, squelette Mixamo), en gardant
tous les gestes existants.

*Réalisé (Nébule et sa guitare)* : `public/models/robots/nebule.glb` et `public/models/instruments/guitare.glb`
(compressés : textures 2048 / 1024 px en WebP, maillage meshopt ; 42 Mo → 2,7 Mo). Le robot en code reste monté
mais invisible : le metteur en scène anime toujours ses pivots, et `src/characters/modeles.tsx` les recopie à
chaque image sur le squelette du modèle (tête, bras ; les mains visent les mêmes points, coude recalculé avec les
longueurs du modèle). La guitare importée est recalée sur la guitare dessinée en code. Pendant le téléchargement,
le robot en code s'affiche. `?modeles=code` dans l'adresse remet les robots en code pour comparer.
*Réalisé (ajustement de la prise)* : la guitare est avancée d'après l'épaisseur mesurée du ventre du modèle et son
manche est calé à la hauteur de celui dessiné en code ; mains orientées (main gauche sous le manche, doigts sur
la touche ; main droite au-dessus des cordes) et doigts repliés. Les bras du modèle, trop courts pour atteindre une
guitare devant son ventre (30 cm d'épaisseur), sont allongés de 25 % (portée du robot en code) : bras pliés
naturellement, sans épaules avancées ni coude forcé (qui déformaient les manches et faisaient entrer le coude dans
la guitare).
*À faire* : yeux animés sur l'écran du modèle (clignements, expressions), doigts, sangle de guitare, puis les
quatre autres robots et les instruments au fur et à mesure.

### Nouvelle identité : figurines et studio clair
Les robots laissent la place à six figurines aux formes lisses (lunettes noires, style « vinyl toy »), plus
simples à modéliser dans Tripo. Nouveaux noms :
  - **Rico** (ex-Nébule) — guitare — moustache, chemise rouille.
  - **Bruno** (ex-Brutus) — basse — barbe, bonnet noir.
  - **Teddy** (ex-Pixel) — claviers — chemise blanche, cravate.
  - **Tito** (ex-Pogo) — batterie — chemise verte.
  - **Nola** (ex-Mellow) — chant — afro, robe beige, créoles dorées.
  - **Sonny** (nouveau) — trompette — cheveux gris, débardeur. Il ne monte sur scène que lorsque la piste de
    guitare joue une boucle de cuivres : il prend alors la place de Rico, qui sort (et inversement).

*Réalisé* : renommage partout (noms affichés et identifiants), Sonny ajouté,
studio clair d'après l'affiche : fond et sol beiges, scène ronde, deux gradins en arc et un mur courbe au fond,
tubes lumineux verticaux dont la couleur reste au choix. Le reflet du sol est coupé (fantômes sur le sol clair).
Rico garde provisoirement l'ancien modèle importé `nebule.glb`.
*Réalisé (Rico)* : première figurine importée, `public/models/robots/rico.glb` (HD Tripo de 5 M triangles allégé à
50 000 avec le relief du HD recuit dans une carte 4096, rig Mixamo de Tripo, textures 2048 / 1024 en WebP,
meshopt : 1,2 Mo). Il remplace l'ancien robot Nébule importé ; il joue encore la guitare rouge de Nébule en
attendant la guitare crème.
*Réalisé (Sonny)* : `public/models/robots/sonny.glb`, même préparation (1,3 Mo). Il tient la trompette dessinée en
code, à la bouche sur les notes et baissée dans les silences.
*Réalisé (Teddy)* : `public/models/robots/teddy.glb` (1,1 Mo), aux claviers dessinés en code ; la caisse du piano
de scène passe du violet au noir, comme sur l'affiche.
*Réalisé (Bruno)* : `public/models/robots/bruno.glb` (1,2 Mo). Il joue encore la basse jaune dessinée en code,
en attendant la basse sunburst de Tripo (la main gauche tient le manche par-dessous, à revoir avec la vraie basse).
*Réalisé (Tito)* : `public/models/robots/tito.glb` (1,1 Mo), à la batterie dessinée en code ; ses baguettes,
faites pour le robot, paraissent petites dans ses grosses mains.
*Réalisé (Nola)* : `public/models/robots/nola.glb` (1,5 Mo), au pied de micro dessiné en code ; la robe suit
les jambes sans se déformer. Les six figurines sont en place.
*Réalisé (guitare)* : nouvelle guitare Tripo (HD de 5 M triangles allégé à 80 000 pour garder cordes et frettes,
relief recuit, 1,4 Mo). Elle était générée penchée : elle est couchée à l'horizontale (axe principal du maillage)
avant d'être calée sur la guitare en code.
*Réalisé (trompette)* : trompette Tripo de Sonny (HD allégé à 60 000 triangles, relief recuit, 0,9 Mo),
embouchure calée sur la trompette en code et agrandie de 60 % ; la trompette en code reste en secours pendant le chargement.
*Réalisé (batterie)* : batterie Tripo de Tito (HD allégé à 100 000 triangles, relief recuit, 1,9 Mo), inversée
gauche-droite (caisse claire et crash à sa droite) et agrandie de 1,8 pour ses bras de figurine ; les points de frappe
sont mesurés sur le modèle (`KIT_MODELE`), la main gauche frappe le tom basse.
*Réalisé (piano)* : clavier sur pieds Tripo de Teddy (HD allégé à 80 000 triangles, relief recuit, 1,2 Mo), tourné
d'un demi-tour et agrandi pour que ses touches tombent à la place de celles en code ; le même pour tous les sons
(piano, Rhodes, clavinet, orgue, synthé). Au synthé, le geste du filtre joue le haut du clavier.
*À faire* : modèles Tripo des six figurines et de leurs instruments (A-pose, plusieurs vues), puis intégration
un par un ; amplis sur scène.
