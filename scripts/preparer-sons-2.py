# Préparation du deuxième lot de sons (release « sons-bruts-2 »), à relancer si on change de sélection.
# Usage : python3 scripts/preparer-sons-2.py <dossier des packs dézippés> <racine du dépôt>
# Même traitement que le premier lot (scripts/preparer-sons.py) : détection du début, coupe, fondu de fin,
# volume homogène, export FLAC (archive, sons/) et MP3 mono 96 kb/s (site, public/sons/). Complète
# src/data/echantillons.json sans toucher aux sons du premier lot.
# Nécessite : numpy, soundfile, ffmpeg (avec libmp3lame).
import sys, os, json, subprocess, numpy as np, soundfile as sf
BRUTS, DEPOT = sys.argv[1], sys.argv[2]
NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def nom(m): return NOMS[m % 12] + str(m // 12 - 1)
def fic(n): return n.replace('#', 's')

def trouver(ident):
    """Fichier d'un pack d'après son numéro Freesound (début du nom de fichier)."""
    r = []
    for racine, _, fichiers in os.walk(BRUTS):
        r += [os.path.join(racine, f) for f in fichiers if f.startswith(f'{ident}__') and f.endswith('.wav')]
    assert len(r) == 1, (ident, r)
    return r[0]

def traiter(src, archive, web, duree, fondu, cible_db, mode, debut=None):
    y, sr = sf.read(src, always_2d=True)
    if debut is not None:  # extrait d'un enregistrement plus long (scratch)
        y = y[int(debut * sr):]
    mono = y.mean(axis=1)
    pic = np.max(np.abs(mono))
    i0 = int(np.nonzero(np.abs(mono) > pic * 0.02)[0][0])
    i0 = max(0, i0 - int(0.002 * sr))
    n = min(len(mono) - i0, int(duree * sr))
    seg = y[i0:i0 + n].copy()
    nf = min(n, int(fondu * sr))
    seg[n - nf:] *= (np.cos(np.linspace(0, np.pi / 2, nf)) ** 2)[:, None]
    m = seg.mean(axis=1)
    if mode == 'pic':
        g = 10 ** (cible_db / 20) / np.max(np.abs(m))
    else:  # niveau efficace sur le début du son : toutes les notes au même volume perçu
        r = np.sqrt(np.mean(m[: int(min(0.4, duree) * sr)] ** 2))
        g = 10 ** (cible_db / 20) / r
    seg *= min(g, 0.97 / np.max(np.abs(seg)))
    os.makedirs(os.path.dirname(archive), exist_ok=True)
    os.makedirs(os.path.dirname(web), exist_ok=True)
    sf.write(archive, seg, sr, format='FLAC', subtype='PCM_24' if sf.info(src).subtype in ('PCM_24', 'PCM_32', 'FLOAT') else 'PCM_16')
    tmp = web + '.wav'
    sf.write(tmp, seg.mean(axis=1), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', web], check=True)
    os.remove(tmp)

credits = []
def ajouter(dossier, web_dossier, cle, ident, **opts):
    """Prépare un son ; renvoie son chemin pour le site (relatif à public/sons/)."""
    src = trouver(ident)
    archive = os.path.join(DEPOT, 'sons', dossier, fic(cle) + '.flac')
    web = os.path.join(DEPOT, 'public', 'sons', web_dossier, fic(cle) + '.mp3')
    traiter(src, archive, web, **opts)
    credits.append((f'{dossier}/{fic(cle)}.flac', os.path.basename(os.path.dirname(src)), os.path.basename(src), ident))
    return f'{web_dossier}/{fic(cle)}.mp3'

def kit(dossier, web, choix):
    """Kit de batterie : deux prises par voix (jouées à tour de rôle)."""
    reglages = {'kick': dict(duree=0.7, fondu=0.25), 'snare': dict(duree=0.5, fondu=0.15), 'hihat': dict(duree=0.22, fondu=0.1),
                'ouvert': dict(duree=0.55, fondu=0.25)}
    return {voix: [ajouter(dossier, web, f'{voix}-{i + 1}', ident, cible_db=-1, mode='pic', **reglages[voix]) for i, ident in enumerate(ids)]
            for voix, ids in choix.items()}

chemin_liste = os.path.join(DEPOT, 'src', 'data', 'echantillons.json')
liste = json.load(open(chemin_liste))
# Premier lot : le kit acoustique devient le kit « naturel ».
if 'kick' in liste['batterie']:
    liste['batterie'] = {'naturel': liste['batterie']}

# Boom bap : grosses caisses et caisses claires « vinyle » (alienbomb, tripjazz), charleston old school (sorinious_genious).
liste['batterie']['poussiere'] = kit('1-batterie/boom-bap', 'batterie/boom-bap', {
    'kick': [108088, 509596], 'snare': [509601, 108098], 'hihat': [561228, 561235]})
# Lo-fi : grosse caisse sourde et caisse claire de break (isaacmedina), sons de vinyle plus doux (alienbomb).
liste['batterie']['feutre'] = kit('1-batterie/lofi', 'batterie/lofi', {
    'kick': [511964, 108089], 'snare': [511965, 108100], 'hihat': [561239, 561242]})

# Scratchs (bronxio) : un geste d'environ une mesure, extrait de phrases enregistrées à 90 BPM.
SCRATCHS = [(239468, 0.70, 0.95), (239470, 1.60, 1.05), (239467, 0.0, 0.70), (239465, 1.28, 1.35)]
liste['scratch'] = []
for i, (ident, debut, duree) in enumerate(SCRATCHS):
    liste['scratch'].append(ajouter('1-batterie/scratch', 'batterie/scratch', f'scratch-{i + 1}', ident, debut=debut, duree=duree, fondu=0.12, cible_db=-3, mode='pic'))

# Contrebasse (pjcohen), une note sur deux ; les noms de fichiers ont été vérifiés par mesure de hauteur (pyin).
liste['contrebasse'] = {}
for m, ident in [(28, 383566), (30, 383685), (32, 383710), (34, 383615), (36, 383569), (38, 383575), (40, 383682), (42, 383686), (44, 383709)]:
    liste['contrebasse'][nom(m)] = ajouter('2-basse/contrebasse', 'contrebasse', nom(m), ident, duree=2.2, fondu=0.5, cible_db=-14, mode='rms')

# Guitare funk (guitarmaster) : Stratocaster claire, notes courtes, une sur deux ; et les mêmes cordes étouffées.
liste['guitareFunk'] = {}
liste['guitareEtouffee'] = {}
for m, nette, etouffee in [(55, 56125, 56126), (57, 56103, 56104), (59, 56109, 56110), (61, 56113, 56114), (63, 56117, 56118), (65, 56121, 56122), (67, 56127, 56128)]:
    liste['guitareFunk'][nom(m)] = ajouter('3-guitare/funk', 'guitare-funk', nom(m), nette, duree=0.75, fondu=0.2, cible_db=-16, mode='rms')
    liste['guitareEtouffee'][nom(m)] = ajouter('3-guitare/funk-etouffee', 'guitare-etouffee', nom(m), etouffee, duree=0.3, fondu=0.1, cible_db=-4, mode='pic')

# Rap / trap : grosses caisses 909 sèches (cat-fox_alex), claps et charlestons très courts (tripjazz),
# pour les roulements de charleston.
liste['batterie']['trap'] = kit('1-batterie/trap', 'batterie/trap', {
    'kick': [864642, 865893], 'snare': [512796, 518823], 'hihat': [512795, 518843]})

# Basse 808 (reathance) : une seule prise, do#1, hauteur parfaitement stable sur 8 s (mesurée au pyin) ;
# elle est transposée note par note (comme dans les productions trap) et glisse d'une note à l'autre.
liste['basse808'] = {'C#1': ajouter('2-basse/808', 'basse-808', 'C#1', 482068, duree=4.0, fondu=1.5, cible_db=-1, mode='pic')}

# Ad-libs du rappeur (sadiquecat, henriquedesa) : interjections courtes, lancées entre les phrases.
ADLIBS = [('ayy', 802501), ('yep', 802538), ('what', 802536), ('lets-go', 802526),
          ('hold-up', 802517), ('whoot', 802537), ('turn-it-up', 802539), ('yeah', 251753)]
liste['adlibs'] = {cle: ajouter('5-chant/adlibs', 'adlibs', cle, ident, duree=1.0, fondu=0.08, cible_db=-15, mode='rms') for cle, ident in ADLIBS}

# Soul : trompette (VSCO 2 CE, sgossner). Les noms de fichiers du pack ne disent pas la vraie note : chaque prise a
# été mesurée (pyin). Notes coupées (staccato) pour les attaques de cuivres, notes tenues avec vibrato pour le reste.
TROMPETTE = [(53, 374079, 374170), (57, 374073, 374164), (60, 374075, 374166), (63, 374077, 374168), (65, 374080, 374171),
             (67, 374082, 374173), (70, 374072, 374163), (74, 374078, 374169), (77, 374081, 374172), (81, 374074, 374165)]
liste['trompette'] = {}
liste['trompetteTenue'] = {}
for m, coupee, tenue in TROMPETTE:
    liste['trompette'][nom(m)] = ajouter('3-guitare/trompette', 'trompette', nom(m), coupee, duree=0.6, fondu=0.15, cible_db=-16, mode='rms')
    liste['trompetteTenue'][nom(m)] = ajouter('3-guitare/trompette-tenue', 'trompette-tenue', nom(m), tenue, duree=3.0, fondu=0.6, cible_db=-16, mode='rms')

# House : TR-909 (grd-music) : grosse caisse ronde, claps, charlestons fermés et ouverts (le « tss » des contretemps).
liste['batterie']['house'] = kit('1-batterie/house', 'batterie/house', {
    'kick': [414968, 414970], 'snare': [414946, 414945], 'hihat': [414966, 414967], 'ouvert': [414964, 414971]})

# Basse synthé (anillogic, NuBass « dry ») : les fichiers « d » sont des ré dièse et les « f » des fa dièse
# (hauteurs mesurées au pyin) ; l'octave 1 est instable, sauf le la 1.
BASSE_SYNTHE = [(33, 122349), (36, 122355), (39, 122360), (42, 122365), (45, 122350), (48, 122356), (51, 122361), (54, 122366)]
liste['basseSynthe'] = {nom(m): ajouter('2-basse/synthe', 'basse-synthe', nom(m), ident, duree=1.6, fondu=0.4, cible_db=-14, mode='rms')
                        for m, ident in BASSE_SYNTHE}

json.dump(liste, open(chemin_liste, 'w'), indent=2, ensure_ascii=False)
json.dump(credits, open(os.path.join(BRUTS, '..', 'credits-2.json'), 'w'), indent=1)
print('ok', len(credits))
