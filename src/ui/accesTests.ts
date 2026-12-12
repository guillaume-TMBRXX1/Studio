// Accès pour les tests automatisés (scripts/test-audio.mjs, scripts/test-animation.mjs).
import { moteur } from '../audio/moteur'
import { useAudio } from '../audio/etat'
import * as catalogue from '../audio/catalogue'
import { rendreBoucle } from '../audio/verif'
import { imposerHorloge, lireHorloge } from '../director/horloge'
import { partition, derniere } from '../director/partitions'
import * as gestes from '../director/gestes'
import { surprendre } from '../director/surprise'
import * as arrangeur from '../director/arrangeur'
import * as realisateur from '../director/realisateur'
import * as cadrage from '../director/cadrage'
import * as config from '../scene/config'
import * as THREE from 'three'
import { useExport } from '../export/etatExport'
import * as melodie from '../director/melodie'
import { etatScene } from '../export/scene'

;(window as unknown as Record<string, unknown>).__studio = { moteur, useAudio, catalogue, rendreBoucle, lireHorloge, partition, derniere, gestes, surprendre, arrangeur, realisateur, cadrage, config, THREE, useExport, etatScene, imposerHorloge, melodie }
