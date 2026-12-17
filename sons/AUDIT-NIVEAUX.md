# Audit des niveaux sonores

Volume perçu de chaque boucle (sonie intégrée en LUFS, norme EBU R128 : l'oreille compte moins les
graves extrêmes, et les silences ne comptent pas), rendue avec les vrais sons. Dans chaque case :
la **médiane** des 10 boucles, puis entre parenthèses l'**écart** entre la plus faible et la plus forte (dB).

Fichier produit par `npm run niveaux`, qui écrit aussi les gains dans `src/data/niveaux.json` (et le détail
boucle par boucle dans `sons/niveaux-mesures.json`).
À relancer après chaque ajout de sons ou de boucles.

## Boucles brutes (sans gain)

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -22.4 (6.1) | -12.0 (4.0) | -20.6 (7.0) | -23.3 (4.6) | -14.8 (4.4) |
| boom-bap | -20.1 (5.8) | -12.8 (2.3) | -21.9 (3.7) | -22.5 (4.3) | -14.7 (3.4) |
| funk-70 | -21.8 (3.2) | -13.6 (3.7) | -24.4 (9.1) | -22.7 (3.4) | -15.5 (5.2) |
| lofi-chill | -21.7 (3.3) | -12.5 (4.3) | -23.2 (7.0) | -23.4 (7.5) | -14.1 (4.4) |
| rap-trap | -22.2 (4.3) | -9.8 (4.6) | -20.8 (6.4) | -23.6 (3.9) | -16.5 (5.9) |
| soul-60 | -23.1 (8.1) | -12.4 (4.1) | -18.5 (12.2) | -22.9 (6.7) | -15.4 (5.8) |
| house-club | -22.5 (3.4) | -24.3 (4.6) | -24.4 (7.6) | -22.4 (8.4) | -15.2 (4.8) |
| blues-chicago | -23.2 (4.7) | -14.2 (4.4) | -20.8 (6.3) | -23.4 (4.4) | -13.1 (4.3) |
| blues-rock | -22.1 (6.1) | -13.6 (5.9) | -18.4 (7.9) | -23.2 (6.3) | -13.9 (3.3) |
| blues-roots | -21.6 (6.5) | -14.1 (2.5) | -19.8 (4.5) | -23.5 (3.4) | -13.7 (5.3) |
| blues-nu | -22.7 (2.8) | -9.4 (4.6) | -26.1 (7.8) | -22.9 (4.8) | -14.1 (5.8) |
| blues-moderne | -23.3 (7.2) | -14.7 (4.7) | -17.4 (9.5) | -23.2 (5.5) | -13.3 (5.4) |

## Après correction

Cible : **-20 LUFS** pour chaque boucle, quel que soit l'instrument ou le style.

| Style | Batterie | Basse | Guitare | Claviers | Chant |
|---|---|---|---|---|---|
| pop-neon | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| boom-bap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| funk-70 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| lofi-chill | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| rap-trap | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| soul-60 | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| house-club | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-chicago | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-rock | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-roots | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-nu | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |
| blues-moderne | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) | -20.0 (0.0) |

- Plus grand écart à la cible : 0.00 dB (ro-cha-05, « Train du soir »).
- Gains appliqués : de −11.3 à +9.9 dB.
