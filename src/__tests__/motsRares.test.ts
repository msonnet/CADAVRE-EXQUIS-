import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// « C'est quoi un basal ? » puis « un peu moins de mots rares » (1er janvier
// 2027). Le vrai serveur, avec un modèle bouchonné : ce qu'il demande, et ce
// qu'il garde des trois propositions.
vi.mock('../../api/_acces.js', async importer => ({
  ...(await importer<Record<string, unknown>>()),
  utilisateurDuJeton: async () => 'u1',
  partieReglee: async () => true,
}))

import handler, { choisirProposition } from '../../api/claude'

let demandes: { system: string; demande: string }[] = []
let reponse = ''

async function demander(corps: Record<string, unknown>): Promise<{ texte: string; source: string }> {
  let rendu: any
  const res: any = { setHeader() {}, status() { return res }, json(o: unknown) { rendu = o; return res }, end() { return res } }
  const ip = `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`
  await handler({
    method: 'POST',
    headers: { 'x-forwarded-for': ip, 'x-real-ip': ip },
    socket: { remoteAddress: ip },
    body: { partieId: 'p1', voiceId: 'speleologue', langue: 'fr', ...corps },
  }, res)
  return rendu
}

beforeEach(() => {
  demandes = []
  process.env.ANTHROPIC_API_KEY = 'essai'
  vi.stubGlobal('fetch', async (_u: string, o: any) => {
    const b = JSON.parse(o.body)
    demandes.push({ system: b.system, demande: b.messages[0].content })
    return { ok: true, json: async () => ({ content: [{ text: reponse }], stop_reason: 'end_turn' }) }
  })
})
afterEach(() => { delete process.env.ANTHROPIC_API_KEY; vi.unstubAllGlobals() })

describe('un peu moins de mots rares', () => {
  it('« basal », donné en dernier, ne passe plus — même court, même au métier', async () => {
    reponse = 'humide\nsouterrain\nbasal'
    for (const metier of [true, false, undefined]) {
      const r = await demander({ consigne: 'Un adjectif', type: 'adjectif', metier })
      expect(r.source).toBe('ia')
      expect(r.texte, String(metier)).toBe('humide')
    }
  })

  it('le mot rare reste possible quand les deux autres ne valent rien', async () => {
    reponse = 'humide\ncreux\nbasal'
    const r = await demander({ consigne: 'Un adjectif', type: 'adjectif', eviter: ['humide', 'creux'] })
    expect(r.texte).toBe('basal')
  })

  it('une proposition refusée garde sa place : la dernière reste la dernière', () => {
    expect(choisirProposition(['', 'souterrain', 'basal'], false, [], true)).toBe('souterrain')
    expect(choisirProposition(['', '', 'basal'], false, [], true)).toBe('basal')
    // Les deux premières à égalité : ce n'est pas toujours la plus banale.
    expect(choisirProposition(['souterrain', 'creux', 'basal'], false, [], true)).toBe('creux')
  })

  it('on demande l’ordre pour un fragment, jamais pour un vers entier', async () => {
    reponse = 'la goutte tombe dans le noir'
    await demander({ consigne: 'Un adjectif', type: 'adjectif' })
    await demander({ consigne: 'Un vers', type: 'libre' })
    await demander({ consigne: 'An adjective', type: 'adjectif', langue: 'en' })
    expect(demandes[0].demande).toContain('du mot le plus courant au plus rare')
    expect(demandes[1].demande).not.toContain('plus rare.\nRéponds')
    expect(demandes[2].demande).toContain('from the most common word to the rarest')
  })

  it('on n’ordonne plus de fuir le mot attendu, et la demande suit le tirage', async () => {
    reponse = 'humide\ncreux\nbasal'
    for (let i = 0; i < 40; i++) await demander({ consigne: 'Un nom', type: 'groupe-nominal' })
    let dehors = 0
    for (const { system, demande } of demandes) {
      expect(demande).not.toContain('le plus attendu')
      const ordinaire = system.includes('ne vient pas de ton travail')
      if (ordinaire) dehors++
      expect(demande.includes('nomme la chose exactement comme elle est')).toBe(ordinaire)
    }
    expect(dehors).toBeGreaterThan(5)
    expect(dehors).toBeLessThan(38)
  })
})
