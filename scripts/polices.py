"""
Les polices de « L'affiche », fabriquées à partir des fontes libres d'origine.

    pip install fonttools brotli
    npm pack @fontsource-variable/bodoni-moda@6.0.1 @fontsource/league-gothic@6.0.2
    (décompresser chaque archive dans un dossier vide)
    python3 -I scripts/polices.py <dossier bodoni> <dossier league-gothic>

Licence SIL OFL 1.1 pour les deux familles, sans nom réservé : elles se
modifient et se redistribuent sous leur nom.

Ce qu'on en fait, et pourquoi :

- « Bodoni Moda », les titres : la taille optique est FIXÉE à 14. Laissée au
  navigateur, elle suit le corps, et à 90 px les déliés deviennent des
  cheveux qui disparaissent sur un papier de couleur.
- « Bodoni Texte », les phrases : taille optique 11, et le dessin agrandi de
  11,5 %. La Bodoni a l'œil petit (0,46 em) ; à corps égal elle se lisait un
  cran plus petite que la Playfair qu'elle remplace.
- « League Gothic », ce qu'on touche et ce qui renseigne : agrandie de 22 %.
  Elle est si étroite qu'à 15 px on la déchiffre ; on écrit donc 15, et elle
  se lit comme 18.
- Le trait d'union et les tirets de la Bodoni font 2 % du corps : à 17 px ils
  s'effacent. Ils sont épaissis. Les traits d'union insécables et l'espace
  fine insécable, absents, sont ajoutés. La League Gothic reçoit des flèches
  et une croix : sans elles le téléphone les prenait à une autre police.
"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.ttGlyphPen import TTGlyphPen

SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'fonts')


def ajouter(t, nom, code, glyphe, avance, gauche):
    t.setGlyphOrder(t.getGlyphOrder() + [nom])
    t['glyf'][nom] = glyphe
    t['hmtx'][nom] = (avance, gauche)
    for s in t['cmap'].tables:
        if s.isUnicode():
            s.cmap[code] = nom


def renvoyer(t, code, vers):
    c = t.getBestCmap()
    if code not in c and vers in c:
        for s in t['cmap'].tables:
            if s.isUnicode():
                s.cmap[code] = c[vers]


def apostrophe(t):
    """L'apostrophe tapée au clavier prend le dessin de la vraie."""
    c = t.getBestCmap()
    for s in t['cmap'].tables:
        if s.isUnicode() and 0x27 in s.cmap and 0x2019 in c:
            s.cmap[0x27] = c[0x2019]


def epaissir(t, code, bas, haut):
    n = t.getBestCmap().get(code)
    if not n:
        return
    g = t['glyf'][n]
    milieu = (g.yMin + g.yMax) / 2
    for i, (x, y) in enumerate(g.coordinates):
        g.coordinates[i] = (x, haut if y > milieu else bas)
    g.recalcBounds(t['glyf'])
    if 'gvar' in t:
        t['gvar'].variations.pop(n, None)


def polygone(points):
    p = TTGlyphPen(None)
    for contour in points:
        p.moveTo(contour[0])
        for q in contour[1:]:
            p.lineTo(q)
        p.closePath()
    return p.glyph()


def ecrire(t, nom):
    t.flavor = 'woff2'
    chemin = os.path.join(SORTIE, nom)
    t.save(chemin)
    print(nom, os.path.getsize(chemin))


def bodoni(dossier):
    for style in ('normal', 'italic'):
        for jeu in ('latin', 'latin-ext'):
            source = os.path.join(dossier, f'bodoni-moda-{jeu}-standard-{style}.woff2')
            for famille, opsz, graisses, echelle in (
                ('bodoni-moda', 14, (400, 900), 1),
                ('bodoni-texte', 11, (400, 700), 1.115),
            ):
                t = instancer.instantiateVariableFont(TTFont(source), {'opsz': opsz, 'wght': graisses})
                if 'HVAR' in t:
                    del t['HVAR']               # facultative : les chasses se lisent dans gvar
                if jeu == 'latin':
                    for code in (0x2D, 0x2013, 0x2014):
                        epaissir(t, code, 490, 606)
                    renvoyer(t, 0x2010, 0x2D)
                    renvoyer(t, 0x2011, 0x2D)
                    apostrophe(t)
                    if 0x202F not in t.getBestCmap():
                        ajouter(t, 'uni202F', 0x202F, TTGlyphPen(None).glyph(), 260, 0)
                t['head'].unitsPerEm = round(t['head'].unitsPerEm / echelle)
                ecrire(t, f'{famille}-{style}-{jeu}.woff2')


def league(dossier):
    for jeu in ('latin', 'latin-ext'):
        t = TTFont(os.path.join(dossier, f'league-gothic-{jeu}-400-normal.woff2'))
        if jeu == 'latin':
            renvoyer(t, 0x2010, 0x2D)
            renvoyer(t, 0x2011, 0x2D)
            apostrophe(t)
            ajouter(t, 'uni202F', 0x202F, TTGlyphPen(None).glyph(), 170, 0)
            # Les flèches : une hampe de la graisse des lettres, une pointe pleine.
            e, m = 95, 620                      # demi-épaisseur, hauteur du milieu
            droite = [(90, m + e), (640, m + e), (640, m + 330), (1130, m), (640, m - 330), (640, m - e), (90, m - e)]
            gauche = [(1220 - x, y) for x, y in reversed(droite)]
            ajouter(t, 'arrowright', 0x2192, polygone([droite]), 1220, 90)
            ajouter(t, 'arrowleft', 0x2190, polygone([gauche]), 1220, 90)
            haut = [(480 - e, 90), (480 - e, 800), (480 - 330, 800), (480, 1330), (480 + 330, 800), (480 + e, 800), (480 + e, 90)]
            bas = [(x, 1420 - y) for x, y in reversed(haut)]
            ajouter(t, 'arrowup', 0x2191, polygone([haut]), 960, 150)
            ajouter(t, 'arrowdown', 0x2193, polygone([bas]), 960, 150)
            a, b = 330, 130                     # demi-largeur de la croix, épaisseur
            cx, cy = 420, 620
            croix = [(cx, cy + b / 2 + 20), (cx + a - b / 2, cy + a + b / 2), (cx + a + b / 2, cy + a - b / 2), (cx + b / 2 + 20, cy),
                     (cx + a + b / 2, cy - a + b / 2), (cx + a - b / 2, cy - a - b / 2), (cx, cy - b / 2 - 20), (cx - a + b / 2, cy - a - b / 2),
                     (cx - a - b / 2, cy - a + b / 2), (cx - b / 2 - 20, cy), (cx - a - b / 2, cy + a - b / 2), (cx - a + b / 2, cy + a + b / 2)]
            ajouter(t, 'uni2715', 0x2715, polygone([[(round(x), round(y)) for x, y in croix]]), 840, 25)
            renvoyer(t, 0x00D7, 0x2715)
        t['head'].unitsPerEm = round(t['head'].unitsPerEm / 1.22)
        ecrire(t, f'league-gothic-normal-{jeu}.woff2')


bodoni(sys.argv[1])
league(sys.argv[2])
