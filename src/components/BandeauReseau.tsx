import { useEffect, useState } from 'react'
import { tr } from '../i18n'
import { zoneVivante } from '../lib/a11y'

/**
 * L'état du fil avec la table, dit dans la page et non par-dessus.
 *
 * C'était un badge orange fixé en haut de l'écran, posé SUR l'en-tête : il
 * cachait « Quitter » et le code du salon, et il s'affichait à chaque entrée,
 * le temps normal d'une connexion. Il attend maintenant une seconde et demie
 * — en deçà, il n'y a rien à dire — et prend sa ligne sous l'en-tête.
 */
export default function BandeauReseau({ etat }: { etat: 'connected' | 'connecting' | 'disconnected' | string }) {
  const [montrer, setMontrer] = useState(false)
  const coupe = etat !== 'connected'
  useEffect(() => {
    if (!coupe) { setMontrer(false); return }
    const t = setTimeout(() => setMontrer(true), 1500)
    return () => clearTimeout(t)
  }, [coupe])
  if (!coupe || !montrer) return null
  return (
    <p className="bandeau-reseau" {...zoneVivante}>
      <span aria-hidden className="bandeau-point" />
      {etat === 'disconnected'
        ? tr('Hors ligne — on retente la connexion.', 'Offline — trying to reconnect.')
        : tr('Reconnexion…', 'Reconnecting…')}
    </p>
  )
}
