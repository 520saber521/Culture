import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { cleanupWorkImages } from '../_shared/cleanup-work-images.js'

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const runId = request.headers.get('x-cleanup-run')
  if (!runId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(runId)) return new Response(null, { status: 401 })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const verification = await admin.rpc('claim_work_image_cleanup_run', { run_id: runId })
  if (verification.error) return new Response(null, { status: 503 })
  if (!verification.data) return new Response(null, { status: 403 })

  try {
    const result = await cleanupWorkImages(admin, { deleteFiles: true })
    return Response.json({ candidates: result.candidates.length, removed: result.removed })
  } catch {
    console.error('Work image cleanup failed')
    return new Response(null, { status: 500 })
  }
})
