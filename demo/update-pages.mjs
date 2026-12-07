import { cp, rm } from 'node:fs/promises'
import './build.mjs'

const output = new URL('../preview/', import.meta.url)
await rm(output, { recursive: true, force: true })
await cp(new URL('../pages-dist/', import.meta.url), output, { recursive: true })
