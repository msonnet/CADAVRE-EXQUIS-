import { describe, it, expect } from 'vitest'
import { insecable } from '../i18n'
import { corpsDuTitre, corpsSurDeuxLignes } from '../lib/titre'

const N = '\u00a0'

describe('la ponctuation française ne passe pas seule à la ligne', () => {
  it('colle les signes doubles au mot, et les guillemets à leur texte', () => {
    expect(insecable('Combien de mains ?')).toBe(`Combien de mains${N}?`)
    expect(insecable('« Inviter » envoie un lien ; rien de plus : voilà'))
      .toBe(`«${N}Inviter${N}» envoie un lien${N}; rien de plus${N}: voilà`)
  })
  it('ne touche à rien d’autre, et se repasse sans rien changer', () => {
    const phrase = 'le vernis, craquelé. https://a.fr 12:30'
    expect(insecable(phrase)).toBe(phrase)
    const fait = insecable('Quel poème ?')
    expect(insecable(fait)).toBe(fait)
  })
})

describe('un titre sur deux lignes', () => {
  const part = (css: string) => Number(/\/ ([\d.]+)\)/.exec(css)![1])
  it('cherche la coupe la plus large, et respecte le maximum', () => {
    const css = corpsSurDeuxLignes('Le cadavre se reconstitue', 64)
    expect(css).toMatch(/^min\(64px, /)
    // Plus étroit qu'une seule ligne, jamais plus que le mot le plus long ne le permet.
    expect(part(css)).toBeLessThan(part(corpsSurDeuxLignes('Lecadavresereconstitue', 64)))
    expect(part(css)).toBeGreaterThan(0)
    expect(corpsDuTitre('Le cadavre se reconstitue', 64)).toMatch(/^min\(64px, /)
  })
})
