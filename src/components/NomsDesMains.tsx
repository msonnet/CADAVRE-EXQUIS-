import { mono, phrase } from '../lib/typo'
import { tr } from '../i18n'
import { NOM_MAX } from '../lib/table'

/**
 * Les prénoms des mains, sous les mains des préparatifs.
 *
 * Une ligne par main, dans l'ordre où elles jouent. Facultatifs : une ligne
 * laissée vide garde son numéro, que le champ montre en attente.
 *
 * Les deux préparatifs à plusieurs — le cadavre écrit et le dessiné —
 * l'emploient : recopié deux fois, le champ dériverait.
 */
export default function NomsDesMains({ sieges, noms, onNom }: {
  /** Les indices des sièges humains, de gauche à droite. */
  sieges: number[]
  /** Un prénom par siège (et non par main). */
  noms: string[]
  onNom: (siege: number, valeur: string) => void
}) {
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ ...phrase, marginBottom: 2 }}>
        {tr('Leurs noms, s’ils en veulent un', 'Their names, if they want one')}
      </div>
      {sieges.map((siege, k) => (
        <div key={siege} style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <span aria-hidden style={{ ...mono, fontSize: 20, minWidth: 18 }}>{k + 1}</span>
          <input
            type="text"
            className="champ-net"
            value={noms[siege] ?? ''}
            onChange={e => onNom(siege, e.target.value.slice(0, NOM_MAX))}
            placeholder={`${tr('Joueur', 'Player')} ${k + 1}`}
            aria-label={tr(`Nom de plume de la main ${k + 1}`, `Pen name for hand ${k + 1}`)}
            maxLength={NOM_MAX}
            autoComplete="off"
            // Un prénom prend sa majuscule ; le correcteur, lui, ferait
            // de « Nadja » un « Nadia ».
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            style={{ flex: 1, minWidth: 0, minHeight: 44 }}
          />
        </div>
      ))}
    </div>
  )
}
