import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { incipitDe } from '../lib/composition'
import { composerAffiche, compositionDe, placeLibre, plusLongMotEn } from '../lib/affichePoeme'
import { CORPS, JAMBES, TETES } from '../reve/morceaux'
import { lignesDuFeuillet } from '../lib/plis'
import { tableAPlusieurs, mainsDemandees, NB_SIEGES, type Siege } from '../lib/table'
import { TUTORIEL_TOTAL, T_FIN_REVEL, T_FIN_SUITE, T_BIBLIO, T_DETAIL } from '../hooks/useTutoriel'

/**
 * La fin de partie — le poème composé, ses coutures, et la suite proposée.
 *
 * Relevé avant : onze vers d'atelier en vingt et une lignes à 27 points, sans
 * retrait ; les coutures qui recopiaient le poème sous la carte ; un guide qui faisait visiter l'image,
 * le partage et le recueil sans jamais proposer de rejouer.
 */

const lire = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8')

describe('le poème en affiche', () => {
  const phrase = ['le vernis', 'craquelé', 'avale', 'une lampe', 'sourde']
  const vers = ['la cire des horloges coule vers le nord', 'un drap glisse le long du couloir', 'personne ne compte les marches']

  it('une phrase en morceaux courts se compose en grand ; des vers, en vers', () => {
    expect(compositionDe(phrase)).toBe('grand')
    expect(compositionDe(vers)).toBe('vers')
    expect(compositionDe(['une seule ligne'])).toBe('vers')
  })

  it('deux morceaux voisins n’ont jamais la même lettre', () => {
    const l = composerAffiche(Array.from({ length: 12 }, () => 'le sel')).map(v => v.lettre)
    for (let i = 1; i < l.length; i++) expect(l[i], String(i)).not.toBe(l[i - 1])
  })

  it('le plus long mot tient toujours dans sa part de la feuille', () => {
    const long = ['anticonstitutionnellement', 'craquelé', 'avale', 'phosphorescente', 'sourde']
    for (const part of [0.6, 0.9]) composerAffiche(long, { composition: 'grand', part }).forEach((v, i) => {
      const cqw = Number(/, ([\d.]+)cqw\)$/.exec(String(v.style.fontSize))![1])
      expect(cqw * plusLongMotEn(long[i], v.lettre), long[i]).toBeLessThanOrEqual(100 * part + 0.5)
    })
  })

  it('la suite d’un vers trop long rentre d’un cran : on voit où il a commencé', () => {
    for (const v of composerAffiche(vers)) {
      expect(v.style.paddingLeft).toBe('0.7em')
      expect(v.style.textIndent).toBe('-0.7em')
    }
  })
})

describe('les lignes du feuillet savent de quelle case elles viennent', () => {
  it('une phrase : une bande par fragment non vide', () => {
    const r = lignesDuFeuillet('phrase-simple', ['le vernis', '', 'une lampe'])
    expect(r.lignes).toEqual(['le vernis', 'une lampe'])
    expect(r.cases).toEqual([0, 2])
  })

  it('des vers : la correction d’accord, si elle rend autant de lignes', () => {
    const r = lignesDuFeuillet('atelier', ['il est givré', 'la rue'], 'elle est givrée\nla rue')
    expect(r.lignes).toEqual(['elle est givrée', 'la rue'])
    expect(r.cases).toEqual([0, 1])
  })

  it('sinon les vers bruts : une couture sous le mauvais vers mentirait', () => {
    const r = lignesDuFeuillet('vers-libre', ['un', 'deux', 'trois'], 'un deux\ntrois')
    expect(r.lignes).toEqual(['un', 'deux', 'trois'])
    expect(r.cases).toEqual([0, 1, 2])
  })
})

describe('les coutures se posent sur le poème, elles ne le recopient plus', () => {
  it.each(['pages/FinDePartie.tsx', 'pages/PoemeDetail.tsx', 'pages/FinOnline.tsx'])('%s', f => {
    const src = lire(f)
    // L'ancienne liste réimprimait chaque texte de case sous le feuillet.
    expect(src).not.toMatch(/\{c(as)?\.texte\}\s*<\/(p|span)>/)
    expect(src).toMatch(/data-couture/)
  })
})

describe('la suite que propose le guide', () => {
  it('rejouer vient AVANT la visite du recueil et de la publication', () => {
    expect(T_FIN_SUITE).toBe(T_FIN_REVEL + 1)
    expect(T_BIBLIO).toBeGreaterThan(T_FIN_SUITE)
    expect(T_DETAIL).toBe(TUTORIEL_TOTAL - 1)
    expect(TUTORIEL_TOTAL).toBe(7)
  })

  it('« À plusieurs, sur ce téléphone » : deux mains, aucune voix', () => {
    const defaut: Siege[] = ['humain', 'ia', 'vide', 'vide', 'vide', 'vide']
    const t = tableAPlusieurs(defaut)
    expect(t).toHaveLength(NB_SIEGES)
    expect(t.filter(s => s === 'humain')).toHaveLength(2)
    expect(t).not.toContain('ia')
  })

  it('la table d’une soirée garde ses mains à leur siège, et perd ses voix', () => {
    const soiree: Siege[] = ['humain', 'ia', 'humain', 'humain', 'vide', 'vide']
    // Les prénoms sont rangés par siège : une main ne change pas de place.
    expect(tableAPlusieurs(soiree)).toEqual(['humain', 'vide', 'humain', 'humain', 'vide', 'vide'])
    // Une main et une voix : la voix part, la seconde main s'assoit.
    expect(tableAPlusieurs(['ia', 'humain', 'vide', 'vide', 'vide', 'vide']))
      .toEqual(['humain', 'humain', 'vide', 'vide', 'vide', 'vide'])
  })

  it('le paramètre d’adresse ne demande qu’un nombre de mains plausible', () => {
    expect(mainsDemandees('?mains=2')).toBe(2)
    expect(mainsDemandees('?mains=1')).toBe(0)
    expect(mainsDemandees('?mains=99')).toBe(0)
    expect(mainsDemandees('?mains=deux')).toBe(0)
    expect(mainsDemandees('')).toBe(0)
  })
})

describe('l’incipit d’un poème sans titre', () => {
  it('une phrase d’un seul tenant n’est pas recopiée en titre', () => {
    const phrase = 'la cire des horloges boit le vin nouveau'
    const inc = incipitDe(phrase)
    expect(inc).not.toBe(phrase)
    expect(inc).toBe('la cire des horloges…')
  })
  it('ne s’arrête pas sur un article ni une préposition', () => {
    expect(incipitDe('le cadavre de la lune boira le vin')).toBe('le cadavre…')
    expect(incipitDe('the exquisite corpse of a drowned bell')).toBe('the exquisite corpse…')
  })
  it('une phrase trop courte pour être coupée n’a pas d’incipit', () => {
    expect(incipitDe('l’ombre mord la lune')).toBe('')
  })
  it('un poème en vers garde son premier vers entier', () => {
    expect(incipitDe('Je marche\nle plomb chante obliquement dans la cave')).toBe('Je marche')
  })
})

describe('le poème et son cadavre gravé', () => {
  // Relevé avant, à 390 points : le « s » de « vernis » imprimé dans la queue
  // du dodo, encre sur encre, sur les papiers clairs.
  it('un mot effleure la gravure, il ne s’y perd pas', () => {
    for (const tete of TETES) for (const corps of CORPS) for (const jambes of JAMBES) {
      for (const n of [3, 4, 5, 6]) for (let i = 0; i < n; i++) {
        const libre = placeLibre({ tete, corps, jambes }, i, n)
        expect(libre).toBeGreaterThan(0.4)
        expect(libre).toBeLessThan(0.78)
        const [v] = composerAffiche(['craquelures', 'x', 'y'], { composition: 'grand', part: libre })
        const corpsCqw = Number(/, ([\d.]+)cqw/.exec(String(v.style.fontSize))![1])
        expect(corpsCqw * plusLongMotEn('craquelures', 'bodoni')).toBeLessThanOrEqual(libre * 100 + 0.1)
      }
    }
  })
})
