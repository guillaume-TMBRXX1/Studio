# Préparation des sons retenus (à relancer si on change de sélection).
# Usage : python3 scripts/preparer-sons.py <dossier des packs dézippés> <racine du dépôt>
# Pour chaque son : détection du début, coupe, fondu de fin, volume homogène, puis export FLAC (archive,
# sons/) et MP3 mono 96 kb/s (site, public/sons/), et écriture de src/data/echantillons.json.
# Nécessite : numpy, soundfile, ffmpeg (avec libmp3lame).
import sys, os, json, subprocess, numpy as np, soundfile as sf
BRUTS, DEPOT = sys.argv[1], sys.argv[2]
NOMS = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
def nom(m): return NOMS[m % 12] + str(m // 12 - 1)
def fic(nomnote): return nomnote.replace('#', 's')

def trouver(pack, contient):
    d = os.path.join(BRUTS, pack)
    r = [f for f in os.listdir(d) if contient in f]
    assert len(r) == 1, (pack, contient, r)
    return os.path.join(d, r[0])

def traiter(src, archive, web, duree, fondu, cible_db, mode):
    y, sr = sf.read(src, always_2d=True)
    mono = y.mean(axis=1)
    pic = np.max(np.abs(mono))
    i0 = int(np.nonzero(np.abs(mono) > pic * 0.02)[0][0])
    i0 = max(0, i0 - int(0.002 * sr))
    n = min(len(mono) - i0, int(duree * sr))
    seg = y[i0:i0 + n].copy()
    nf = min(n, int(fondu * sr))
    courbe = np.cos(np.linspace(0, np.pi / 2, nf)) ** 2
    seg[n - nf:] *= courbe[:, None]
    m = seg.mean(axis=1)
    if mode == 'pic':
        g = 10 ** (cible_db / 20) / np.max(np.abs(m))
    else:  # niveau efficace sur les 400 premières ms : toutes les notes au même volume perçu
        r = np.sqrt(np.mean(m[: int(0.4 * sr)] ** 2))
        g = 10 ** (cible_db / 20) / r
    g = min(g, 0.97 / np.max(np.abs(seg)))
    seg *= g
    os.makedirs(os.path.dirname(archive), exist_ok=True)
    os.makedirs(os.path.dirname(web), exist_ok=True)
    sf.write(archive, seg, sr, format='FLAC', subtype='PCM_24' if sf.info(src).subtype in ('PCM_24', 'PCM_32', 'FLOAT') else 'PCM_16')
    tmp = web + '.wav'
    sf.write(tmp, seg.mean(axis=1), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', web], check=True)
    os.remove(tmp)
    return round(n / sr, 2)

manif = {}
credits = []
def ajouter(inst, cle, pack, contient, **opts):
    src = trouver(pack, contient)
    base = os.path.basename(src)
    nomf = fic(cle)
    archive = os.path.join(DEPOT, 'sons', opts.pop('dossier'), nomf + '.flac')
    web = os.path.join(DEPOT, 'public', 'sons', inst, nomf + '.mp3')
    d = traiter(src, archive, web, **opts)
    credits.append((inst, nomf, pack, base))
    return f'{inst}/{nomf}.mp3'

# Batterie : kit acoustique « Fractanimal » (johnnydekk), cohérent (même batterie, même pièce).
FR = '32722__johnnydekk__fractanimal_acoustic_drum_kit_one_shots'
bat = {'kick': [], 'snare': [], 'hihat': []}
for i, k in enumerate(['kick_6.', 'kick_8.']):
    bat['kick'].append(ajouter('batterie', f'kick-{i+1}', FR, k, dossier='1-batterie', duree=0.7, fondu=0.25, cible_db=-1, mode='pic'))
for i, k in enumerate(['snare_1.', 'snare_2.']):
    bat['snare'].append(ajouter('batterie', f'snare-{i+1}', FR, k, dossier='1-batterie', duree=0.45, fondu=0.15, cible_db=-1, mode='pic'))
for i, k in enumerate(['high_hat_1.', 'high_hat_3.']):
    bat['hihat'].append(ajouter('batterie', f'hihat-{i+1}', FR, k, dossier='1-batterie', duree=0.22, fondu=0.1, cible_db=-1, mode='pic'))
manif['batterie'] = bat

# Basse : vraie basse au médiator (ixwolf), une note sur deux (Tone transpose d'un demi-ton entre deux).
IX = '44244__ixwolf__picked-riff-on-real-bass-guitar'
manif['basse'] = {}
for m, c in [(28, 'e1_'), (30, 'fs1_'), (32, 'gs1_'), (34, 'as1_'), (36, 'c2_'), (38, 'd2_'), (40, 'e2_')]:
    manif['basse'][nom(m)] = ajouter('basse', nom(m), IX, '__' + c, dossier='2-basse', duree=2.2, fondu=0.5, cible_db=-14, mode='rms')

# Guitare : notes sur la corde de La (josefpres), une sur deux.
JP = '38027__josefpres__guitar-tones-001-string-a'
manif['guitare'] = {}
NOMS_JP = {53: 'f3', 55: 'g3', 57: 'a3', 59: 'b3', 61: 'cis4', 63: 'dis4', 65: 'f4', 67: 'g4'}
for m, c in NOMS_JP.items():
    manif['guitare'][nom(m)] = ajouter('guitare', nom(m), JP, f'-tone-{c}.', dossier='3-guitare', duree=2.6, fondu=0.8, cible_db=-16, mode='rms')

# Piano : piano droit VSCO 2 CE (sgossner), nuance moyenne (dyn2).
# Attention : les noms de fichiers sont décalés d'un demi-ton ; la note réelle a été mesurée.
VS = '21055__sgossner__vsco-2-ce-keys-upright-piano'
manif['piano'] = {}
for m, c in [(41, 'e2'), (45, 'a2'), (49, 'c3'), (53, 'e3'), (57, 'a3'), (61, 'c4'), (65, 'e4'), (69, 'a4'), (73, 'c5'), (77, 'e5'), (81, 'a5'), (85, 'c6')]:
    manif['piano'][nom(m)] = ajouter('piano', nom(m), VS, f'-{c}-player_dyn2', dossier='4-piano', duree=3.2, fondu=1.0, cible_db=-18, mode='rms')

# Mise à jour de la liste : le kit acoustique est le kit « naturel » ; les sons des autres lots
# (scripts/preparer-sons-2.py) sont conservés.
chemin = os.path.join(DEPOT, 'src', 'data', 'echantillons.json')
liste = json.load(open(chemin)) if os.path.exists(chemin) else {'batterie': {}}
liste['batterie']['naturel'] = manif.pop('batterie')
liste.update(manif)
json.dump(liste, open(chemin, 'w'), indent=2, ensure_ascii=False)
# Liste des sons retenus (pour sons/credits.md).
json.dump(credits, open(os.path.join(BRUTS, '..', 'credits.json'), 'w'), indent=1)
print('ok', len(credits))
