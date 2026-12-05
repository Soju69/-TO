import { renderToString } from 'react-dom/server'
import Landing from './product/landing'

export function render() {
  return renderToString(<Landing />)
}

export { manifestTheme } from './product/metadata'
