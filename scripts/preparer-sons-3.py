# Préparation du troisième lot de sons (release « sons-bruts-3 »), à relancer si on change de sélection.
# Usage : python3 scripts/preparer-sons-3.py <dossier des packs dézippés> <racine du dépôt>
# Nécessite : numpy, scipy, soundfile, ffmpeg (avec libmp3lame).
#
# Nouveaux sons :
# - chant « ou » (owstu, une seule chanteuse), orgue (Roland Jupiter-4 « mellow organ ») et synthé de la house
#   (Roland JX-3P « funkywhiner ») : des notes TENUES. Chaque prise est réaccordée à sa hauteur exacte (la chanteuse
#   chante parfois un quart de ton à côté), puis sa partie tenue est rendue bouclable sans couture : le site la fait
#   tourner aussi longtemps que la note dure, ce qui garde des fichiers courts (1,4 s) pour des notes de toute longueur ;
# - guitare : notes aiguës (la 4 à la 5) sur la corde de si du même guitariste (josefpres), là où les boucles
#   transposaient jusqu'ici le sol 4 de plus d'une octave.
#
# Format d'une note tenue (fichier MP3) : attaque, puis une boucle de BOUCLE secondes (arrondie à un nombre entier de
# périodes de la note, pour que la phase se raccorde), puis QUEUE secondes qui recopient le début de la boucle. Le
# site boucle entre (fin − QUEUE − boucle) et (fin − QUEUE) : ces repères, comptés depuis la fin du fichier, ne
# dépendent pas des millisecondes de silence que le format MP3 ajoute au début. Mêmes valeurs dans
# src/audio/tenues.ts.
import sys, os, json, subprocess, numpy as np, soundfile as sf
from fractions import Fraction
from scipy.signal import resample_poly

BRUTS, DEPOT = sys.argv[1], sys.argv[2]
NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def nom(m): return NOMS[m % 12] + str(m // 12 - 1)
def fic(n): return n.replace('#', 's')
def hz(m): return 440 * 2 ** ((m - 69) / 12)

ATTAQUE = 0.5     # secondes gardées avant la boucle
BOUCLE = 0.8      # longueur visée de la boucle
FONDU_BOUCLE = 0.3  # fondu enchaîné qui referme la boucle
QUEUE = 0.1       # recopie du début de la boucle, après sa fin

def trouver(ident):
    """Fichier d'un pack d'après son numéro Freesound (début du nom de fichier)."""
    r = []
    for racine, _, fichiers in os.walk(BRUTS):
        r += [os.path.join(racine, f) for f in fichiers if f.startswith(f'{ident}__') and f.lower().endswith(('.wav', '.aif', '.aiff'))]
    assert len(r) == 1, (ident, r)
    return r[0]

def yin(x, sr, fmin, fmax):
    """Hauteur d'une trame (algorithme YIN) ; None si elle n'est pas périodique."""
    tmin, tmax = int(sr / fmax), int(sr / fmin)
    n = len(x) - tmax
    if n <= tmin: return None
    d = np.array([np.sum((x[:n] - x[t:t + n]) ** 2) for t in range(tmax)])
    c = d * np.arange(tmax) / np.maximum(np.cumsum(d), 1e-12)
    c[0] = 1
    idx = np.nonzero(c[tmin:] < 0.15)[0]
    if not len(idx): return None
    t = idx[0] + tmin
    while t + 1 < tmax and c[t + 1] < c[t]: t += 1
    if 0 < t < tmax - 1:
        a, b, g = c[t - 1], c[t], c[t + 1]
        t = t + (a - g) / (2 * (a - 2 * b + g) + 1e-12)
    return sr / t

def debut(mono):
    """Début de l'attaque (premier échantillon à 2 % de la crête), 2 ms avant."""
    pic = np.max(np.abs(mono))
    return int(np.nonzero(np.abs(mono) > pic * 0.02)[0][0])

def hauteur(y, sr, i0):
    """Hauteur médiane (Hz) de la partie tenue, cherchée de 50 Hz à 2 kHz (pas autour de la note attendue : YIN
    prendrait alors volontiers l'octave du dessous)."""
    m = y.mean(axis=1)
    pas = max(1, sr // 22050)
    m2, sr2 = m[::pas], sr / pas
    tr = int(0.05 * sr2)
    a = i0 // pas + int(ATTAQUE * sr2)
    hzs = []
    for k in range(a, min(len(m2) - 2 * tr, a + int(1.2 * sr2)), tr):
        f = yin(m2[k:k + 2 * tr], sr2, 50, 2000)
        if f: hzs.append(f)
    assert len(hzs) >= 4, 'hauteur introuvable'
    return float(np.median(hzs))

def montee(y, sr, i0):
    """Temps (s) pour passer de 10 % à 90 % du niveau tenu : une attaque franche est courte."""
    m = np.abs(y.mean(axis=1))
    n = int(0.01 * sr)
    env = np.sqrt(np.convolve(m ** 2, np.ones(n) / n, mode='same'))[i0::n]
    tenu = np.median(env[int(ATTAQUE * 100):int((ATTAQUE + BOUCLE) * 100)])
    a = np.nonzero(env > tenu * 0.1)[0][0]
    b = np.nonzero(env > tenu * 0.9)[0][0]
    return (b - a) * 0.01

def lire(src):
    y, sr = sf.read(src, always_2d=True)
    return y, sr

def reaccorder(y, sr, rapport):
    """Lecture plus rapide (rapport > 1) ou plus lente : la hauteur est multipliée par rapport."""
    if abs(rapport - 1) < 1e-4: return y
    f = Fraction(rapport).limit_denominator(2000)
    return np.stack([resample_poly(y[:, c], f.denominator, f.numerator) for c in range(y.shape[1])], axis=1)

def boucle_de(m):
    """Longueur de la boucle d'une note : un nombre entier de périodes, près de BOUCLE (même calcul côté site)."""
    return round(BOUCLE * hz(m)) / hz(m)

def ecrire(seg, sr, archive, web, sous_type):
    os.makedirs(os.path.dirname(archive), exist_ok=True)
    os.makedirs(os.path.dirname(web), exist_ok=True)
    sf.write(archive, seg, sr, format='FLAC', subtype=sous_type)
    tmp = web + '.wav'
    sf.write(tmp, seg.mean(axis=1), sr, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', web], check=True)
    os.remove(tmp)

def sous_type(src):
    return 'PCM_24' if sf.info(src).subtype in ('PCM_24', 'PCM_32', 'FLOAT', 'DOUBLE') else 'PCM_16'

def tenue(src, m, archive, web, cible_db):
    """Note tenue : réaccordée sur la note m, coupée juste avant l'attaque, boucle refermée sans couture."""
    y, sr = lire(src)
    i0 = debut(y.mean(axis=1))
    f = hauteur(y, sr, i0)
    ecart = 1200 * np.log2(f / hz(m))
    assert abs(ecart) < 60, f'{src} : {f:.1f} Hz pour {nom(m)}'
    y = reaccorder(y, sr, hz(m) / f)
    i0 = max(0, debut(y.mean(axis=1)) - int(0.002 * sr))
    s = i0 + int(ATTAQUE * sr)
    L = int(round(boucle_de(m) * sr))
    e = s + L
    X = int(FONDU_BOUCLE * sr)
    Q = int(QUEUE * sr)
    assert e + Q <= len(y), f'prise trop courte : {src}'
    seg = y[i0:e].copy()
    # La fin de la boucle glisse vers ce qui précède son début : en revenant au début, le son continue tel quel.
    w = np.linspace(0, 1, X)[:, None]
    seg[-X:] = seg[-X:] * (1 - w) + y[s - X:s] * w
    queue = y[s:s + Q].copy()
    queue[-int(0.02 * sr):] *= np.linspace(1, 0, int(0.02 * sr))[:, None]
    seg = np.concatenate([seg, queue])
    # Volume : niveau efficace de la partie tenue, le même pour toutes les notes.
    tenu = seg[s - i0:e - i0].mean(axis=1)
    g = 10 ** (cible_db / 20) / np.sqrt(np.mean(tenu ** 2))
    seg *= min(g, 0.97 / np.max(np.abs(seg)))
    ecrire(seg, sr, archive, web, sous_type(src))
    return ecart

def coupee(src, archive, web, duree, fondu, cible_db):
    """Note jouée puis laissée s'éteindre (guitare) : même traitement que les lots précédents."""
    y, sr = lire(src)
    mono = y.mean(axis=1)
    i0 = max(0, debut(mono) - int(0.002 * sr))
    n = min(len(mono) - i0, int(duree * sr))
    seg = y[i0:i0 + n].copy()
    nf = min(n, int(fondu * sr))
    seg[n - nf:] *= (np.cos(np.linspace(0, np.pi / 2, nf)) ** 2)[:, None]
    r = np.sqrt(np.mean(seg[: int(0.4 * sr)].mean(axis=1) ** 2))
    seg *= min(10 ** (cible_db / 20) / r, 0.97 / np.max(np.abs(seg)))
    ecrire(seg, sr, archive, web, sous_type(src))

credits = []
def chemins(dossier, web_dossier, cle):
    return (os.path.join(DEPOT, 'sons', dossier, fic(cle) + '.flac'),
            os.path.join(DEPOT, 'public', 'sons', web_dossier, fic(cle) + '.mp3'),
            f'{web_dossier}/{fic(cle)}.mp3')

def ajouter_tenue(dossier, web_dossier, m, ident, cible_db):
    src = trouver(ident)
    archive, web, rel = chemins(dossier, web_dossier, nom(m))
    ecart = tenue(src, m, archive, web, cible_db)
    credits.append((f'{dossier}/{fic(nom(m))}.flac', os.path.basename(os.path.dirname(src)), os.path.basename(src), ident))
    print(f'  {nom(m):4s} ← {ident} (réaccordée de {-ecart:+.0f} cents)')
    return rel

def meilleure(pack, m):
    """Prise d'un pack chromatique dont la hauteur mesurée est la note m (à 50 cents près) et l'attaque la plus franche."""
    dossier = next(os.path.join(BRUTS, d) for d in os.listdir(BRUTS) if d.startswith(f'{pack}__'))
    candidats = []
    for racine, _, fichiers in os.walk(dossier):
        for fch in fichiers:
            if not fch.lower().endswith(('.wav', '.aif', '.aiff')): continue
            # Les numéros MIDI des noms de fichiers sont à ±1 octave près : on ne garde que ceux qui sont plausibles.
            chemin = os.path.join(racine, fch)
            y, sr = lire(chemin)
            if len(y) < (ATTAQUE + BOUCLE + QUEUE + 0.5) * sr: continue
            i0 = debut(y.mean(axis=1))
            try: f = hauteur(y, sr, i0)
            except AssertionError: continue
            if abs(1200 * np.log2(f / hz(m))) > 50: continue
            candidats.append((montee(y, sr, i0), int(fch.split('__')[0]), f))
    assert candidats, f'aucune prise pour {nom(m)} dans {pack}'
    return min(candidats)[1]

def ajouter_coupee(dossier, web_dossier, m, ident, **opts):
    src = trouver(ident)
    archive, web, rel = chemins(dossier, web_dossier, nom(m))
    coupee(src, archive, web, **opts)
    credits.append((f'{dossier}/{fic(nom(m))}.flac', os.path.basename(os.path.dirname(src)), os.path.basename(src), ident))
    return rel

chemin_liste = os.path.join(DEPOT, 'src', 'data', 'echantillons.json')
liste = json.load(open(chemin_liste))

# Chant « ou » : female vocal single notes (owstu), une seule chanteuse. Voyelle ronde, presque bouche fermée (mesure
# des harmoniques : presque toute l'énergie sous 1,5 kHz). Prises longues (≈ 2,5 s) choisies d'après leur hauteur
# MESURÉE (les noms du pack ne donnent que la lettre de la note) : les notes les plus chantées des boucles (mi 4, sol 4,
# la 4, si 4, do 5, ré 5) ont chacune leur prise, les autres sont à un demi-ton au plus d'une prise.
print('Chant « ou »')
CHANT = [(53, 508364), (55, 508347), (57, 508328), (59, 508350), (60, 508357), (62, 508345), (64, 508344), (65, 508361),
         (67, 508359), (69, 508327), (71, 508332), (72, 508348), (74, 508353), (76, 508343)]
liste['chantOu'] = {nom(m): ajouter_tenue('5-chant/ou', 'chant-ou', m, ident, -18) for m, ident in CHANT}

# Orgue (soul) : Roland Jupiter-4 « mellow organ » (modularsamples). Une note toutes les tierces majeures, de mi 2 à
# do 6 ; le Jupiter-4 est accordé 20 cents trop bas et ses fichiers sont nommés une octave trop haut : chaque prise est
# choisie d'après sa hauteur mesurée, puis réaccordée.
print('Orgue')
ORGUE = [40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84]
liste['orgue'] = {nom(m): ajouter_tenue('4-piano/orgue', 'orgue', m, meilleure(17502, m), -20) for m in ORGUE}

# Synthé de la house : Roland JX-3P « funkywhiner » (modularsamples) : analogique, brillant, attaque nette (le filtre du
# site peut encore le fermer et l'ouvrir). Même grille, de mi 2 à mi 5 (fichiers nommés une octave trop haut).
print('Synthé')
SYNTHE = [40, 44, 48, 52, 56, 60, 64, 68, 72, 76]
liste['synthe'] = {nom(m): ajouter_tenue('4-piano/synthe', 'synthe', m, meilleure(17544, m), -20) for m in SYNTHE}

# Guitare : notes aiguës sur la corde de si (Guitar tones 001 string B, josefpres, le même guitariste que la corde de
# la), une sur deux de la 4 à la 5. Même traitement que les notes du premier lot.
print('Guitare aiguë')
for m, ident in [(69, 681931), (71, 681933), (73, 681935), (75, 681937), (77, 681939), (79, 681941), (81, 681943)]:
    liste['guitare'][nom(m)] = ajouter_coupee('3-guitare', 'guitare', m, ident, duree=2.6, fondu=0.8, cible_db=-16)

json.dump(liste, open(chemin_liste, 'w'), indent=2, ensure_ascii=False)
json.dump(credits, open(os.path.join(BRUTS, '..', 'credits-3.json'), 'w'), indent=1)
print('ok', len(credits))
