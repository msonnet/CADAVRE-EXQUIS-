import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { useReve } from '../reve'
import { Action, BarreAction, EnTete, Titre } from '../components/Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { tr } from '../i18n'
import { ESSAI_OFFERT, ENCRIER_HEBDO } from '../lib/reserves'

interface Ligne { label: string; detail: string; exemple?: string }
interface Section {
  id: string
  label: string
  intro: string
  groupes: { titre?: string; lignes: Ligne[] }[]
  pied?: string
}

/**
 * Ce que l'encrier compte, et ce qu'il ne compte pas.
 *
 * L'ordre est celui où le joueur les rencontre : d'abord ce qui est
 * gratuit — c'est l'essentiel du jeu et il doit venir en premier — puis les
 * trois actes comptés, puis les réserves, de la plus offerte à la plus
 * engageante.
 *
 * On ne cite AUCUN prix : il dépend du pays, il change, et le magasin
 * l'affiche lui-même au moment de l'achat. Une page de règles qui annonce
 * « 4,99 € » vieillit mal et ment à qui vit ailleurs.
 */
const ENCRIER: Ligne[] = [
  {
    label: tr('Ce qui ne coûte rien', 'What costs nothing'),
    detail: tr(
      "Écrire à plusieurs, dessiner, publier en galerie, relire ses poèmes, composer son recueil, donner sa main au poème du jour : rien de tout cela n'est compté, et rien ne le sera.",
      'Writing together, drawing, publishing to the gallery, rereading your poems, composing your collection, giving your hand to the poem of the day: none of it is counted, and none of it will be.',
    ),
  },
  {
    label: tr('Ce qui est compté', 'What is counted'),
    detail: tr(
      "Trois gestes seulement appellent une machine qui me facture : une illustration grand format, une partie où les voix de l'IA écrivent, la lecture surréaliste d'un dessin. Ce sont les seuls que l'encrier mesure.",
      'Only three acts call a machine that bills me: a large-format illustration, a game where the AI voices write, the surrealist reading of a drawing. Those are the only ones the inkwell measures.',
    ),
  },
  {
    // Les nombres viennent d'`ESSAI_OFFERT` et non de la phrase. Écrits en
    // toutes lettres ils annonçaient encore « cinq illustrations » le jour
    // où la réserve est passée à deux — la faute même que le lot 9 a
    // corrigée ailleurs, et ici elle se lirait comme une promesse non tenue.
    label: tr("L'essai, une fois", 'The trial, once'),
    detail: tr(
      `À ta première partie, ton encrier est plein : ${ESSAI_OFFERT.images} illustrations, ${ESSAI_OFFERT.parties} parties avec les voix, ${ESSAI_OFFERT.lectures} lectures de dessin. De quoi voir exactement ce que tout cela vaut, sans rien donner.`,
      `At your first game, your inkwell is full: ${ESSAI_OFFERT.images} illustrations, ${ESSAI_OFFERT.parties} games with the voices, ${ESSAI_OFFERT.lectures} drawing readings. Enough to see exactly what it is worth, without giving anything.`,
    ),
  },
  {
    /*
      « L'ENCRIER SE REMPLIT » et non « L'ENCRIER » tout court : la section
      entière porte déjà ce nom, et une ligne « L'ENCRIER » à l'intérieur
      d'une section « L'ENCRIER » ne dirait rien. Formulée en ACTION, elle
      se lit sans ambiguïté et reprend mot pour mot ce que le mur annonce
      déjà quand le plafond du jour tombe : « L'encrier se remplit à
      minuit ».
    */
    label: tr('L’encrier se remplit', 'The inkwell refills'),
    detail: tr(
      `Puis, ${ENCRIER_HEBDO.parties} partie avec les voix te revient chaque semaine, gratuitement et sans fin. L'encrier n'est jamais vraiment sec.`,
      `Then ${ENCRIER_HEBDO.parties} game with the voices comes back to you every week, free and without end. The inkwell is never truly dry.`,
    ),
  },
  {
    label: tr('Le flacon', 'The flask'),
    detail: tr(
      "Des illustrations achetées à l'unité, quand tu en veux. Achat unique, aucune reconduction, et l'encre ne s'évapore pas : ce que tu n'utilises pas t'attend.",
      'Illustrations bought by the handful, when you want them. One-time purchase, no renewal, and the ink does not evaporate: what you do not use waits for you.',
    ),
  },
  {
    label: tr("L'abonnement", 'The subscription'),
    detail: tr(
      "Voix de l'IA et lectures de dessins sans compter, deux illustrations grand format par jour. Pour qui écrit souvent ; les autres n'en ont pas besoin.",
      'AI voices and drawing readings without counting, two large-format illustrations a day. For those who write often; the others do not need it.',
    ),
  },
]

const SECTIONS: Section[] = [
  {
    id: 'ecrit', label: tr('Cadavre écrit', 'Written cadavre'),
    intro: tr("Chaque joueur écrit un morceau de phrase ou de vers, sans voir ce que l'autre a écrit. Le poème révélé à la fin est toujours une surprise.", 'Each player writes a piece of a sentence or a line, without seeing what the other wrote. The poem revealed at the end is always a surprise.'),
    groupes: [
      { titre: tr('Structures', 'Structures'), lignes: [
        { label: tr('Phrase courte', 'Short sentence'), detail: tr('Trois morceaux : sujet, verbe, complément.', 'Three pieces: subject, verb, complement.'), exemple: tr("L'ombre / glisse / dans la nuit froide", 'The shadow / slides / through the cold night') },
        { label: tr('Phrase étoffée', 'Full sentence'), detail: tr('Cinq morceaux, la forme de Breton et de ses amis.', 'Five pieces, the form of Breton and his friends.'), exemple: tr('Le cadavre exquis boira le vin nouveau', 'The exquisite corpse will drink the new wine') },
        { label: tr('Vers libre', 'Free verse'), detail: tr('De quatre à douze vers, sans contrainte.', 'From four to twelve lines, no constraint.') },
      ] },
      { titre: tr('Visibilité', 'Visibility'), lignes: [
        { label: tr('Aveugle', 'Blind'), detail: tr('Tu écris dans le vide total. La forme la plus surréaliste.', 'You write into the void. The most surrealist form.') },
        { label: tr('Dernier mot', 'Last word'), detail: tr('Un seul mot de la case précédente dépasse du pli. Juste assez pour raccrocher quelque chose.', 'A single word of the previous part shows under the fold. Just enough to latch onto something.') },
        { label: tr('Dernière case', 'Last slot'), detail: tr('La case précédente est visible en entier. Le poème sera plus cohérent, et moins surprenant.', 'The whole previous part is visible. The poem will be more coherent, and less surprising.') },
      ] },
      { titre: tr('Rythme', 'Pace'), lignes: [
        { label: tr('Libre', 'Free'), detail: tr('Pas de limite de temps. Prends le temps qu’il faut.', 'No time limit. Take all the time you need.') },
        { label: tr('Hypnotique', 'Hypnotic'), detail: tr('Trente secondes par case. À zéro, le morceau se plie de lui-même, ou une voix intérieure le complète.', 'Thirty seconds per part. At zero, the piece folds itself, or an inner voice completes it.') },
      ] },
    ],
  },
  {
    id: 'dessine', label: tr('Cadavre dessiné', 'Drawn cadavre'),
    intro: tr("Chaque joueur dessine une part du corps sur une bande de papier, sans voir les autres. Le corps révélé à la fin est lu à voix haute par une intelligence artificielle.", 'Each player draws a part of the body on a band of paper, without seeing the others. The body revealed at the end is given a surrealist reading by an artificial intelligence.'),
    groupes: [{ titre: tr('Le raccord', 'The join'), lignes: [
      { label: tr('Raccord', 'Joined'), detail: tr("Un liseré du morceau précédent reste visible. Assez pour raccorder les corps, pas assez pour tout voir.", 'A sliver of the previous piece stays visible. Enough to join the bodies, not enough to see everything.') },
      { label: tr('Aveugle', 'Blind'), detail: tr("Chaque bande commence dans l'obscurité. Le monstre prend forme par hasard.", 'Each band begins in darkness. The monster takes shape by chance.') },
    ] }],
  },
  {
    id: 'atelier', label: tr("L'Atelier", 'The Workshop'),
    intro: tr("Seul avec les voix. Tu écris avec elles un poème dont tu ne vois jamais l'ensemble : ni leurs vers, ni les tiens déjà passés.", 'Alone with the voices. You write a poem with them that you never see in full: neither their lines, nor your own past ones.'),
    groupes: [{ lignes: [
      { label: tr('Le médium', 'The medium'), detail: tr('Tu ouvres le poème et tu le refermes. Entre les deux, la main te revient tous les deux à trois vers environ. Plus tu convoques de voix, plus tes retours se réduisent à un mot ou deux.', 'You open the poem and you close it. In between, the pen returns to you every two or three lines or so. The more voices you summon, the more your turns shrink to a word or two.') },
      { label: tr('Les voix', 'The voices'), detail: tr('Tu choisis combien en convoquer, de 0 à 46. Elles écrivent les vers entre tes tours.', 'You choose how many to summon, from 0 to 46. They write the lines between your turns.') },
      { label: tr('Seul', 'Alone'), detail: tr('Sans aucune voix, tu écris tous les vers sans jamais te relire. Le jeu se joue alors contre ta propre mémoire.', 'With no voices, you write every line without ever rereading. The game is then played against your own memory.') },
      { label: tr("L'écho", 'The echo'), detail: tr('Le dernier mot du vers précédent dépasse du pli. Sans l’écho, rien ne dépasse, ni pour toi, ni pour les voix.', 'The last word of the previous line shows under the fold. Without the echo, nothing shows, neither for you nor for the voices.') },
    ] }],
  },
  {
    // Il vient après les trois modes : on n'y ouvre pas une partie, on ajoute
    // une main à celle de tout le monde.
    id: 'jour', label: tr('Le poème du jour', 'The poem of the day'),
    intro: tr('Un seul poème, écrit par toutes les mains qui passent. Tu en écris un vers, et du précédent tu ne vois que le dernier mot. Il se referme à minuit : tu découvres alors entre qui le sort t’a mis.', 'A single poem, written by every hand that passes. You write one line of it, and of the one before you see only the last word. It closes at midnight: you then discover between whom chance placed you.'),
    groupes: [{ lignes: [
      { label: tr('Une main, un vers', 'One hand, one line'), detail: tr('Tu n’écris qu’une fois par jour. La longueur du poème compte les gens venus, et non les bavards.', 'You write only once a day. The poem’s length counts the people who came, not the talkative ones.') },
      { label: tr('L’amorce', 'The seed'), detail: tr('Le premier à passer reçoit quelques mots donnés par le jour. Il ouvre le poème.', 'The first to pass receives a few words given by the day. They open the poem.') },
      { label: tr('L’écho', 'The echo'), detail: tr('Ensuite, chaque main ne voit que le dernier mot de celle qui précède.', 'After that, each hand sees only the last word of the one before.') },
      { label: tr('Le scellement', 'The sealing'), detail: tr('À minuit le poème se ferme. S’il a reçu moins de cinq vers, des voix le complètent : elles aussi n’ont vu qu’un mot.', 'At midnight the poem closes. If it received fewer than five lines, voices complete it: they too saw only one word.') },
    ] }],
  },
  {
    // Un joueur qui découvre la réserve AU MOMENT DU REFUS croit à un piège ;
    // ici, il l'apprend avant.
    id: 'encrier', label: tr("L'Encrier", 'The Inkwell'),
    intro: tr('Le jeu est gratuit et entier. Trois gestes seulement appellent une machine qui coûte de l’argent réel : l’encrier compte ceux-là, et rien d’autre.', 'The game is free and whole. Only three acts call a machine that costs real money: the inkwell counts those, and nothing else.'),
    groupes: [{ lignes: ENCRIER }],
    pied: tr('Aucune publicité, aucun pisteur, aucune donnée vendue. Le prix est celui qu’affiche ton magasin au moment de l’achat.', 'No advertising, no trackers, no data sold. The price is the one your store shows at the moment of purchase.'),
  },
]

const texte = { ...phrase, fontSize: 18, lineHeight: 1.32, margin: 0 } as const

/** Une rubrique dépliée : ce qu'il faut savoir, puis chaque mot du jeu et son sens. */
function Contenu({ section }: { section: Section }) {
  const navigate = useNavigate()
  return (
    <div style={{ padding: '2px 0 22px' }}>
      <p style={{ ...texte, fontSize: 21, lineHeight: 1.25 }}>{section.intro}</p>
      {section.groupes.map((g, i) => (
        <div key={i} style={{ marginTop: 18 }}>
          {g.titre && <h3 style={{ ...rubrique, margin: '0 0 6px' }}>{g.titre}</h3>}
          <dl style={{ margin: 0 }}>
            {g.lignes.map(l => (
              <div key={l.label} style={{ borderTop: '1px solid var(--reve-ink)', padding: '8px 0 12px' }}>
                <dt style={{ ...mono, fontSize: 21, lineHeight: 1.1, marginBottom: 3 }}>{l.label}</dt>
                <dd style={texte}>{l.detail}{l.exemple && <span style={{ display: 'block' }}>« {l.exemple} »</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      {section.pied && <p style={{ ...mono, fontSize: 17, lineHeight: 1.25, margin: '6px 0 0' }}>{section.pied}</p>}
      {section.id === 'dessine' && (
        <p style={{ ...mono, fontSize: 17, lineHeight: 1.25, margin: '6px 0 0' }}>
          {tr('« Le cadavre exquis boira le vin nouveau » : Breton, Éluard, Morise, Man Ray, 1925.', '“The exquisite corpse will drink the new wine”: Breton, Éluard, Morise, Man Ray, 1925.')}
        </p>
      )}
      {section.id === 'jour' && (
        <button type="button" className="btn-second" onClick={() => navigate('/poeme-du-jour')}>{tr('Donner ma main aujourd’hui', 'Give my hand today')}</button>
      )}
    </div>
  )
}

export default function Aide() {
  const navigate = useNavigate()
  const seance = useReve()
  const encre = seance?.ambiance.ink ?? '#0f0805'

  const [ouvert, setOuvert] = useState<string[]>([])
  function toggle(id: string) {
    setOuvert(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Retour', 'Back')} onRetour={() => navigate(-1)} />
        <Titre max={88}>{tr('Comment jouer', 'How to play')}</Titre>
        <p style={{ ...texte, margin: '16px 0 20px' }}>
          {tr("Un jeu inventé par les surréalistes à Paris, dans les années 1920. Chacun ajoute un morceau sans voir ceux des autres. À la fin, on déplie la feuille.", 'A game invented by the surrealists in Paris in the 1920s. Each adds a piece without seeing the others’. At the end, the sheet is unfolded.')}
        </p>

        {SECTIONS.map(section => {
          const isOpen = ouvert.includes(section.id)
          return (
            <div key={section.id} style={{ borderTop: `2px solid ${encre}` }}>
              {/* Le bouton dans un `h2`, la forme de l'accordéon : chaque
                  rubrique est un titre que le lecteur d'écran trouve. */}
              <h2 style={{ margin: 0 }}>
                <button
                  type="button" onClick={() => toggle(section.id)} aria-expanded={isOpen} aria-controls={`regle-${section.id}`}
                  style={{ width: '100%', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, minHeight: 56, padding: '9px 0 13px', textAlign: 'left', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
                >
                  <span style={{ ...rubrique, fontSize: 'min(31px, 8vw)' }}>{section.label}</span>
                  <span style={{ ...mono, fontSize: 17, flexShrink: 0 }}>{isOpen ? tr('Fermer', 'Close') : tr('Lire', 'Read')}</span>
                </button>
              </h2>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={`regle-${section.id}`}
                    initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    style={{ overflow: 'hidden' }}
                  >
                    <Contenu section={section} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}

        <button type="button" className="btn-second" onClick={() => navigate('/config-dessin')}>{tr('Dessiner un cadavre', 'Draw a cadavre')}</button>
        <BarreAction>
          <Action onClick={() => navigate('/config')} note={tr('un cadavre', 'a cadavre')}>{tr('Écrire', 'Write')}</Action>
        </BarreAction>
      </div>
    </PageTransition>
  )
}
