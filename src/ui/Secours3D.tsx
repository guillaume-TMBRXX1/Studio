// Si l'appareil ne peut pas afficher la 3D (WebGL indisponible), on l'explique au lieu d'une page vide.
import { Component, type ReactNode } from 'react'

export class Secours3D extends Component<{ children: ReactNode }, { echec: boolean }> {
  state = { echec: false }
  static getDerivedStateFromError() {
    return { echec: true }
  }
  render() {
    if (!this.state.echec) return this.props.children
    return (
      <div className="secours-3d">
        <p>La scène 3D ne peut pas s'afficher sur cet appareil ou dans ce navigateur.</p>
        <p className="aide">Essaie un autre navigateur, ou vérifie que l'accélération graphique est activée.</p>
      </div>
    )
  }
}
