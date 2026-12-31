import { useEffect, useState } from 'react'
import type { LienPublication } from '../types'
import { phrase } from '../lib/typo'
import { tr } from '../i18n'
import { dateSignature, libelleEchos, type Echos } from '../lib/galerie'
import { lireEchos } from '../lib/echos'

/**
 * Ce que devient le bouton PUBLIER une fois le feuillet publié.
 *
 * Le bouton redevenait actif deux secondes après « ✓ PUBLIÉ » : rien n'était
 * gardé, le même poème pouvait partir trois fois en galerie, et son auteur
 * ne savait jamais s'il avait été lu. Le feuillet dit maintenant QUAND il a
 * été publié, et ce que la publication a reçu — en petites capitales, la
 * voix d'un « courrier des lecteurs », sans pastille ni compteur rouge.
 *
 * Trois silences, comme le solde de l'encrier : sans identifiant (la base
 * n'a pas rendu la ligne), registre muet, ou rien reçu encore — dans ce
 * dernier cas on le dit en mots, parce que c'est une réponse.
 *
 * Si la base a répondu et que la publication n'y est plus — retirée par son
 * auteur ou par la modération —, `onRetiree` détache le feuillet, et le
 * bouton revient : on peut republier ce qui n'est plus publié.
 */
export default function MentionPublication({ lien, onRetiree }: {
  lien: LienPublication
  onRetiree: () => void
}) {
  const [echos, setEchos] = useState<Echos | null>(null)
  const id = lien.id

  useEffect(() => {
    if (!id) return
    let annule = false
    lireEchos([id]).then(r => {
      if (annule || !r) return
      if (r.absents.has(id)) { onRetiree(); return }
      setEchos(r.echos[id] ?? null)
    })
    return () => { annule = true }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const ligne = echos ? libelleEchos(echos) : ''
  return (
    <p data-publication style={{ ...phrase, margin: 0 }}>
      {tr('Publié en galerie le', 'Published to the gallery on')} {dateSignature(lien.date)}.
      {echos && <span data-echos> {ligne || tr('Pas encore lu', 'Not read yet')}.</span>}
    </p>
  )
}
