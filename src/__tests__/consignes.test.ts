import { describe, it, expect } from 'vitest'
import { STRUCTURES, STRUCTURES_EN } from '../structures'
import { consigneAffichee } from '../lib/consigneAffichee'
import { validerCase } from '../utils/validation'
import { RESERVE_FR, RESERVE_EN } from '../data/reserveVoix'
import { normaliserSortie } from '../../api/claude'

/**
 * Ce que la phrase exige se demande, et ce qu'on demande fait une phrase.
 *
 * L'auteur, le 1er janvier : la case du quatrième morceau demandait « Un
 * nom », il y faut le déterminant, « sinon la phrase ne fonctionne pas ».
 */

const phrases = (l: typeof STRUCTURES) => l.filter(s => s.id !== 'vers-libre')
const affiche = (c: { consigne: string; type: string }) => {
  const a = consigneAffichee(c.consigne, c.type)
  return { titre: a.titre, exemples: a.exemples?.split(', ') ?? [], ligne: a.exemples ?? '' }
}

describe('les deux phrases, case par case', () => {
  it('tout nom français est demandé avec son article, et montré avec', () => {
    for (const s of phrases(STRUCTURES)) {
      for (const c of s.cases.filter(x => x.type.startsWith('groupe-nominal'))) {
        const a = affiche(c)
        expect(a.titre, `${s.id} · ${c.fonction}`).toBe('Article + nom')
        for (const e of a.exemples) expect(e, c.fonction).toMatch(/^(le |la |un |une |l['’])/)
      }
    }
  })

  it('l’anglais demande l’article avec l’adjectif, et le nom sans', () => {
    const [adj, nom, , adj2, nom2] = STRUCTURES_EN.find(s => s.id === 'phrase-etoffee')!.cases
    for (const c of [adj, adj2]) expect(affiche(c).titre).toBe('Article + adjectif')
    for (const c of [nom, nom2]) expect(affiche(c).titre).toBe('Nom sans article')
  })

  it('un complément suit le verbe : la case en veut un qui le prend, et ne montre que cela', () => {
    for (const s of [...phrases(STRUCTURES), ...phrases(STRUCTURES_EN)]) {
      s.cases.forEach((c, i) => {
        if (!c.type.startsWith('verbe')) return
        expect(s.cases.length, s.id).toBeGreaterThan(i + 1)
        expect(c.type, s.id).toBe('verbe-transitif')
        // La main suivante écrit le complément : on le dit, et l'exemple l'attend.
        expect(affiche(c).titre).toBe('Verbe sans complément')
        for (const e of affiche(c).exemples) expect(e, s.id).toMatch(/^\S+…$/)
        expect(affiche(c).ligne).not.toMatch(/disparaît|se tait|brûle/)
      })
    }
  })

  it('le complément ne reprend pas les exemples du sujet', () => {
    const [sujet, , complement] = STRUCTURES.find(s => s.id === 'phrase-simple')!.cases
    expect(affiche(complement).exemples).not.toEqual(affiche(sujet).exemples)
  })
})

describe('en gras ce qu’il faut écrire, en deux ou trois mots ; en léger des exemples', () => {
  // Les cases de l'Atelier aussi : un type, une consigne.
  const TYPES = ['nom', 'verbe', 'verbe-transitif', 'adjectif', 'adverbe', 'article-adj', 'groupe-nominal', 'groupe-nominal-riche',
    'groupe-verbal', 'conjonction-coord', 'conjonction-subord', 'infinitif', 'gérondif', 'proposition', 'libre']
  const toutes = [...[...STRUCTURES, ...STRUCTURES_EN].flatMap(s => s.cases), ...TYPES.map(type => ({ consigne: 'x', type }))]
  it('une consigne tient sur une ligne, ses exemples aussi', () => {
    for (const c of toutes) {
      const a = affiche(c)
      expect(a.titre.length, a.titre).toBeLessThanOrEqual(21)
      expect(a.ligne.length, a.ligne).toBeGreaterThan(0)
      expect(a.ligne.length, a.ligne).toBeLessThanOrEqual(38)
      // Une précision glissée là porterait un deux-points, ou ces mots.
      expect(a.ligne).not.toMatch(/:|article|mots|words|image/)
    }
  })
  it('le vers donné en exemple a de trois à six mots', () => {
    const libre = affiche(STRUCTURES.find(s => s.id === 'vers-libre')!.cases[0])
    expect(libre.titre).toBe('Trois à six mots')
    expect(libre.ligne.split(' ').length).toBeGreaterThanOrEqual(3)
    expect(libre.ligne.split(' ').length).toBeLessThanOrEqual(6)
    // À l'Atelier la longueur est libre : on ne l'annonce pas.
    expect(consigneAffichee('un vers', 'libre').titre).toBe('Un vers')
  })
})

describe('les voix écrivent un verbe qui prend un complément', () => {
  it('le serveur refuse ce qui casserait la phrase, et laisse le reste', () => {
    for (const v of ['se tait', "s'évapore", 'vacille', 'disparaît', 'tombera', 'dort', 'culmine'])
      expect(normaliserSortie(v, 'verbe-transitif'), v).toBe('')
    for (const v of ['dévore', 'boira', 'hante', 'glisse', 'lustre', 'sert', 'meurtrit'])
      expect(normaliserSortie(v, 'verbe-transitif'), v).toBe(v)
    for (const v of ['vanishes', 'trembles', 'sleeps']) expect(normaliserSortie(v, 'verbe-transitif', 'en'), v).toBe('')
    for (const v of ['devours', 'sleeves', 'diets', 'feels']) expect(normaliserSortie(v, 'verbe-transitif', 'en'), v).toBe(v)
    // Là où rien ne suit, l'Atelier garde « vacille ».
    expect(normaliserSortie('vacille', 'verbe')).toBe('vacille')
  })

  it('la réserve passe le même garde', () => {
    for (const [langue, table] of [['fr', RESERVE_FR], ['en', RESERVE_EN]] as const)
      for (const [id, r] of Object.entries(table))
        for (const v of r.verbe) expect(normaliserSortie(v, 'verbe-transitif', langue), `${langue} ${id} · ${v}`).toBe(v)
  })
})

describe('en validation stricte, l’oubli se dit', () => {
  const ok = (t: string, type: string, nu = false) => validerCase(t, type as never, 'stricte', nu).valide
  it('le nom sans son article', () => {
    for (const t of ['vin', 'vin rouge', 'ombre portée']) expect(ok(t, 'groupe-nominal-riche'), t).toBe(false)
    for (const t of ['le vin', "l'ombre", 'l’eau noire', 'chaque fêlure', 'trois corbeaux', 'mon ombre', 'du sel', 'Paris'])
      expect(ok(t, 'groupe-nominal-riche'), t).toBe(true)
    expect(ok('vin', 'groupe-nominal')).toBe(false)
    // L'Atelier l'admet là où c'est une ellipse.
    expect(ok('lacune', 'groupe-nominal', true)).toBe(true)
  })
  it('le verbe à l’infinitif, ou qui se suffit', () => {
    for (const t of ['dévorer', 'finir', 'se tait', "s'effondre"]) expect(ok(t, 'verbe-transitif'), t).toBe(false)
    for (const t of ['dévore', 'boira', 'sert', 'offre']) expect(ok(t, 'verbe-transitif'), t).toBe(true)
  })
})
