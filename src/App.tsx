import React, { Component, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ReveProvider } from './reve'
import { tr } from './i18n'
import { Action, BarreAction } from './components/Interface'

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null }
  static getDerivedStateFromError(error: Error) { return { error } }

  // La trace part en console : retirer le détail technique de l'écran ne doit
  // pas le faire disparaître du débogage (TestFlight, Xcode, console web).
  componentDidCatch(error: Error, info: unknown) {
    console.error('[Cadavre Exquis] erreur non rattrapée', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="page-carnet" style={{
          minHeight: '100dvh', background: 'var(--reve-bg, #eb5f2c)', color: 'var(--reve-ink, #0b0a08)',
          display: 'flex', flexDirection: 'column', paddingTop: 'max(24px, var(--sa-top))',
        }}>
          <h1 className="titre-page" style={{ fontSize: 'min(76px, 17vw)' }}>
            {tr("Le carnet s'est déchiré.", 'The notebook tore.')}
          </h1>
          <p style={{ fontFamily: "'Bodoni Texte', serif", fontStyle: 'italic', fontSize: 24, lineHeight: 1.22, margin: '22px 0 0' }}>
            {tr('Une page a manqué. Tes poèmes sont intacts.', 'A page went missing. Your poems are safe.')}
          </p>
          <div style={{ flex: 1 }} />
          <BarreAction>
            <Action onClick={() => window.location.reload()} note={tr('le carnet', 'the notebook')}>{tr('Rouvrir', 'Reopen')}</Action>
          </BarreAction>
        </div>
      )
    }
    return this.props.children
  }
}
import SplashScreen from './components/SplashScreen'
import AndroidBackHandler from './components/AndroidBackHandler'
const Accueil = React.lazy(() => import('./pages/Accueil'))
const Decouverte = React.lazy(() => import('./pages/Decouverte'))
const Configuration = React.lazy(() => import('./pages/Configuration'))
const ConfigurationDessin = React.lazy(() => import('./pages/ConfigurationDessin'))
const Jeu = React.lazy(() => import('./pages/Jeu'))
const JeuDessin = React.lazy(() => import('./pages/JeuDessin'))
const Atelier = React.lazy(() => import('./pages/Atelier'))
const JeuAtelier = React.lazy(() => import('./pages/JeuAtelier'))
const FinDePartie = React.lazy(() => import('./pages/FinDePartie'))
const FinDessin = React.lazy(() => import('./pages/FinDessin'))
const Bibliotheque = React.lazy(() => import('./pages/Bibliotheque'))
const Recolte = React.lazy(() => import('./pages/Recolte'))
const RegistreVoix = React.lazy(() => import('./pages/RegistreVoix'))
const Galerie = React.lazy(() => import('./pages/Galerie'))
const ProfilPublic = React.lazy(() => import('./pages/ProfilPublic'))
const PoemeDetail = React.lazy(() => import('./pages/PoemeDetail'))
const DessinDetail = React.lazy(() => import('./pages/DessinDetail'))
const Reglages = React.lazy(() => import('./pages/Reglages'))
const Aide = React.lazy(() => import('./pages/Aide'))
const Online = React.lazy(() => import('./pages/Online'))
const Profil = React.lazy(() => import('./pages/Profil'))
const Salon = React.lazy(() => import('./pages/Salon'))
const JeuOnline = React.lazy(() => import('./pages/JeuOnline'))
const FinOnline = React.lazy(() => import('./pages/FinOnline'))
const AuthCallback = React.lazy(() => import('./pages/AuthCallback'))
const PoemeDuJour = React.lazy(() => import('./pages/PoemeDuJour'))
const Privacy = React.lazy(() => import('./pages/Privacy'))
const Conditions = React.lazy(() => import('./pages/Conditions'))

/** Le temps d'une page qu'on charge : le papier, et trois points. */
const PageFallback = () => (
  <div style={{ minHeight: '100dvh', background: 'var(--reve-bg, #eb5f2c)', display: 'flex', alignItems: 'center', padding: '0 var(--marge)', fontFamily: "'Bodoni Moda', serif", fontWeight: 900, fontSize: 60, color: 'var(--reve-ink, #0b0a08)' }}>
    <span className="points-attente" aria-hidden />
  </div>
)

export default function App() {
  return (
    <ErrorBoundary>
    <BrowserRouter>
      <ReveProvider>
        <SplashScreen />
        <AndroidBackHandler />
        <AnimatePresence mode="wait">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Accueil />} />
              <Route path="/decouverte" element={<Decouverte />} />
              <Route path="/config" element={<Configuration />} />
              <Route path="/config-dessin" element={<ConfigurationDessin />} />
              <Route path="/jeu" element={<Jeu />} />
              <Route path="/jeu-dessin" element={<JeuDessin />} />
              <Route path="/atelier" element={<Atelier />} />
              <Route path="/jeu-atelier" element={<JeuAtelier />} />
              <Route path="/fin" element={<FinDePartie />} />
              <Route path="/fin-dessin" element={<FinDessin />} />
              <Route path="/bibliotheque" element={<Bibliotheque />} />
              <Route path="/recolte" element={<Recolte />} />
              <Route path="/voix" element={<RegistreVoix />} />
              <Route path="/voix/:id" element={<RegistreVoix />} />
              <Route path="/galerie" element={<Galerie />} />
              <Route path="/u/:pseudo" element={<ProfilPublic />} />
              <Route path="/bibliotheque/dessin/:id" element={<DessinDetail />} />
              <Route path="/bibliotheque/:id" element={<PoemeDetail />} />
              <Route path="/reglages" element={<Reglages />} />
              <Route path="/aide" element={<Aide />} />
              <Route path="/online" element={<Online />} />
              <Route path="/profil" element={<Profil />} />
              <Route path="/salon/:code" element={<Salon />} />
              <Route path="/jeu-online/:code" element={<JeuOnline />} />
              <Route path="/fin-online/:code" element={<FinOnline />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/poeme-du-jour" element={<PoemeDuJour />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/conditions" element={<Conditions />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AnimatePresence>
      </ReveProvider>
    </BrowserRouter>
    </ErrorBoundary>
  )
}
