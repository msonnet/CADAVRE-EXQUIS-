import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { AMBIANCES, AMBIANCE_POOL, estDeNuit, papierDuCahier, type Cahier } from '../reve/papiers'
import { CORPS, JAMBES, TETES, cadavreDuPoeme, cleDuCadavre, poserCadavre } from '../reve/morceaux'
import { ratioContraste } from '../reve/contraste'
import { composerSeance, graineSuivante } from '../reve/seance'

/**
 * « L'affiche » — `docs/direction-artistique.md`, validée par l'auteur le
 * 31 décembre 2026 : un papier de couleur et UNE encre ; un cadavre collé
 * dans des gravures anciennes, qui change avec l'ambiance.
 *
 * Ces mesures remplacent celles des cinq couleurs de rubriques et des quatre
 * motifs animés de l'accueil, retirés avec l'ancien visage.
 */

const RACINE = resolve(__dirname, '../..')
const SRC = join(RACINE, 'src')
const papiers = Object.values(AMBIANCES)
const CAHIERS: Cahier[] = ['jeu', 'passage', 'voix', 'recueil', 'galerie']

/** Tous les fichiers de `src`, sans les mesures. */
function sources(dossier = SRC): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap(e =>
    e.name === '__tests__' ? [] : e.isDirectory() ? sources(join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [join(dossier, e.name)] : [])
}

describe('un papier, une encre', () => {
  it('sept papiers, et l’encre se lit sur chacun', () => {
    expect(papiers).toHaveLength(7)
    for (const p of papiers) {
      // Dans les deux sens : un aplat est l'encre, ses lettres le papier.
      expect(ratioContraste(p.ink, p.bg), p.id).toBeGreaterThanOrEqual(5.5)
    }
  })

  it('aucune seconde couleur : l’accent EST l’encre', () => {
    for (let g = 0; g < 300; g++) {
      const s = composerSeance(g)
      expect(s.accent.hex).toBe(s.ambiance.ink)
      expect(s.colorSchema.hex).toBe(s.colorSchema.encre)
    }
  })

  it('d’un cahier à l’autre le papier change, jamais la lumière', () => {
    for (const jour of AMBIANCE_POOL) {
      expect(papierDuCahier(jour, 'jeu')).toBe(jour)
      for (const c of CAHIERS) expect(estDeNuit(papierDuCahier(jour, c)), `${jour} · ${c}`).toBe(estDeNuit(jour))
      // Le téléphone change de mains : il faut le voir sans rien lire.
      expect(papierDuCahier(jour, 'passage'), jour).not.toBe(jour)
      expect(papierDuCahier(jour, 'voix'), jour).not.toBe(jour)
      expect(papierDuCahier(jour, 'voix'), jour).not.toBe(papierDuCahier(jour, 'passage'))
    }
  })

  it('ni ombre portée douce, ni l’ancien vermillon, dans aucun écran', () => {
    for (const f of sources()) {
      if (f.endsWith('Animation.tsx')) continue // le cadre Lottie, qu'aucun écran n'emploie
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
      expect(code, f).not.toMatch(/#b22c20|#7B0000/i)
      expect(code, f).not.toMatch(/fontFamily:[^\n]*(Playfair|Raleway)/)
    }
  })
})

describe('le cadavre collé', () => {
  it('la graine le décide, comme le papier', () => {
    for (const g of [1, 7, 50, 73, 9999]) {
      expect(cleDuCadavre(composerSeance(g).cadavre)).toBe(cleDuCadavre(composerSeance(g).cadavre))
    }
  })

  it('une nouvelle ambiance amène TOUJOURS un autre papier et un autre cadavre', () => {
    // Un hasard fixé, pour que la mesure soit la même à chaque fois.
    let x = 2463534242
    const hasard = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 }
    let g = 274
    for (let i = 0; i < 300; i++) {
      const neuve = graineSuivante(g, hasard)
      const a = composerSeance(g), b = composerSeance(neuve)
      expect(b.ambiance.id, `tirage ${i}`).not.toBe(a.ambiance.id)
      expect(cleDuCadavre(b.cadavre), `tirage ${i}`).not.toBe(cleDuCadavre(a.cadavre))
      g = neuve
    }
    expect(Number.isInteger(graineSuivante(null))).toBe(true)
  })

  it('un poème garde le sien partout, et tous les morceaux servent', () => {
    const vus = new Set<string>()
    for (let i = 0; i < 400; i++) {
      const c = cadavreDuPoeme(`poeme-${i}`)
      expect(cleDuCadavre(cadavreDuPoeme(`poeme-${i}`))).toBe(cleDuCadavre(c))
      vus.add(cleDuCadavre(c))
    }
    expect(vus.size).toBe(TETES.length * CORPS.length * JAMBES.length)
  })

  it('les morceaux s’accrochent : la tête sur le cou, les jambes sous les hanches', () => {
    for (const tete of TETES) for (const corps of CORPS) for (const jambes of JAMBES) {
      const p = poserCadavre({ tete, corps, jambes })
      const nom = `${tete.id} ${corps.id} ${jambes.id}`
      expect(p.corps.y + p.corps.h * corps.haut[1], nom).toBeCloseTo(p.cou, 5)
      expect(p.jambes.y + p.jambes.h * jambes.haut[1], nom).toBeCloseTo(p.hanches, 5)
      expect(p.hanches, nom).toBeGreaterThan(p.cou)
    }
  })

  it('les gravures existent, légères, précachées, et leur source est écrite', () => {
    const attendues = [...TETES, ...CORPS, ...JAMBES].map(m => m.id).concat('main')
    const fichiers = readdirSync(join(RACINE, 'public/gravures')).map(f => f.replace(/\.webp$/, ''))
    expect(fichiers.sort()).toEqual(attendues.sort())
    for (const f of attendues) expect(statSync(join(RACINE, `public/gravures/${f}.webp`)).size, f).toBeLessThan(150 * 1024)
    expect(readFileSync(join(RACINE, 'vite.config.ts'), 'utf8')).toMatch(/globPatterns:\s*\[[^\]]*'gravures\/\*\.webp'/)
    // Domaine public seulement, et on doit pouvoir le montrer.
    const registre = readFileSync(join(RACINE, 'resources/gravures/SOURCES.md'), 'utf8')
    for (const f of attendues) expect(registre, f).toContain(f)
  })

  it('l’ancien décor est parti', () => {
    for (const f of ['public/decor', 'src/reve/Decor.tsx', 'src/reve/collages.tsx']) expect(existsSync(join(RACINE, f)), f).toBe(false)
  })

  it('sous mouvement réduit, la tête ne hoche plus', () => {
    const css = readFileSync(join(SRC, 'index.css'), 'utf8')
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.cadavre-tete \{ animation: none; \}/)
  })
})
