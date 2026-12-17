# Sons à trouver ou enregistrer (par priorité)

Ces sons sont encore **synthétisés** : ce sont eux qui donnent l'impression « robotique ». Chaque ligne dit
ce qui manque, combien de boucles en profitent, et le format idéal. Les règles générales (licence, format,
envoi en release brouillon) sont dans `LISEZMOI.md`.

## 1. Chant — la priorité (≈ 75 boucles sur 110 encore synthétisées)

Fait (sons-bruts-3) : la syllabe **« ou »** est chantée par une vraie voix (owstu, 23 boucles). Les syllabes « ah »,
« la » et « da » restent une voix de synthèse (onde en dents de scie filtrée en voyelles) ; les ad-libs du rap sont
de vrais enregistrements. Ce qui manque : des voyelles **ouvertes** et des syllabes, idéalement par la même chanteuse
(owstu a publié d'autres packs sur Freesound).

- **Une seule chanteuse ou un seul chanteur** pour tout le jeu de notes (sinon la voix change de personne
  d'une note à l'autre).
- **Voyelles tenues**, 2 à 3 secondes chacune, sans vibrato exagéré : « ah », « ou », « oh », « i ».
- **Syllabes** : « la », « na », « da », « mm » (bouche fermée), « yeah », « oh oh ».
- **Hauteurs** : une note sur deux ou sur trois entre la2 et la4 (A3 à A5 pour une voix aiguë ; A2 à A4 pour
  une voix grave). Le moteur transpose les notes intermédiaires.
- **Deux intensités** par note : douce et forte (la voix change de couleur, pas seulement de volume).
- Bonus : **respirations**, attaques glissées (la note part un peu en dessous), fins de phrase qui retombent.

## 2. Claviers (≈ 45 boucles)

| Son | Style où il est par défaut | Boucles | Ce qu'il faut |
|---|---|---|---|
| Rhodes (piano électrique) | lo-fi, et quelques boucles ailleurs | 19 | notes isolées, 2 intensités, de do2 à do6 |
| Orgue (type Hammond) | soul, blues-rock, quelques boucles du blues Chicago | 15 | fait avec un orgue de synthé analogique (Jupiter-4) ; un vrai Hammond, avec et sans Leslie, serait encore mieux |
| Clavinet | funk | 5 | notes courtes et percussives, 2 intensités |
| Synthé (pads, accords) | house | 7 | fait (Roland JX-3P) |

Une note toutes les tierces (ou tous les tons) suffit. Laisser la note sonner jusqu'au bout (la fin est
coupée à la longueur voulue).

## 3. Harmonica (4 boucles, blues)

Les deux packs de sons-bruts-3 ne suffisent pas : six notes trop aiguës d'un côté, des harmonicas de toutes les
tonalités (surtout des accords) de l'autre.

- Harmonica diatonique en la (ou en ré), notes isolées soufflées et aspirées.
- **Notes tirées** (bends) d'un demi-ton et d'un ton, enregistrées séparément.
- Quelques effets : « train » (notes répétées rapides), trémolo à la main.

## 4. Plus de prises pour ce qui est déjà réel

Le jeu humain (forces et placements variés) est d'autant plus crédible qu'il y a de prises différentes :

- **Batterie** : aujourd'hui 2 prises par fût. Idéal : 4 à 6 prises par fût, à **3 forces** (douce, moyenne,
  forte) — surtout caisse claire (avec notes fantômes très douces), charleston (fermé, entrouvert, ouvert)
  et grosse caisse. Pareil pour les kits boom bap, lo-fi, trap et house.
- **Basse, guitare, piano** : une prise tous les 2 à 4 demi-tons aujourd'hui ; idéal : **chaque note**, ou au
  moins 2 intensités par note. Pour la guitare, chaque note existe désormais dans la release sons-bruts-3 (cordes
  de la, ré, sol et si de josefpres) : le site n'en charge qu'une sur deux, pour rester léger. Pour la guitare : quelques **accords grattés** (vers le bas et vers le haut)
  et des glissés.
- **Bruits de jeu** (optionnel, très « humain ») : frottements de cordes, glissés de doigts sur la basse,
  respirations du chanteur, baguettes qui se touchent.

## 5. Sous-catégories du Blues

| Sous-catégorie | Ce qui la rendrait plus vraie |
|---|---|
| Blues-rock (fait) | **guitare saturée** enregistrée à travers un ampli (accords de puissance à 2 notes et notes isolées, avec et sans étouffé de la paume), aujourd'hui simulée par une distorsion sur la guitare claire |
| Roots (fait) | **guitare acoustique** (accords grattés, notes isolées) et **guitare slide** (glissés au bottleneck d'1 à 3 demi-tons) : aujourd'hui imitées à partir de la guitare électrique claire. La contrebasse est déjà enregistrée |
| Nu-blues (fait) | les kits actuels suffisent (boom bap, 808) ; une guitare enregistrée **à travers un ampli à trémolo** (notes isolées et accords tenus) et des **phrases de chant blues a cappella** (à échantillonner, comme les vieux disques) le rendraient plus vrai |
| Modern blues (fait) | une **guitare claire enregistrée note par note avec sustain** (type Stratocaster, 2–3 s par note : les prises « funk » actuelles ne durent que 0,4 s), le **Rhodes** (voir plus haut) et des **chœurs** |

## Après chaque ajout

Les sons sont préparés (coupe, volume, MP3 léger), puis les niveaux remesurés :
`npm run build && npm run niveaux && npm run build`.
