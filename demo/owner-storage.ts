import { theme, type CatalogService } from '../theme.config'

export const previewKey = (key: string) => theme.studioSlug === 'pages-demo' ? key : key + ':' + theme.studioSlug
const catalogKey = () => previewKey('studio-pages:catalog')
const boxesKey = () => previewKey('studio-pages:boxes')
const catalog = () => JSON.parse(localStorage.getItem(catalogKey()) ?? '{}') as Record<string, Partial<CatalogService>>

export function applyLocalCatalog() {
  const edits = catalog()
  if (!Object.keys(edits).length) return false
  theme.content.services = theme.content.services.map(item => ({...item,...edits[item.id]}))
  return true
}

export function serviceNamed(id: string) {
  const service = theme.content.services.find(item => item.id === id)
  return service && {...service,...catalog()[id]}
}

export function boxCount() {
  return localStorage.getItem(boxesKey()) === '2' ? 2 : 3
}

export function saveBoxCount(count: number) {
  localStorage.setItem(boxesKey(), String(count))
}

export async function saveCatalogService(item: CatalogService, form: FormData) {
  const file = form.get('file')
  let photoUrl = item.photoUrl
  if (file instanceof File && file.size) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5_242_880) throw new Error('invalid')
    const image = await createImageBitmap(file)
    try {
      const scale = Math.min(1, 960 / Math.max(image.width,image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1,Math.round(image.width * scale))
      canvas.height = Math.max(1,Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('invalid')
      context.drawImage(image,0,0,canvas.width,canvas.height)
      photoUrl = canvas.toDataURL('image/webp',.78)
    } finally { image.close() }
  }
  const edits = catalog()
  const limit = form.get('dailyLimit')
  const updated = {...item,photoUrl,description:String(form.get('description')).trim(),priceRub:Number(form.get('priceRub')),
    dailyLimit:limit ? Number(limit) : null,fullDay:form.has('fullDay'),
    durationLabel:form.has('fullDay') ? '1 день' : item.fullDay ? item.durationMin + ' мин' : item.durationLabel}
  edits[item.id] = updated
  localStorage.setItem(catalogKey(),JSON.stringify(edits))
  return updated
}
