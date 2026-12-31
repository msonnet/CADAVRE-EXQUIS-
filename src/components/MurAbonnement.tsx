import { useEffect, useState } from 'react'
import PleinePage from './PleinePage'
import { Action, BarreAction, Titre } from './Interface'
import { mono, phrase, rubrique } from '../lib/typo'
import { tr } from '../i18n'
import {
  achatsDisponibles, lireOffres, souscrire, restaurer,
  lireFlacons, acheterFlacon, type Offre, type OffreFlacon,
} from '../lib/achats'
import { lireAcces, type ActePayant, type MotifRefus } from '../lib/acces'

/**
 * Le mur — s'ouvre quand un joueur demande un acte payant qu'il n'a plus.
 *
 * DEUX portes depuis le 22 septembre, et c'était le manque : l'abonnement
 * seul obligeait à s'engager pour une seule illustration. Le flacon —
 * quelques images achetées une fois, sans reconduction — attrape celui qui
 * ne s'abonnera jamais mais paierait trois euros pour illustrer LE poème
 * qu'il aime. C'est une population bien plus large que celle des abonnés.
 *
 * Le flacon ne paraît que pour les IMAGES : il n'a de sens que si le pack
 * se vide, et à 0,020 $ la partie avec les voix un pack honnête durerait
 * des mois. Les voix restent donc l'abonnement, et rien d'autre.
 *
 * Pas de compte à rebours, pas de rouge criard, pas d'« OFFRE LIMITÉE ».
 * On énonce ce qui est épuisé, ce que chaque porte ouvre, le prix — et on
 * laisse choisir.
 *
 * La mention du prix, de la durée, des conditions et de la restauration
 * n'est pas décorative : Apple l'exige (3.1.2) avant tout achat.
 */

const EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'

/**
 * Pourquoi le mur est ouvert.
 *
 * Les deux premiers sont des REFUS — le joueur a demandé quelque chose et
 * ne l'a pas eu. Le troisième n'en est pas un : il vient des Réglages, où
 * l'on peut remplir son encrier sans rien s'être vu refuser.
 *
 * `MotifRefus` n'est pas élargi pour autant : ce type dit « pourquoi on a
 * dit non », et une visite volontaire n'est pas un non.
 */
export type MotifMur = MotifRefus | 'visite'

export interface MurAbonnementProps {
  visible: boolean
  acte: ActePayant
  motif: MotifMur
  /** Plafond journalier atteint, quand c'est lui qui a fermé la porte. */
  plafond?: number
  onFermer: () => void
  /** Appelé quand l'abonnement vient d'être ouvert : l'appelant relit son état. */
  onEncrierRempli: () => void
}

export default function MurAbonnement({
  visible, acte, motif, plafond, onFermer, onEncrierRempli,
}: MurAbonnementProps) {
  const [offres, setOffres] = useState<Offre[]>([])
  const [flacons, setFlacons] = useState<OffreFlacon[]>([])
  const [enCours, setEnCours] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // Le flacon ne vaut que pour les images, et n'a rien à dire quand c'est le
  // plafond de l'abonné qui a fermé la porte : en acheter n'y changerait
  // rien, elles reviennent demain.
  const flaconPossible = acte === 'image_pro' && motif !== 'plafond_jour'

  useEffect(() => {
    if (!visible) return
    setMessage(null)
    lireOffres().then(setOffres)
    if (flaconPossible) lireFlacons().then(setFlacons)
  }, [visible, flaconPossible])

  const titre = motif === 'plafond_jour'
    ? tr('L’encrier se remplit à minuit', 'The inkwell refills at midnight')
    : motif === 'visite'
      ? tr('Remplir l’encrier', 'Fill the inkwell')
      : tr('L’encrier est sec', 'The inkwell is dry')

  const corps = motif === 'plafond_jour'
    ? tr(
        `Tu as tiré ${plafond ?? 2} grands formats aujourd’hui, le maximum quotidien. Ils reviennent demain, et tout le reste du jeu t’attend d’ici là.`,
        `You’ve drawn ${plafond ?? 2} large formats today, the daily maximum. They come back tomorrow, and the rest of the game is waiting until then.`,
      )
    : motif === 'visite'
      ? tr(
          'Deux façons de remplir, et aucune n’est obligatoire : un flacon d’illustrations, acheté une fois et qui ne s’évapore pas, ou l’abonnement pour qui écrit souvent.',
          'Two ways to fill it, and neither is required: a flask of illustrations, bought once and which does not evaporate, or the subscription for those who write often.',
        )
    : acte === 'image_pro'
      ? tr('Tes illustrations d’essai sont épuisées.', 'Your trial illustrations are used up.')
      : acte === 'partie_ia'
        ? tr('Tes parties d’essai avec les voix de l’IA sont épuisées.', 'Your trial games with the AI voices are used up.')
        : tr('Tes lectures d’essai sont épuisées.', 'Your trial readings are used up.')

  async function acheter(offre: Offre) {
    setEnCours(offre.id)
    setMessage(null)
    const r = await souscrire(offre)
    setEnCours(null)
    if (r === 'ok') { onEncrierRempli(); return }
    if (r === 'annule') return
    setMessage(r === 'indisponible'
      ? tr('Les achats ne sont pas disponibles ici.', 'Purchases aren’t available here.')
      : tr('L’achat n’a pas abouti.', 'The purchase didn’t go through.'))
  }

  /**
   * Attend que le webhook ait crédité le flacon.
   *
   * L'achat rend la main dès qu'Apple a pris l'argent ; les images, elles,
   * sont écrites par le rappel serveur de RevenueCat, qui arrive une
   * poignée de secondes plus tard. Rejouer l'illustration tout de suite la
   * ferait refuser, et le mur se rouvrirait sur un joueur qui vient de
   * payer — la pire séquence possible.
   *
   * On relit donc jusqu'à voir le crédit, une dizaine de secondes au plus.
   * Au-delà on rend la main quand même : le crédit est acquis en base, il
   * arrivera, et mieux vaut un message que l'on comprend qu'une attente
   * sans fin.
   */
  async function attendreLeCredit(avant: number): Promise<boolean> {
    for (let i = 0; i < 12; i++) {
      await new Promise(r => setTimeout(r, 900))
      const etat = await lireAcces()
      if (etat && (etat.flacon?.images ?? 0) > avant) return true
    }
    return false
  }

  async function remplir(f: OffreFlacon) {
    setEnCours(f.id)
    setMessage(null)
    const avant = (await lireAcces())?.flacon?.images ?? 0
    const r = await acheterFlacon(f)
    if (r === 'annule') { setEnCours(null); return }
    if (r !== 'ok') {
      setEnCours(null)
      setMessage(r === 'indisponible'
        ? tr('Les achats ne sont pas disponibles ici.', 'Purchases aren’t available here.')
        : tr('L’achat n’a pas abouti.', 'The purchase didn’t go through.'))
      return
    }
    setMessage(tr('L’encre arrive…', 'The ink is on its way…'))
    const credite = await attendreLeCredit(avant)
    setEnCours(null)
    if (credite) { onEncrierRempli(); return }
    setMessage(tr(
      'Ton achat est enregistré. L’encre apparaîtra d’ici quelques instants.',
      'Your purchase is recorded. The ink will appear in a moment.',
    ))
  }

  async function rendreSonDu() {
    setEnCours('restaurer')
    const ok = await restaurer()
    setEnCours(null)
    if (ok) { onEncrierRempli(); return }
    setMessage(tr('Aucun abonnement à restaurer.', 'No subscription to restore.'))
  }

  const attente = tr('En cours…', 'In progress…')
  const lien = { color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }
  const ferme = motif === 'plafond_jour'
  const achats = achatsDisponibles()

  return (
    <PleinePage visible={visible} titre={titre} fermer={tr('Plus tard', 'Later')} onFermer={onFermer} droite={<span>{tr('L’Encrier', 'The Inkwell')}</span>}>
      <Titre niveau={2}>{titre}</Titre>
      <p style={{ ...phrase, fontSize: 20, margin: '16px 0 0' }}>{corps}</p>

      {!ferme && (
        <ul style={{ ...mono, fontSize: 21, lineHeight: 1.1, listStyle: 'none', padding: 0, margin: '22px 0 0', borderTop: '2px solid' }}>
          {[
            tr('Voix de l’IA illimitées', 'Unlimited AI voices'),
            tr('Lectures de dessins illimitées', 'Unlimited drawing readings'),
            tr('2 illustrations grand format par jour', '2 large-format illustrations a day'),
          ].map(l => <li key={l} className="ligne-liste" style={{ padding: '9px 0 11px' }}>{l}</li>)}
        </ul>
      )}

      {!ferme && !achats && (
        <p style={{ ...phrase, margin: '20px 0 0' }}>
          {/* Le repli du web nomme les deux portes : taire l'une reviendrait
              à annoncer dans les Règles une chose introuvable. */}
          {flaconPossible
            ? tr(
                'Les flacons et l’abonnement s’ouvrent depuis l’application iPhone ou Android.',
                'Flasks and the subscription open from the iPhone or Android app.',
              )
            : tr(
                'L’abonnement s’ouvre depuis l’application iPhone ou Android.',
                'The subscription opens from the iPhone or Android app.',
              )}
        </p>
      )}
      {!ferme && achats && !offres.length && (
        <p style={{ ...phrase, margin: '20px 0 0' }}>{tr('Chargement des offres…', 'Loading offers…')}</p>
      )}

      {!ferme && achats && offres.length > 0 && (
        <div style={{ marginTop: 24, display: 'grid', gap: 6 }}>
          {offres.map(o => (
            <button key={o.id} type="button" className="btn-primaire w-full" onClick={() => acheter(o)} disabled={enCours !== null}
              style={{ justifyContent: 'space-between', minHeight: 66 }}>
              <span style={{ ...rubrique, fontSize: 30 }}>{enCours === o.id ? attente : o.prix}</span>
              <span>{o.periode === 'an' ? tr('par an', 'per year') : tr('par mois', 'per month')}</span>
            </button>
          ))}
        </div>
      )}

      {/*
        La seconde porte vient APRÈS l'abonnement : il est la meilleure
        affaire pour qui reviendra. Pas de comparatif, pas de « meilleure
        valeur » : deux propositions, et le joueur sait compter.
      */}
      {flaconPossible && achats && flacons.length > 0 && (
        <>
          <h3 style={{ ...rubrique, margin: '28px 0 8px' }}>{tr('Ou un flacon', 'Or a flask')}</h3>
          {flacons.map(f => (
            <button key={f.id} type="button" className="btn-second" onClick={() => remplir(f)} disabled={enCours !== null}>
              <span>{enCours === f.id ? attente : `${f.images} illustrations`}</span>
              <span>{f.prix}</span>
            </button>
          ))}
          <p style={{ ...phrase, margin: '6px 0 0' }}>
            {tr('Achat unique, sans reconduction. L’encre ne s’évapore pas.', 'One-time purchase, no renewal. The ink does not evaporate.')}
          </p>
        </>
      )}

      {message && <p role="status" style={{ ...phrase, fontSize: 20, margin: '18px 0 0' }}>{message}</p>}

      {!ferme && achats && (
        <button type="button" className="btn-second" onClick={rendreSonDu} disabled={enCours !== null} style={{ marginTop: 22 }}>
          {enCours === 'restaurer' ? attente : tr('Restaurer mes achats', 'Restore purchases')}
        </button>
      )}

      <div style={{ ...phrase, fontStyle: 'normal', fontSize: 15.5, lineHeight: 1.4, margin: '22px 0 26px', display: 'grid', gap: 10 }}>
        <p style={{ margin: 0 }}>
          {tr(
            'Le jeu reste entier sans abonnement : écrire à plusieurs, dessiner, publier en galerie ne demandent rien.',
            'The game stays whole without a subscription: writing together, drawing and publishing to the gallery ask for nothing.',
          )}
        </p>
        {!ferme && (
          <>
            <p style={{ margin: 0 }}>
              {tr(
                'Abonnement reconductible. Il se renouvelle sauf résiliation au moins 24 h avant la fin de la période en cours, depuis les réglages de ton compte.',
                'Auto-renewing subscription. It renews unless cancelled at least 24 h before the end of the current period, from your account settings.',
              )}
            </p>
            {/*
              Trois liens et non deux. L'EULA d'Apple est une licence
              LOGICIELLE — celle que la guideline 3.1.2 attend auprès d'un
              abonnement. Elle ne dit rien du contenu, et c'est la 1.2 qui
              exige l'autre texte : les deux sont nécessaires.
            */}
            <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '12px 18px' }}>
              <a href="/conditions" style={lien}>{tr('Conditions d’utilisation', 'Terms of use')}</a>
              <a href={EULA} target="_blank" rel="noreferrer" style={lien}>{tr('Licence', 'Licence')}</a>
              <a href="/privacy" style={lien}>{tr('Confidentialité', 'Privacy')}</a>
            </p>
          </>
        )}
      </div>

      <BarreAction>
        <Action onClick={onFermer}>{tr('Plus tard', 'Later')}</Action>
      </BarreAction>
    </PleinePage>
  )
}
