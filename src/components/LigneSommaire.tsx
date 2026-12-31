import { mono } from '../lib/typo'

/** Une ligne du sommaire : le titre, et dessous ce qu'il faut savoir. La même
 *  au recueil et sur le feuillet qui s'en détache (`FeuilletVoyageur`). */
export default function LigneSommaire({ titre, meta }: { titre: string; meta: string }) {
  return (
    <>
      <span style={{
        fontFamily: "'Bodoni Texte', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.12, letterSpacing: '-0.01em',
        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', paddingBottom: '0.14em',
      }}>
        {titre}
      </span>
      <span style={{ ...mono, display: 'block', fontSize: 15, lineHeight: 1.15, marginTop: 3 }}>{meta}</span>
    </>
  )
}
