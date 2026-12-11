import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import './ui/styles.css'
import { BancAudio } from './ui/BancAudio'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BancAudio />
  </StrictMode>,
)
