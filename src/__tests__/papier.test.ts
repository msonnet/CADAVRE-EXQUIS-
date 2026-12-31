import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { papierDeLaFeuille, papierDeLAffiche, reliefDuPli, grainDuPapier } from '../lib/papier'
import { AMBIANCES, estDeNuit } from '../reve/papiers'
import { ratioContraste } from '../reve/contraste'
import { partitionDuPoeme, finDuDepli, DUREE_DEPLI } from '../lib/rythme'

/**
 * La feuille de la fin de partie — planche témoin du 8 novembre, puis
 * « L'affiche » du 31 décembre, validées par l'auteur
 * (`docs/direction-artistique.md`) : blanche au dos, de la couleur de la page
 * une fois dépliée.
 */

const lire = (f: string) => readFileSync(resolve(__dirname, '..', f), 'utf8')
const ambiances = Object.values(AMBIANCES)

describe('le papier de la feuille', () => {
  it('l’encre se lit sur la feuille blanche, et sur l’affiche une fois dépliée', () => {
    for (const a of ambiances) {
      expect(ratioContraste(a.ink, papierDeLaFeuille(a.bg, a.ink).couleur), a.id).toBeGreaterThanOrEqual(5)
      expect(ratioContraste(a.ink, papierDeLAffiche(a.bg, a.ink).couleur), a.id).toBeGreaterThanOrEqual(5.5)
    }
  })

  it('de jour la même feuille blanche sur tous les papiers ; de nuit, celle de la page', () => {
    const jour = ambiances.filter(a => !estDeNuit(a.id)).map(a => papierDeLaFeuille(a.bg, a.ink))
    expect(new Set(jour.map(p => p.couleur)).size).toBe(1)
    for (const p of jour) expect(p.sombre).toBe(false)
    for (const a of ambiances.filter(x => estDeNuit(x.id))) {
      const p = papierDeLaFeuille(a.bg, a.ink)
      expect(p.sombre, a.id).toBe(true)
      // À peine éclairée : une feuille blanche ferait un trou dans la nuit.
      expect(ratioContraste(p.couleur, a.bg), a.id).toBeGreaterThan(1)
      expect(ratioContraste(p.couleur, a.bg), a.id).toBeLessThan(1.5)
    }
  })

  it('dépliée, l’affiche se confond avec la page ; son dos s’en détache', () => {
    for (const a of ambiances) {
      const p = papierDeLAffiche(a.bg, a.ink)
      expect(p.couleur, a.id).toBe(a.bg)
      expect(ratioContraste(p.dos, a.bg), a.id).toBeGreaterThan(1.12)
    }
  })

  it('une feuille collée sur une affiche ne flotte pas : aucune ombre portée', () => {
    for (const a of ambiances) {
      expect(papierDeLaFeuille(a.bg, a.ink).ombre, a.id).toMatch(/^(none|inset 0 0 0 1px [^,]+,[^,]+,[^,]+,[^,]+)$/)
      expect(papierDeLAffiche(a.bg, a.ink).ombreFeuille).toBe('none')
    }
  })

  it('les plis au repos alternent un creux et une arête', () => {
    expect(reliefDuPli(0, false)).not.toBe(reliefDuPli(1, false))
    expect(reliefDuPli(2, false)).toBe(reliefDuPli(0, false))
    expect(reliefDuPli(0, true)).not.toBe(reliefDuPli(0, false))
  })

  it('hors du navigateur, aucun grain : rien à dessiner', () => {
    expect(grainDuPapier(false)).toBeUndefined()
  })
})

describe('le mot est déjà sur son volet', () => {
  const poeme = (n: number) => Array.from({ length: n }, (_, i) => `vers numéro ${i} de la lampe sourde`)

  it('le poème est posé quand le dernier volet est à plat', () => {
    for (const n of [1, 3, 5, 9, 24, 60]) {
      const p = partitionDuPoeme(poeme(n))
      const dernier = p.panneaux[p.panneaux.length - 1]
      expect(finDuDepli(p), `n=${n}`).toBe(dernier.ouverture + DUREE_DEPLI)
      expect(finDuDepli(p), `n=${n}`).toBeLessThan(12_000)
    }
    expect(finDuDepli(partitionDuPoeme([]))).toBe(0)
  })

  it('le poème de la planche est posé plus tôt qu’avec l’encre', () => {
    const p = partitionDuPoeme(['le notaire', 'phosphorescent', 'avale', 'une lampe', 'sourde'])
    expect(finDuDepli(p)).toBe(5700)
    expect(finDuDepli(p)).toBeLessThan(p.fin)
  })

  it('le vers n’a plus de masque d’encre, ni la lettrine de chute', () => {
    const src = lire('components/PoemeDevoile.tsx')
    const appel = src.slice(src.indexOf('<VersEncre'), src.indexOf('/>', src.indexOf('<VersEncre')))
    expect(appel).toMatch(/\n\s*immediat\n/)
    expect(src).not.toMatch(/y: -38/)
    expect(src).toMatch(/finDuDepli\(partition\)/)
  })

  it('un volet fermé reste dans l’arbre du lecteur d’écran', () => {
    // `visibility: hidden` retirait la copie du vers (`VersEncre`) jusqu'à
    // l'ouverture de son volet : le lecteur d'écran n'avait que le premier vers.
    const src = lire('components/Depli.tsx')
    expect(src).not.toMatch(/'hidden' : 'visible'/)
    expect(src).toMatch(/const opacity = useTransform\(k, v => \(v <= 0 \? 0 : 1\)\)/)
    expect(src).toMatch(/data-volet-papier/)
  })

  it('la fin de partie pose une feuille, et non plus une carte à liseré', () => {
    const src = lire('pages/FinDePartie.tsx')
    expect(src).toMatch(/papierDeLAffiche\(/)
    expect(src).not.toMatch(/borderLeft: `3px solid \$\{accent\}`/)
  })
})
