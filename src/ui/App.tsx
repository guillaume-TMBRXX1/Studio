// Navigation minimale par l'adresse : #audio = banc de test du moteur audio, sinon le studio 3D.
import { useEffect, useState } from 'react'
import { BancAudio } from './BancAudio'
import { PageStudio } from './PageStudio'

export function App() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const maj = () => setHash(location.hash)
    addEventListener('hashchange', maj)
    return () => removeEventListener('hashchange', maj)
  }, [])
  return hash === '#audio' ? <BancAudio /> : <PageStudio />
}
