import { GET as legacyManifest } from '@/app/b/[slug]/manifest.webmanifest/route'

export async function GET(request: Request, context: {params:Promise<{slug:string}>}) {
  const response = await legacyManifest(request,context)
  if (!response.ok) return response
  const manifest = await response.json()
  const {slug} = await context.params
  const start = '/studio/' + slug
  return Response.json({...manifest,id:start,start_url:start,scope:'/studio/'},{headers:response.headers})
}
