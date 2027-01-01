import { useNavigate } from 'react-router-dom'
import PageTransition from './PageTransition'
import { EnTete, Titre } from './Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { insecable, tr } from '../i18n'

/**
 * Un texte de loi : les conditions, la confidentialité. En romain et bien
 * lisible, chaque article sous son filet. On le lit rarement, et jamais par
 * plaisir : rien d'autre que le texte.
 */
export default function TexteLegal({ titre, chapeau, date, sections }: {
  titre: string
  chapeau: string
  date: string
  sections: { titre: string; texte: string }[]
}) {
  const navigate = useNavigate()
  return (
    <PageTransition className="page-carnet relative flex flex-col min-h-dvh safe-top safe-bottom">
      <div style={{ position: 'relative', zIndex: 10 }} className="flex flex-col flex-1">
        <EnTete retour={tr('Retour', 'Back')} onRetour={() => navigate(-1)} />
        <Titre max={66}>{titre}</Titre>
        <p style={{ ...phrase, fontSize: 24, lineHeight: 1.2, margin: '18px 0 6px' }}>{insecable(chapeau)}</p>
        <p style={{ ...mono, fontSize: 17, margin: '0 0 18px' }}>{insecable(date)}</p>
        {sections.map(s => (
          <section key={s.titre} style={{ borderTop: '2px solid var(--reve-ink)', padding: '10px 0 22px' }}>
            <h2 style={{ ...rubrique, margin: '0 0 8px' }}>{insecable(s.titre)}</h2>
            <div style={{ fontFamily: "'Bodoni Texte', serif", fontSize: 17, lineHeight: 1.45, whiteSpace: 'pre-line' }}>{insecable(s.texte)}</div>
          </section>
        ))}
      </div>
    </PageTransition>
  )
}
