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
  return `${a.titre} / ${a.detail}`.replace(/\u00a0/g, ' ')
}

describe('les deux phrases, case par case', () => {
  it('tout nom français est demandé avec son article, et montré avec', () => {
    for (const s of phrases(STRUCTURES)) {
      for (const c of s.cases.filter(x => x.type.startsWith('groupe-nominal'))) {
        expect(affiche(c), `${s.id} · ${c.fonction}`).toMatch(/article/)
        const exemples = consigneAffichee(c.consigne, c.type).detail!.replace(/^.*:\s*/, '').split(', ')
        for (const e of exemples) expect(e, c.fonction).toMatch(/^(le |la |un |une |l['’])/)
      }
    }
  })

  it('l’anglais demande l’article avec l’adjectif, et le nom sans', () => {
    const [adj, nom, , adj2, nom2] = STRUCTURES_EN.find(s => s.id === 'phrase-etoffee')!.cases
    for (const c of [adj, adj2]) expect(affiche(c)).toMatch(/^Un article et un adjectif/)
    for (const c of [nom, nom2]) expect(affiche(c)).toMatch(/^Un nom sans article/)
  })

  it('un complément suit le verbe : on demande, et on montre, un verbe qui en prend un', () => {
    for (const s of [...phrases(STRUCTURES), ...phrases(STRUCTURES_EN)]) {
      s.cases.forEach((c, i) => {
        if (!c.type.startsWith('verbe')) return
        expect(s.cases.length, s.id).toBeGreaterThan(i + 1)
        expect(c.type, s.id).toBe('verbe-transitif')
        expect(affiche(c)).toMatch(/Un verbe conjugué \/ qui agit sur quelque chose/)
        expect(affiche(c)).not.toMatch(/disparaît|se tait|brûle/)
      })
    }
  })

  it('le complément ne reprend pas les exemples du sujet', () => {
    const [sujet, , complement] = STRUCTURES.find(s => s.id === 'phrase-simple')!.cases
    expect(affiche(sujet)).toMatch(/^Un sujet/)
    expect(affiche(complement)).toMatch(/^Un complément/)
    expect(consigneAffichee(complement.consigne, complement.type).detail)
      .not.toBe(consigneAffichee(sujet.consigne, sujet.type).detail)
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
