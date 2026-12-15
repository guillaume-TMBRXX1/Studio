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
| pop-neon | -22.4 (6.1) | -12.0 (4.0) | -20.6 (6.9) | -23.3 (4.6) | -15.3 (10.7) |
| boom-bap | -20.1 (5.8) | -12.8 (2.3) | -22.0 (3.6) | -22.6 (4.3) | -15.6 (14.2) |
| funk-70 | -21.8 (3.2) | -13.6 (3.7) | -24.4 (9.1) | -22.7 (3.4) | -15.5 (7.7) |
| lofi-chill | -21.7 (3.3) | -12.5 (4.3) | -23.2 (6.8) | -23.4 (7.5) | -14.8 (14.7) |
| rap-trap | -22.2 (4.3) | -9.8 (4.6) | -20.8 (6.3) | -23.6 (3.9) | -16.4 (5.8) |
| soul-60 | -23.1 (8.1) | -12.4 (4.1) | -18.5 (12.2) | -22.9 (8.4) | -15.3 (10.2) |
| house-club | -22.5 (3.4) | -24.3 (4.6) | -24.4 (7.6) | -23.2 (3.8) | -15.7 (13.3) |
| blues-chicago | -23.2 (4.7) | -14.2 (4.4) | -20.8 (6.1) | -24.3 (4.8) | -12.5 (4.3) |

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

- Plus grand écart à la cible : 0.00 dB (bat-01, « Groove du dimanche »).
- Gains appliqués : de −12.1 à +9.7 dB.

## Humeurs

Une humeur change le jeu (batterie en demi-tempo ou en doubles-croches, basse tenue ou en croches, tempo) :
chaque boucle reçoit une correction par humeur. Écart à la cible avant correction, puis après une passe
(plus grand écart, toutes boucles confondues).

| Humeur | Avant correction | Après correction |
|---|---|---|
| melancolique | 5.2 dB | 0.1 dB |
| joyeuse | 2.7 dB | 0.0 dB |
| reveuse | 10.1 dB | 0.3 dB |
| intense | 6.1 dB | 0.0 dB |
