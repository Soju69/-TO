import { renderToString } from 'react-dom/server'
import Landing from './product/landing'
import { configureKorolev } from './korolev'

export function render() {
  return renderToString(<Landing />)
}

export function renderKorolev() {
  configureKorolev()
  return render()
}

export { korolevManifest, manifestTheme } from './product/metadata'
