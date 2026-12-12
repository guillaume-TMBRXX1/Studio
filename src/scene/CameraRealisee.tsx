// Caméra du clip (phase 6) : suit, image par image, la liste de plans du réalisateur, calée sur
// l'instant audible de la musique. Le cadre 9:16 du clip est un rectangle de l'écran (`cadre`) ;
// la scène continue au-delà, assombrie par l'interface, pour garder le contexte.
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { lireHorloge } from '../director/horloge'
import { FORMAT, placer, vueA } from '../director/cadrage'
import type { Tournage } from '../director/realisateur'
import { sourceMusique } from '../director/source'

/** Rectangle du clip dans la zone de rendu, en pixels CSS. */
export interface Cadre {
  x: number
  y: number
  w: number
  h: number
}

/** Pour les tests : prise en cours et position de la caméra. */
const suivi: { index: number; mesures: number; position: number[]; fov: number } = { index: -1, mesures: 0, position: [], fov: 0 }
;(window as unknown as { __camera: typeof suivi }).__camera = suivi

/** `cadre` null : la caméra rend le 9:16 sur toute la surface (export vidéo). */
export function CameraRealisee({ tournage, cadre, surPrise }: { tournage: Tournage; cadre: Cadre | null; surPrise?: (index: number) => void }) {
  const { camera, size, scene } = useThree()
  const derniere = useRef(-1)
  const position = useRef(0)
  useLayoutEffect(() => {
    derniere.current = -1
    position.current = 0
  }, [tournage])

  // Priorité négative : calculé avant le rendu de l'image, sans prendre la main sur la boucle de rendu.
  useFrame(() => {
    const cam = camera as THREE.PerspectiveCamera
    const h = lireHorloge()
    // À l'arrêt, l'image reste sur le dernier plan (pas de retour furtif au premier plan à la fin).
    const mesures = h.enLecture ? h.pas / 16 : sourceMusique().morceauFini ? tournage.duree : position.current
    position.current = mesures
    const { vue, index } = vueA(tournage, mesures, FORMAT)
    placer(cam, vue)
    // Le cadre complet du clip correspond au rectangle `cadre` ; on rend tout l'écran autour.
    cam.aspect = FORMAT
    if (cadre) cam.setViewOffset(cadre.w, cadre.h, -cadre.x, -cadre.y, size.width, size.height)
    else cam.clearViewOffset()
    cam.near = 0.1
    cam.far = vue.distance + 80
    cam.updateProjectionMatrix()
    // Le brouillard suit la distance : le fond se fond dans la nuit, en gros plan comme en plan large.
    if (scene.fog instanceof THREE.Fog) {
      const d = cam.position.distanceTo(new THREE.Vector3(0, 1, -0.5))
      scene.fog.near = d + 4
      scene.fog.far = d + 34
    }
    suivi.index = index
    suivi.mesures = mesures
    suivi.position = cam.position.toArray()
    suivi.fov = cam.fov
    if (index !== derniere.current) {
      derniere.current = index
      surPrise?.(index)
    }
  }, -500)
  return null
}
