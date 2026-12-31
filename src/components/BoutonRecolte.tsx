import { useEffect, useState } from 'react'
import { idDansLaRecolte, recolter, retirerDeLaRecolte } from '../db'
import { mono } from '../lib/typo'
import { tr } from '../i18n'
import type { Case } from '../types'

/**
 * Le bouton qui garde un vers.
 *
 * Il vit dans les coutures, à côté de chaque ligne, parce que c'est là qu'on
 * relit vers par vers — et que c'est en relisant qu'on sait lequel on garde.
 *
 * Il n'ouvre pas de dialogue, ne demande pas de confirmation, ne félicite
 * personne : on garde, on regarde le suivant. Un deuxième appui retire. Le
 * geste doit coûter moins cher que la décision.
 */
export default function BoutonRecolte({
  texte, poemeId, poemeTitre, datePoeme, signature, nbVoix, auteur,
}: {
  texte: string
  poemeId?: string
  poemeTitre?: string | null
  datePoeme?: number
  signature?: string
  nbVoix?: number
  /** Gardé avec le vers : un feuillet relié au carnet doit savoir s'il porte une voix. */
  auteur?: Case['auteur']
}) {
  const [id, setId] = useState<string | undefined>(undefined)
  const [pret, setPret] = useState(false)

  useEffect(() => {
    let annule = false
    idDansLaRecolte(texte)
      .then(v => { if (!annule) { setId(v); setPret(true) } })
      .catch(() => { if (!annule) setPret(true) })
    return () => { annule = true }
  }, [texte])

  async function basculer() {
    if (!pret) return
    try {
      if (id) {
        await retirerDeLaRecolte(id)
        setId(undefined)
      } else {
        const v = await recolter({ texte, poemeId, poemeTitre, datePoeme, signature, nbVoix, auteur })
        setId(v.id)
      }
    } catch { /* le carnet est indisponible — le vers reste lisible, c'est l'essentiel */ }
  }

  const garde = Boolean(id)
  return (
    <button
      type="button"
      // Garder un vers n'est jamais aussi un geste sur ce qui l'entoure : au
      // poème du jour, toucher la feuille démonte les coutures, et le vers
      // qu'on venait de garder disparaissait avec son bouton.
      onClick={e => { e.stopPropagation(); basculer() }}
      aria-pressed={garde}
      aria-label={garde
        ? tr('Gardé. Retirer ce vers du carnet', 'Kept. Remove this line from the notebook')
        : tr('Garder ce vers dans le carnet', 'Keep this line in the notebook')}
      style={{
        ...mono, fontStyle: 'normal', fontSize: 15, lineHeight: 1, letterSpacing: '0.005em', textIndent: 0,
        padding: '3px 7px 5px', cursor: 'pointer', flexShrink: 0,
        border: '2px solid var(--reve-ink)',
        background: garde ? 'var(--reve-ink)' : 'transparent',
        color: garde ? 'var(--reve-bg)' : 'var(--reve-ink)',
      }}
    >
      {garde ? tr('Gardé', 'Kept') : tr('Garder', 'Keep')}
    </button>
  )
}
