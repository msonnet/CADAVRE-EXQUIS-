import { emporterFichier, blobDe, type Issue } from '../lib/emporter'
import { tr } from '../i18n'
import { lienPublic, PROD_API } from '../lib/apiBase'
import {
  A4, MARGE, SERRE, STORY, composerAffichePoeme, composerAfficheDessin, police, invitationDuJour, texteDuPartage,
  CHEMIN_INVITATION, type Affiche, type Format, type Mesure,
} from '../lib/affiche'
import { cadavreDuPoeme, gravure, poserCadavre } from '../reve'
// Toutes les sorties passent par `emporterFichier` : en natif, la feuille
// de partage du système ; dans un navigateur, `navigator.share` ou le
// téléchargement. Voir `lib/emporter.ts` — c'est là qu'est la panne corrigée.

/** Ce qu'on met sur une affiche. */
export interface OptsAffiche {
  type: 'poeme' | 'dessin'
  titre: string
  texte?: string
  imageDataUrl?: string
  bg: string
  ink: string
  date?: number
  invitation?: string
  /** L'identifiant du poème : son cadavre gravé en vient, le même partout. */
  seed?: string
}

// L'adresse imprimée : le domaine seul, qu'on lit et qu'on retient. Elle
// vient de `PROD_API` — le jour où le domaine définitif remplacera la bêta,
// l'affiche suivra sans qu'on la cherche ici.
const LIEN_MARQUE = PROD_API.replace(/^https?:\/\//, '')

/**
 * Ce que la feuille de partage emporte avec le fichier : l'invitation et un
 * lien vers le poème du jour. Elle ne recevait qu'un fichier et un titre —
 * sur une messagerie, le destinataire avait une vidéo et rien sur quoi
 * appuyer.
 */
export function texteAccompagnant(invitation?: string): string {
  return texteDuPartage(invitation ?? invitationDuJour(), lienPublic(CHEMIN_INVITATION))
}

// ─────────────────────────────────────────────────────────────────────────────
// L'affiche. Sa composition est dans `lib/affiche.ts`, où elle se mesure sans
// canevas ; ici on ne fait que l'imprimer.
// ─────────────────────────────────────────────────────────────────────────────

type Toile = CanvasRenderingContext2D & { letterSpacing?: string }

/** Pose la police et son approche. Sans `letterSpacing` (vieux Safari), la mesure suit : rien ne déborde. */
function ecrireEn(ctx: Toile, fonte: string, serre: number) {
  ctx.font = fonte
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(serre * Number(/(\d+)px/.exec(fonte)?.[1] ?? 0)).toFixed(2)}px`
}

const mesureDe = (ctx: Toile): Mesure => (texte, fonte, serre) => { ecrireEn(ctx, fonte, serre); return ctx.measureText(texte).width }

async function prechargerPolices() {
  try {
    const d = document as Document & { fonts?: FontFaceSet }
    if (!d.fonts) return
    await Promise.all((['bodoni', 'italique', 'gothique', 'phrase'] as const).map(l => d.fonts!.load(police(l, 60), 'Éàœ').catch(() => [])))
    await d.fonts.ready
  } catch { /* la police de repli */ }
}

function chargerImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => {
      // Retry sans CORS uniquement pour les data: URL et le same-origin :
      // une image cross-origin chargée sans CORS « tainte » le canvas et
      // fait échouer toDataURL() plus loin (SecurityError silencieuse).
      const crossOriginHttp = /^https?:/i.test(src) && !src.startsWith(location.origin)
      if (crossOriginHttp) { reject(new Error(`image CORS inaccessible : ${src.slice(0, 80)}`)); return }
      const img2 = new Image()
      img2.onload = () => resolve(img2)
      img2.onerror = reject
      img2.src = src
    }
    img.src = src
  })
}

/** Le grain du papier : à peine, et toujours le même. */
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, ink: string) {
  let g = 7
  const alea = () => (g = (g * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : ink
    ctx.globalAlpha = 0.015 + alea() * 0.025
    ctx.fillRect(alea() * w, alea() * h, 1, 1)
  }
  ctx.globalAlpha = 1
}

interface Composee { affiche: Affiche; image: HTMLImageElement | null; gravures: HTMLImageElement[] }

async function composer(opts: OptsAffiche, format: Format): Promise<Composee> {
  await prechargerPolices()
  const mesurer = mesureDe(document.createElement('canvas').getContext('2d')!)
  let image: HTMLImageElement | null = null
  if (opts.imageDataUrl) {
    try { image = await chargerImage(opts.imageDataUrl) } catch { /* le poème part sans elle */ }
  }
  const e = {
    titre: opts.titre, texte: opts.texte,
    image: image ? { w: image.naturalWidth || image.width, h: image.naturalHeight || image.height } : null,
  }
  const affiche = opts.type === 'poeme' ? composerAffichePoeme(e, mesurer, format) : composerAfficheDessin(e, mesurer, format)
  let gravures: HTMLImageElement[] = []
  if (affiche.cadavre) {
    const c = cadavreDuPoeme(opts.seed ?? opts.texte ?? '')
    try { gravures = await Promise.all([c.tete, c.corps, c.jambes].map(m => chargerImage(gravure(m.id)))) } catch { /* sans gravure */ }
  }
  return { affiche, image, gravures }
}

/** L'affiche sans son pied : la vidéo la découpe en bandes, le pied arrive ensuite. */
function imprimer(ctx: Toile, c: Composee, opts: OptsAffiche) {
  const { affiche: a, image, gravures } = c
  const f = a.format
  ctx.fillStyle = opts.bg
  ctx.fillRect(0, 0, f.w, f.h)
  grain(ctx, f.w, f.h, opts.ink)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = opts.ink

  ecrireEn(ctx, police('gothique', 44), 0)
  ctx.textAlign = 'left'
  ctx.fillText(tr('Cadavre exquis', 'Exquisite corpse'), MARGE, f.entete)
  if (opts.date) {
    ctx.textAlign = 'right'
    ctx.fillText(new Date(opts.date).toLocaleDateString(tr('fr-FR', 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric' }), f.w - MARGE, f.entete)
    ctx.textAlign = 'left'
  }
  ctx.fillRect(MARGE, f.contenuHaut - 13, f.w - 2 * MARGE, 13)

  // Le cadavre gravé, coupé au pli comme à l'écran, et au ras du pied.
  if (a.cadavre && gravures.length === 3) {
    const { x, y, u, bas } = a.cadavre
    const cadavre = cadavreDuPoeme(opts.seed ?? opts.texte ?? '')
    const pose = poserCadavre(cadavre)
    ;(['tete', 'corps', 'jambes'] as const).forEach((p, i) => {
      const q = pose[p]
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, f.w, p === 'tete' && cadavre.corps.etroit ? y + (q.y + q.h * q.m.bas[1] + 4) * u : bas)
      ctx.clip()
      ctx.drawImage(gravures[i], x + q.x * u, y + q.y * u, q.l * u, q.h * u)
      ctx.restore()
    })
  }

  if (a.image && image) {
    const { x, y, w, h, tourner } = a.image
    if (tourner) {
      // Le rouleau : une image très horizontale couchée verticalement.
      ctx.save()
      ctx.translate(x + w / 2, y + h / 2)
      ctx.rotate(-Math.PI / 2)
      ctx.drawImage(image, -h / 2, -w / 2, h, w)
      ctx.restore()
    } else {
      ctx.drawImage(image, x, y, w, h)
    }
  }
  if (a.debout) {
    const { lignes, taille, x, bas } = a.debout
    ctx.save()
    ctx.translate(x, bas)
    ctx.rotate(-Math.PI / 2)
    ecrireEn(ctx, police('bodoni', taille), SERRE.bodoni)
    lignes.forEach((l, i) => ctx.fillText(l, 0, taille * (0.74 + i * 0.86)))
    ctx.restore()
  }

  // Les plis : une ligne claire, et son ombre au-dessus.
  const dansImage = (y: number) => !!a.image && y < a.image.y + a.image.h - 2
  a.bandes.forEach((b, i) => {
    if (i === 0 || dansImage(b.haut)) return
    const ombre = ctx.createLinearGradient(0, b.haut - 26, 0, b.haut)
    ombre.addColorStop(0, 'rgba(0,0,0,0)')
    ombre.addColorStop(1, 'rgba(0,0,0,0.13)')
    ctx.fillStyle = ombre
    ctx.fillRect(0, b.haut - 26, f.w, 26)
    ctx.fillStyle = 'rgba(255,255,255,0.42)'
    ctx.fillRect(0, b.haut, f.w, 2)
  })

  ctx.fillStyle = opts.ink
  for (const l of a.lignes) {
    ecrireEn(ctx, police(l.lettre, l.taille), SERRE[l.lettre])
    // La Bodoni serrée commence un rien à droite de sa boîte : on la ramène au filet.
    ctx.fillText(l.texte, l.x + SERRE[l.lettre] * l.taille * 0.6, l.y)
  }
}

/** Le pied : un aplat d'encre, l'invitation et l'adresse. */
function pied(ctx: Toile, opts: OptsAffiche, f: Format, decalage = 0) {
  const invitation = opts.invitation ?? invitationDuJour()
  ctx.fillStyle = opts.ink
  ctx.fillRect(0, f.contenuBas + decalage, f.w, f.h - f.contenuBas + 2)
  ctx.fillStyle = opts.bg
  ctx.textAlign = 'left'
  const seule = f.lien !== f.invitation
  const place = seule ? f.w - 2 * MARGE : f.w * 0.54
  let taille = 72
  do { taille -= 2; ecrireEn(ctx, police('phrase', taille), 0) } while (taille > 26 && ctx.measureText(invitation).width > place)
  ctx.fillText(invitation, MARGE, f.invitation + decalage)
  ecrireEn(ctx, police('gothique', seule ? 38 : 32), 0)
  if (!seule) ctx.textAlign = 'right'
  ctx.fillText(LIEN_MARQUE, seule ? MARGE : f.w - MARGE, f.lien + decalage)
  ctx.textAlign = 'left'
}

function toile(w: number, h: number): [HTMLCanvasElement, Toile] {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  return [canvas, canvas.getContext('2d')! as Toile]
}

export async function genererImageStory(opts: OptsAffiche): Promise<string> {
  const c = await composer(opts, STORY)
  const [canvas, ctx] = toile(STORY.w, STORY.h)
  imprimer(ctx, c, opts)
  pied(ctx, opts, STORY)
  return canvas.toDataURL('image/png')
}

// Génère l'affiche 9:16 puis la partage via la feuille native (ou la télécharge en repli).
export async function partagerStory(opts: OptsAffiche, nomFichier = 'cadavre-exquis'): Promise<Issue> {
  const url = await genererImageStory(opts)
  // En repli de téléchargement on ne touche pas au presse-papiers :
  // `usePartage` y a déjà mis le poème ET l'invitation, pendant que le geste
  // était frais.
  return emporterFichier({
    nom: `${nomFichier}.png`, blob: await blobDe(url), titre: 'Cadavre Exquis',
    texte: texteAccompagnant(opts.invitation),
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// La vidéo : l'affiche en bandes désaccordées, qui se rejoignent une à une.
// Dégradation : renvoie null si l'appareil ne sait pas encoder → l'appelant retombe sur l'affiche fixe.
// ─────────────────────────────────────────────────────────────────────────────

function pickVideoMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  const cands = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ]
  for (const m of cands) {
    try { if (MediaRecorder.isTypeSupported(m)) return m } catch { /* ignore */ }
  }
  return null
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))

// Partition de la révélation — un rideau de théâtre qui se lève (la mineur, cohérent avec l'app)
// Partition composée en direction sonore (Fable 5) : nappe qui enfle → battement → éclosion → plume → impact → résonance.
function scoreRevelation(ac: AudioContext, dest: AudioNode, variant: 'poeme' | 'dessin' = 'poeme') {
  const t0 = ac.currentTime
  const filtre = ac.createBiquadFilter()
  filtre.type = 'lowpass'; filtre.frequency.value = 2400
  filtre.connect(dest)
  const note = (freq: number, start: number, dur: number, peak: number) => {
    const o = ac.createOscillator(), g = ac.createGain()
    o.type = 'sine'; o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, t0 + start)
    g.gain.exponentialRampToValueAtTime(peak, t0 + start + Math.min(0.04, dur * 0.2))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur)
    o.connect(g); g.connect(filtre); o.start(t0 + start); o.stop(t0 + start + dur + 0.05)
  }

  // III. Éclosion — accord la mineur add9 arpégé
  const eclosion = (decal: number) => {
    note(220, decal, 3.2, 0.070); note(261.6, decal + 0.06, 3.0, 0.060)
    note(329.6, decal + 0.12, 2.8, 0.060); note(493.9, decal + 0.20, 2.6, 0.045)
    note(659.3, decal + 0.30, 2.2, 0.030); note(1318.5, decal + 0.41, 0.9, 0.018)
  }

  if (variant === 'dessin') {
    // Trois vagues graves aux départs de bandes
    note(110, 0.80, 1.4, 0.04); note(110, 2.15, 1.4, 0.04); note(110, 3.50, 1.4, 0.04)
    eclosion(4.62)
    note(880, 4.70, 0.06, 0.013); note(987.8, 5.06, 0.06, 0.011)
    note(220, 5.30, 1.2, 0.022)
    return
  }

  // I. La nappe qui enfle
  note(55, 0.40, 3.4, 0.050); note(110, 0.80, 3.0, 0.045); note(110.7, 1.20, 2.6, 0.035)
  note(164.8, 1.90, 2.0, 0.040); note(220, 2.60, 1.1, 0.045)
  // II. Le battement
  note(82.4, 3.42, 0.18, 0.050)
  // III. L'éclosion
  eclosion(3.64)
  // IV. La plume
  note(880, 3.72, 0.06, 0.015); note(987.8, 3.98, 0.06, 0.013); note(880, 4.24, 0.06, 0.012); note(987.8, 4.50, 0.06, 0.011)
  // V. La chute et l'impact de la lettrine
  note(659.3, 4.78, 0.12, 0.020); note(440, 4.90, 0.12, 0.025); note(293.7, 5.00, 0.10, 0.030)
  note(110, 5.08, 1.6, 0.080); note(55, 5.08, 2.0, 0.050); note(1760, 5.08, 0.05, 0.020)
  // VI. La résonance
  note(220, 5.25, 1.3, 0.022)
}

/** Le pied tombe avec le coup grave de la partition (`scoreRevelation`, V). */
const PIED_T = 4900, PIED_DUR = 180
/** Une bande met ce temps à rejoindre les autres. */
const GLISSE = 620
/** Les départs des trois bandes d'un dessin : les trois vagues graves de sa partition. */
const DEPARTS_DESSIN = [800, 2150, 3500]

/** L'instant où part la bande `i` : toutes ont rejoint quand l'accord éclot (3,64 s). */
const depart = (i: number, n: number, dessin: boolean) =>
  dessin && i < 3 ? DEPARTS_DESSIN[i] : dessin ? 4100 : 450 + (i * (3640 - 450 - GLISSE)) / Math.max(1, n - 1)

export async function genererVideoStory(opts: OptsAffiche, dureeMs = 6000): Promise<Blob | null> {
  const mime = pickVideoMime()
  if (!mime) return null

  const c = await composer(opts, STORY)
  const { w: W, h: H, contenuHaut, contenuBas } = STORY
  const [imprimee, ix] = toile(W, H)
  imprimer(ix, c, opts)
  const [canvas, ctx] = toile(W, H)
  // Le papier nu sous les bandes : ce qu'elles découvrent en glissant.
  const [nu, nx] = toile(W, H)
  nx.fillStyle = opts.bg
  nx.fillRect(0, 0, W, H)
  nx.fillStyle = 'rgba(0,0,0,0.14)'
  nx.fillRect(0, contenuHaut, W, contenuBas - contenuHaut)
  nx.drawImage(imprimee, 0, 0, W, contenuHaut, 0, 0, W, contenuHaut)

  // Les tranches couvrent tout le contenu, sans jour entre elles.
  const coupes = c.affiche.bandes.map(b => Math.round(b.haut))
  if (!coupes.length) coupes.push(contenuHaut)
  coupes[0] = contenuHaut
  const tranches = coupes.map((y, i) => ({ y, h: (coupes[i + 1] ?? contenuBas) - y, dx: (i % 2 ? 1 : -1) * W * (0.3 + 0.16 * (i % 3)) }))
  const dessin = opts.type === 'dessin'

  // Un long poème demande un peu plus de lecture une fois rassemblé.
  const dureeEff = c.affiche.lignes.length > 12 ? Math.max(dureeMs, 8000) : dureeMs

  // Audio embarqué dans la vidéo — seulement si la session audio démarre vraiment.
  // Sur iOS, une session interrompue peut laisser resume() en suspens pour toujours :
  // on borne l'attente, et la vidéo part muette plutôt que de ne jamais partir.
  let audioCtx: AudioContext | null = null
  let audioDest: MediaStreamAudioDestinationNode | null = null
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext
    if (AC) {
      const ctxAudio: AudioContext = new AC()
      const demarre = await Promise.race([
        ctxAudio.resume().then(() => true, () => false),
        new Promise<boolean>(r => setTimeout(() => r(false), 1200)),
      ])
      if (demarre && ctxAudio.state === 'running') {
        audioCtx = ctxAudio
        audioDest = ctxAudio.createMediaStreamDestination()
      } else {
        ctxAudio.close().catch(() => { /* ignore */ })
      }
    }
  } catch { audioCtx = null; audioDest = null }

  const videoStream = (canvas as any).captureStream(30) as MediaStream
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()]
  if (audioDest) tracks.push(...audioDest.stream.getAudioTracks())

  // Créer + démarrer l'enregistreur. Sur iOS, une piste audio dont la session
  // est interrompue fait échouer start() (« Failed to start the audio device ») :
  // on retente alors sans audio — une vidéo muette vaut mieux que pas de vidéo.
  const chunks: Blob[] = []
  const creerRecorder = (pistes: MediaStreamTrack[]): MediaRecorder | null => {
    try {
      const r = new MediaRecorder(new MediaStream(pistes), { mimeType: mime, videoBitsPerSecond: 8_000_000 })
      r.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) }
      r.start()
      return r
    } catch { chunks.length = 0; return null }
  }
  let rec = creerRecorder(tracks)
  let audioActif = !!audioDest
  if (!rec && audioDest) { rec = creerRecorder(videoStream.getVideoTracks()); audioActif = false }
  if (!rec) return null
  const done = new Promise<Blob>(res => { rec!.onstop = () => res(new Blob(chunks, { type: mime })) })

  if (audioActif && audioCtx && audioDest) {
    try { scoreRevelation(audioCtx, audioDest, opts.type) } catch { /* partition silencieuse — la vidéo continue */ }
  }

  await new Promise<void>(resolve => {
    const start = performance.now()
    let fini = false
    const terminer = () => { if (!fini) { fini = true; clearInterval(garde); resolve() } }
    // Garde-fou : si requestAnimationFrame se fige (onglet masqué, throttling iOS)
    // ou qu'une frame lève, on conclut quand même — la composition ne doit jamais tourner en rond
    const garde = setInterval(() => { if (performance.now() - start >= dureeEff + 1500) terminer() }, 400)
    const frame = () => {
      if (fini) return
      const t = performance.now() - start
      try {
        ctx.drawImage(nu, 0, 0)
        tranches.forEach((b, i) => {
          const e = easeOutCubic(clamp01((t - depart(i, tranches.length, dessin)) / GLISSE))
          const x = b.dx * (1 - e)
          ctx.drawImage(imprimee, 0, b.y, W, b.h, x, b.y, W, b.h)
        })
        const chute = clamp01((t - PIED_T) / PIED_DUR)
        if (chute > 0) pied(ctx, opts, STORY, (H - contenuBas) * (1 - chute * chute))
      } catch { terminer(); return }
      if (t < dureeEff) requestAnimationFrame(frame)
      else terminer()
    }
    requestAnimationFrame(frame)
  })

  try { rec.stop() } catch { /* déjà arrêté */ }
  try { audioCtx?.close().catch(() => {}) } catch { /* close() peut pendre sur iOS — jamais attendu */ }
  // Si onstop ne vient jamais (enregistreur figé), on rend null → repli sur l'affiche fixe
  return await Promise.race([
    done,
    new Promise<Blob | null>(r => setTimeout(() => r(null), 8000)),
  ])
}

// Génère la vidéo et la partage ; renvoie false si l'encodage vidéo est indisponible (→ repli affiche)
export async function partagerVideoStory(opts: OptsAffiche, nomFichier = 'cadavre-exquis'): Promise<boolean | 'annule'> {
  let blob: Blob | null = null
  try { blob = await genererVideoStory(opts) } catch { blob = null }
  if (!blob || blob.size < 2000) return false
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
  // Feuille refermée : ni un échec ni un partage — pas de téléchargement
  // forcé, pas de « ✓ PARTAGÉ ».
  const issue = await emporterFichier({
    nom: `${nomFichier}.${ext}`, blob, titre: 'Cadavre Exquis', texte: texteAccompagnant(opts.invitation),
  })
  return issue === 'annule' ? 'annule' : true
}

// ─────────────────────────────────────────────────────────────────────────────
// Le PDF : la même affiche sur une feuille A4, prête à imprimer. Le texte est
// posé dessous, invisible : on peut encore le chercher et le copier.
// ─────────────────────────────────────────────────────────────────────────────

export async function exporterPDF(opts: OptsAffiche): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const c = await composer(opts, A4)
  // Deux points par point d'affiche : 250 par pouce sur la feuille.
  const [canvas, ctx] = toile(A4.w * 2, A4.h * 2)
  ctx.scale(2, 2)
  imprimer(ctx, c, opts)
  pied(ctx, opts, A4)
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const pt = 210 / A4.w
  for (const l of c.affiche.lignes) {
    doc.setFont('times', 'normal')
    doc.setFontSize(l.taille * pt * 2.83)
    doc.text(l.texte, l.x * pt, l.y * pt, { renderingMode: 'invisible' })
  }
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297)
  const slug = (opts.titre || 'sans-titre')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'sans-titre'
  await emporterFichier({ nom: `cadavre-${slug}.pdf`, blob: doc.output('blob'), titre: opts.titre || 'Cadavre Exquis' })
}
