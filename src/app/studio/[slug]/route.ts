import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { StudioConfig } from '../../../../demo/live-config'
import { vapid } from '@/lib/web-push'
import { db } from '@/lib/db'
import { subscriptionState } from '@/lib/subscription'
import { slug as slugSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(request: Request,{params}: {params:Promise<{slug:string}>}) {
  const {slug} = await params
  const studio = slugSchema.safeParse(slug).success ? await db.business.findUnique({
    where:{slug},include:{subscription:true,hours:{orderBy:{weekday:'asc'}},
      images:{where:{OR:[{kind:'hero'},{kind:{startsWith:'service:'}}]},select:{id:true,kind:true}},
      services:{where:{active:true},orderBy:{createdAt:'asc'},select:{id:true,name:true,description:true,durationMin:true,priceRub:true,fullDay:true}},
    },
  }) : null
  if (!studio) return new Response('Студия не найдена',{status:404})
  const images = ['ceramic','ppf','after','interior','tint']
  const media = new Map(studio.images.map(item => [item.kind,'/api/media/' + item.id]))
  const config: StudioConfig = {
    slug,name:studio.name,description:studio.description,address:studio.address,phone:studio.phone,
    telegram:studio.telegramUrl,timezone:studio.timezone,hours:studio.hours.map(({weekday,opens,closes}) => ({weekday,opens,closes})),
    heroUrl:media.get('hero') ?? '',pushPublicKey:vapid()?.publicKey,
    canBook:studio.services.length > 0 && (studio.demo || subscriptionState(studio.subscription?.currentPeriodEnd) !== 'expired'),
    services:studio.services.map((service,index) => ({...service,fit:'',durationLabel:service.fullDay ? '1 день' : service.durationMin + ' мин',image:images[index % images.length],photoUrl:media.get('service:' + service.id)})),
  }
  const json = JSON.stringify(config).replaceAll('<','\\u003c')
  const title = studio.name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const nonce = request.headers.get('x-studio-nonce') ?? ''
  const head = await readFile(join(process.cwd(),'public','studio-app','head.html'),'utf8')
  return new Response('<!doctype html><html lang="ru"><head>' + head.replaceAll('<script ', '<script nonce="' + nonce + '" ')
    + '<title>' + title + '</title><link rel="manifest" href="/studio/' + slug + '/manifest.webmanifest"></head><body><div id="root"></div><script type="application/json" id="studio-data">'
    + json + '</script></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
}
