import { renderToString } from 'react-dom/server'
import Landing from './product/landing'
import { configureProfile, type ProfileId } from './profiles'

export function render(profile?: ProfileId) {
  if (profile) configureProfile(profile)
  return renderToString(<Landing />)
}

export { manifestTheme, profileManifests } from './product/metadata'
