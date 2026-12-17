# Piano (Pixel)

## Utilisé par le site

Piano droit **VSCO 2 CE Keys – Upright Piano** (sgossner, CC0), nuance moyenne, de fa 2 à do dièse 6, une
note toutes les tierces majeures (`F2`, `A2`, `Cs3`, `F3`… `Cs6`).

Attention : dans ce pack, les noms de fichiers sont décalés d'un demi-ton (le fichier « e2 » joue un fa 2,
« c3 » un do dièse 3…). Les notes ont été mesurées une à une et renommées correctement ici.

### Orgue (`orgue/`, soul)

**Roland Jupiter-4 – Mellow organ** (modularsamples, CC0) : orgue de synthé analogique, attaque immédiate, son tenu,
ondulation lente (≈ 6,5 Hz, comme un haut-parleur tournant). Une note toutes les tierces majeures de mi 2 à do 6
(`E2`, `Gs2`, `C3`… `C6`). Le Jupiter-4 était accordé 20 cents trop bas et ses fichiers sont nommés une octave trop
haut : prises choisies d'après leur hauteur mesurée (et la plus franche des attaques), puis réaccordées. Ce n'est
pas un orgue Hammond : aucun pack n'en contient un.

### Synthé (`synthe/`, house)

**Roland JX-3P – Funkywhiner** (modularsamples, CC0) : synthé analogique brillant, attaque nette, son tenu ; le
filtre du site le ferme et l'ouvre encore (balayages des boucles house). Une note toutes les tierces majeures de mi 2
à mi 5 ; fichiers nommés une octave trop haut, eux aussi.

Orgue et synthé ne durent que 1,4 s par note : leur partie tenue boucle aussi longtemps que l'accord dure
(`scripts/preparer-sons-3.py`, `src/audio/tenues.ts`). Ils arrivent juste après les autres sons : le synthé de
secours joue en attendant.

Le **Rhodes** et le **clavinet** restent synthétisés.

## Réserve (dans la release sons-bruts-3)

- **Roland Jupiter-4** (modularsamples) : « roger piano » (piano électrique de synthé, attaque franche puis
  décroissance : candidat pour remplacer le Rhodes de synthèse), « vlad piano », « swishy piano », « shimmer »,
  « 2 × greeks » (nappes) ; toutes les notes de do 2 à do 6.
- **Roland JX-8P « under rated »**, **SH-2** « funky » et « the big R », **Korg Mono/Poly** « no rest »,
  **Yamaha CS-30L** (« small funky », « space bass », « toy piano »), **Arturia MicroBrute** « micro piano »,
  **Roland HS-80** « wide open », **Fender Chroma Polaris** (« zero gravitas », « storm drum ») : synthés analogiques
  note par note (modularsamples).
- **Korg Z1 long organ** (modularsamples) : nappe d'orgue à attaque lente (≈ 3 s).
- **VSCO 2 CE Keys – Organ loud / quiet** (sgossner) : orgue à tuyaux (église), une note toutes les tierces mineures,
  claviers et pédalier.
- **Harmonium** (cabled_mess) : orgue à anches, notes de do 2 à ré 5 (souffle lent, ≈ 1 s).
- **Piano upright living room** et **Piano UK detuned** (sadiquecat) : pianos droits (le second désaccordé, pour le
  lo-fi).
- **VSCO 2 CE – Glockenspiel**, **Marimba** (sgossner), **Crystal glass-like bell samples** (bassimat) : percussions
  à hauteur.

## Réserve (dans la release sons-bruts-2)

- **Broken Yamaha e-piano sounds** (kevinklang) : piano électrique, orgue, nappes, mais seulement quelques do
  par octave : trop peu de notes pour remplacer le Rhodes de synthèse sans le déformer.
- **Analog piano** (tarane468) : do et sol de chaque octave.
- **Piano chords** (blakengouda) : accords majeurs et mineurs entiers.
- **The long play jazz cuts** (janbuilderr) : piano électrique, vibraphone, piano jazz (accords et phrases).
- **Lofi piano loops** (holizna), **Smooth keys pack** : boucles de piano lo-fi (modèles d'accords et de groove).
- **VSCO 2 CE trompette** (sgossner) : staccato, tenue, vibrato, sur 3 octaves : idéale pour des cuivres
  funk ou soul (un futur instrument).

## Réserve (dans la release sons-bruts-1)

- Les nuances douce (dyn1) et forte (dyn3) du même piano, et les notes extrêmes (la 0 à do 8).
