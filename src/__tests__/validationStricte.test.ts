import { describe, it, expect } from 'vitest'
import { validerCase, INTRANSITIF_FR, INTRANSITIF_EN, type TypeCase } from '../utils/validation'
import { RESERVE_FR, RESERVE_EN } from '../data/reserveVoix'
import { STRUCTURES, STRUCTURES_EN } from '../structures'
import { readFileSync } from 'node:fs'

/**
 * La validation stricte BLOQUE : une réponse juste refusée à tort coince le
 * joueur. Les deux colonnes comptent, et la première d'abord.
 */
const CAS: ['fr' | 'en', TypeCase, string[], string[]][] = [
 // Les réponses qui ont fait découvrir les défauts, le 1er janvier.
 ['fr','groupe-nominal-riche',['le vieux phare','la porte de la nuit','la vieille porte close','une lampe à huile','le bateau à voiles','la marche du roi','le reste du monde','une tombe sans nom','le fait divers du jour','l’ombre portée','trois corbeaux','Paris','du sable'],
  ['phare','le phare dévore la nuit','la lune est morte hier','dévore','le chat mange la souris','je mange une pomme','exquis','en silence']],
 ['fr','verbe-transitif',['dévore','boira','hante','a dévoré','ne mange plus','avait mordu','recoud','traversa','mangèrent','ne boira jamais','dévorait lentement','dévore un peu'],
  ['dévore la lune','boira le vin','dévorer','boire','prendre','s’effondre','se tait','la lune','dort','disparaît','dévore l’ombre','mange mes dents','le mange','exquis','en silence','pense à la mer']],
 ['fr','groupe-nominal',['le cadavre','l’ombre','mon père','la porte','trois clous','la marche'],['cadavre','cadavre exquis','le garçon se couche','la lune dort','le chat mange']],
 ['fr','adjectif',['exquis','brisé','brûlé','caché','posé','touché','oublié','porté','sans nom','un peu triste','très noir','tout nu','qui tremble','sale'],['le chat','la nuit','dort la nuit','boira','dévore','mange','est mort','le vieux']],
 ['en','groupe-nominal-riche',['a lost breath of wind','the left hand of god','a rose of iron','old mirrors','his father','Paris'],['lighthouse','old lighthouse','the moon devours the night','she eats an apple']],
 ['en','verbe-transitif',['devours','will drink','shall devour','ate','never forgets','no longer loves'],['devours the moon','drinks my blood','to devour','sleeps','the moon','falls','drinking','in silence']],
 // Et d'autres, essayées ensuite, qui n'ont pas servi à écrire les règles.
 ['fr','groupe-nominal-riche',['la main gauche du roi','un cheval de bois','l’odeur du pain chaud','le chien de ma voisine','une poignée de sel','les yeux grands ouverts','des étoiles plein les yeux','la bouche pleine de terre','le bruit que fait la mer','une chaise à trois pieds','cette fenêtre murée','ton dernier soupir','la sœur du boucher','le train de nuit','un oiseau sans ailes','la chambre où tu dors','l’homme qui marche','une horloge arrêtée','le pont entre deux rives','la robe de ma mère morte','un enfant seul','la côte est','le passe-muraille','Madame Irma','quelques dents','le sort de tous','une glace à la vanille','la pose du modèle','le chant des sirènes','tout le sable','la mer entière','un bouquet de clous rouillés'],
  ['soleil noir','le soleil mange les toits','un homme s’endort','la pluie ne tombe plus','les chiens aboient et mordent la lune','il pleut','la table est vide','le roi boit','l’eau ronge la pierre','tu reviens','ma mère chante une chanson','brûler la maison','mordre','grand','les murs ont des oreilles','je t’aime']],
 ['fr','verbe-transitif',['caresse','épouse','digère','recouvrait','cousait','a volé','mâche','lèche','embrasse','aurait mangé','plie','jalouse','interroge','fabrique','ressemble à','tombe sur','rit de','connaît','trahit','nourrit','contient','peint','étrangle doucement','n’oublie pas','fuit','vainc','fend','accroche','garde','réveille','enterre','avait caché','bénit','lit','dessine','remplace','poignarde','cire','imite'],
  ['mange une pomme','caresse le chat','a volé ma montre','boit du lait','mordre','embrasser','vivre','peindre','écrire','soleil','le chien','dans la nuit','tremble','meurt','rouge','noire','mangé','cassée','maisons','lit un livre','fabrique des monstres','sourire','un baiser','mangeons','grand']],
 ['fr','adjectif',['rouge','plié','mouillé','amoureux','sans tête','de verre','fou de rage','trop petit','insomniaque','à moitié mort','carnivore','bleu nuit','en colère','un brin cruel','fatigué','court','mort-né','ivre','qui n’existe pas','décousu','salé','creux','parfait','tombé du ciel','d’acier','entrouvert','plus vieux que la mer'],
  ['le chien','mange','boira','une table','il dort','dévorera','ma mère','dort','ne parle plus','se tait','l’arbre','mangeaient','tue','regarde']],
 ['fr','groupe-nominal',['le train','une dent','l’escalier','des clous','ce miroir','Pinocchio','la tombe','le court','un vieux chien','leur lit','l’œil du roi'],['train','le chien mord','dort','il neige','le bord du grand lac gelé','rouge']],
 ['en','groupe-nominal-riche',['the blue door','a house of cards','my mother’s hands','the man who waits','an empty chair','the smell of rain','a clock without hands','the last train home','some broken teeth','blind birds','the sea at night','her second shadow','a watch that stopped','no mercy','the well behind the house','the long way down','a saw','the left shoe'],['door','blue door','the door opens the sea','it rains','the birds are dead','the king eats','my mother knits a scarf','devours','the dog has fleas','we sleep']],
 ['en','verbe-transitif',['kisses','buries','has stolen','folds','will marry','licks','forgives','drowned','quietly folds','resembles','bites','falls upon','no longer loves','sews','betrayed','had swallowed','keeps'],['kisses the wall','to kiss','kissing','the kiss','sleeps','vanished','bites my hand','on the table','a knife','eats it','steals some bread','has stolen the moon']],
 ['en','article-adj',['the blue','a broken','my dearest','an almost dead','that silly','one lonely'],['blue','the','broken','a dog who sleeps at night']],
 ['en','nom',['door','teeth','swallow','wine','bread knife','sea','watch','rose garden'],['the door','a knife','it rains','devours','my hand']],
]

const juge = (l: 'fr' | 'en', t: string, type: TypeCase, consigne = '') => validerCase(t, type, 'stricte', false, { langue: l, consigne })

describe('validation stricte : les réponses justes passent, les fausses non', () => {
  for (const [l, type, justes, fausses] of CAS) {
    it(`${l} · ${type} · ${justes[0]}`, () => {
      expect(justes.filter(t => !juge(l, t, type).valide), 'justes refusées').toEqual([])
      expect(fausses.filter(t => juge(l, t, type).valide), 'fausses acceptées').toEqual([])
    })
  }

  it('chaque fragment écrit pour les voix passe dans sa case', () => {
    const cases = { fr: { gn: 'groupe-nominal', gnr: 'groupe-nominal-riche', verbe: 'verbe-transitif', adj: 'adjectif', vers: 'libre' },
      en: { gn: 'nom', gnr: 'groupe-nominal-riche', verbe: 'verbe-transitif', adj: 'article-adj', vers: 'libre' } } as const
    const refus: string[] = []
    let n = 0
    for (const [l, table] of [['fr', RESERVE_FR], ['en', RESERVE_EN]] as const)
      for (const r of Object.values(table))
        for (const [famille, type] of Object.entries(cases[l]))
          for (const t of r[famille as keyof typeof r] as readonly string[]) { n++; const v = juge(l, t, type); if (!v.valide) refus.push(`${l} ${type} · ${t} : ${v.message}`) }
    expect(n).toBeGreaterThan(1300)
    expect(refus).toEqual([])
  })

  it('les exemples affichés passent aussi', () => {
    for (const [l, S] of [['fr', STRUCTURES], ['en', STRUCTURES_EN]] as const)
      for (const c of S.flatMap(s => s.cases)) {
        const ex = c.consigne.match(/ex\s*:\s*(.+)$/i)?.[1].split(/\s*,\s*/).map(e => e.replace(/['"]/g, '')) ?? []
        for (const e of ex) expect(juge(l, e, c.type).valide, `${l} ${c.type} · ${e}`).toBe(true)
      }
  })
})

describe('validation stricte : le reste', () => {
  it('un vers libre a de trois à six mots, et l’Atelier ne compte pas', () => {
    const consigne = STRUCTURES.find(s => s.id === 'vers-libre')!.cases[0].consigne
    for (const t of ['la pluie compte ses clous', 'rien ne sèche', 'pourquoi la mer tremble-t-elle ?']) expect(juge('fr', t, 'libre', consigne).valide, t).toBe(true)
    for (const t of ['la nuit', 'un vers beaucoup trop long pour tenir ici']) expect(juge('fr', t, 'libre', consigne).valide, t).toBe(false)
    expect(juge('fr', 'la nuit', 'libre', consigne).message).toBe('De 3 à 6 mots : tu en as écrit 2.')
    expect(juge('fr', 'la nuit', 'libre').valide).toBe(true)
  })
  it('« souple » et « désactivée » laissent passer ce que « stricte » refuse', () => {
    for (const n of ['souple', 'desactivee'] as const) expect(validerCase('boira le vin', 'verbe-transitif', n).valide).toBe(true)
  })
  it('les verbes sans complément sont les mêmes que ceux du serveur', () => {
    const serveur = readFileSync('api/claude.ts', 'utf8')
    expect(serveur).toContain(`const INTRANSITIF_FR = ${INTRANSITIF_FR}`)
    expect(serveur).toContain(`const INTRANSITIF_EN = ${INTRANSITIF_EN}`)
  })
  it('aucun refus ne parle un jargon, et tous tiennent sur une ligne', () => {
    for (const [l, type, , fausses] of CAS) for (const t of fausses) {
      const m = juge(l, t, type).message ?? ''
      expect(m.length, m).toBeLessThanOrEqual(56)
      expect(m).not.toMatch(/groupe nominal|transitif|noun phrase|Es-tu sûr|Are you sure/)
    }
  })
})
