// Navigation minimale par l'adresse : #audio = banc de test du moteur audio, sinon le studio 3D.
import { lazy, Suspense, useEffect, useState } from 'react'
import { Createur } from './Createur'

// Banc de test audio : chargé seulement si on l'ouvre (il embarque tout le moteur audio).
const BancAudio = lazy(() => import('./BancAudio').then((m) => ({ default: m.BancAudio })))

export function App() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const maj = () => setHash(location.hash)
    addEventListener('hashchange', maj)
    return () => removeEventListener('hashchange', maj)
  }, [])
  return hash === '#audio' ? (
    <Suspense fallback={null}>
      <BancAudio />
    </Suspense>
  ) : (
    <Createur />
  )
}
