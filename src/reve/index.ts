// La séance : le papier du jour, son encre, et le cadavre de l'accueil.
// Les variables CSS --reve-* et --feuille-* sont écrites sur :root par
// <ReveProvider> à chaque changement de papier.
export { ReveProvider, useReve, useCahier, composerSeance, type SeanceReve } from './seance'
export { CORPS, JAMBES, TETES, gravure, cadavreDuPoeme, poserCadavre, type Cadavre, type Morceau } from './morceaux'
export { AMBIANCES, AMBIANCE_POOL, estDeNuit, type AmbianceKey, type Cahier, type ColorSchema } from './papiers'
export { garantirContraste, ratioContraste } from './contraste'
