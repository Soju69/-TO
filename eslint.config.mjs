import { defineConfig, globalIgnores } from 'eslint/config'
import next from 'eslint-config-next/core-web-vitals'

export default defineConfig([
  ...next,
  { files: ['demo/**/*.tsx'], rules: { '@next/next/no-img-element': 'off' } },
  globalIgnores(['.next/**', 'next-env.d.ts', 'pages-dist/**', 'preview/**', 'public/studio-app/**']),
])
