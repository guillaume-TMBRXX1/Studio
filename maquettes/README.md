# Maquettes visuelles — STUDIO

Maquettes statiques pour valider la direction artistique, avant la phase 1. Pas de son, pas de logique : uniquement du visuel.
Tout est construit en code (React Three Fiber + drei), aucun modèle 3D externe.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5173
```

Routes : `/personnages`, `/accueil`, `/studio-vide`, `/studio-complet`, `/clip/1` à `/clip/4`, `/partage`.

## Captures d'écran

```bash
npm run build && npm run captures   # écrit les PNG dans captures/
```

## Organisation

- `src/three/Personnages.tsx` : les 5 musiciens (galet, goutte, cube arrondi, arche, silhouette fine).
- `src/three/Instruments.tsx` : batterie, guitare, basse, clavier, micro suspendu (ton sur ton).
- `src/three/Studio.tsx` : fond infini, reflet au sol, lumière douce, ombres de contact.
- `src/three/Groupe.tsx` : placement du groupe en demi-cercle.
- `src/pages/` : un fichier par écran.
