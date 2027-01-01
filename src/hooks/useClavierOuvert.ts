import { useState, useEffect } from 'react'

/** Le clavier est-il là ? 120 px de marge : les barres d'outils d'iOS n'en sont
 *  pas un. L'échelle compte, sinon agrandir la page à deux doigts passe pour
 *  un clavier. */
const clavierLa = (vv: VisualViewport) => window.innerHeight - vv.height * (vv.scale || 1) > 120

/*
  Le clavier est aussi dit à la feuille de style, sur <html> : l'action, l'aide
  et l'en-tête se tassent au même endroit pour tous les écrans. Une seule
  écoute, posée une fois pour toutes — un écran qui s'en va n'a rien à rendre.
*/
if (typeof window !== 'undefined' && window.visualViewport) {
  const vv = window.visualViewport
  vv.addEventListener('resize', () => document.documentElement.toggleAttribute('data-clavier', clavierLa(vv)))
}

/**
 * Détecte l'ouverture du clavier virtuel via visualViewport.
 * iOS ne réduit pas 100dvh quand le clavier s'ouvre : un layout qui pousse
 * son CTA en bas de page le retrouve masqué. Quand ce hook renvoie true,
 * la page replie ses espaceurs pour remonter le bouton au-dessus du clavier.
 */
export function useClavierOuvert(): boolean {
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const mesurer = () => setOuvert(clavierLa(vv))
    vv.addEventListener('resize', mesurer)
    mesurer()
    return () => vv.removeEventListener('resize', mesurer)
  }, [])

  return ouvert
}
