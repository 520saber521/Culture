export const workUploadMaxAge = 24 * 60 * 60 * 1000

export async function cleanupWorkImages(admin, { deleteFiles = false, now = Date.now() } = {}) {
  const bucket = admin.storage.from('user-works')
  const cutoff = now - 2 * workUploadMaxAge
  const references = new Set()
  for (let offset = 0; ; offset += 1000) {
    const result = await admin.from('user_works').select('image_url').eq('deleted', false).order('id').range(offset, offset + 999)
    if (result.error) throw result.error
    for (const { image_url: url } of result.data) {
      const path = String(url || '').match(/(?:^|\/)(\d+\/[\w-]+\.(?:jpg|png|webp))(?:[?#]|$)/)?.[1]
      if (path) references.add(path)
    }
    if (result.data.length < 1000) break
  }

  async function* list(path) {
    for (let offset = 0; ; offset += 100) {
      const result = await bucket.list(path, { limit: 100, offset, sortBy: { column: 'name', order: 'asc' } })
      if (result.error) throw result.error
      yield* result.data
      if (result.data.length < 100) break
    }
  }

  const candidates = []
  for await (const folder of list('')) {
    if (folder.id != null || !/^\d+$/.test(folder.name)) continue
    for await (const file of list(folder.name)) {
      if (file.id == null || !/^[a-f0-9-]+\.(jpg|png|webp)$/.test(file.name)) continue
      const path = `${folder.name}/${file.name}`
      if (Date.parse(file.created_at) < cutoff && !references.has(path)) candidates.push(path)
    }
  }

  let removed = 0
  if (deleteFiles) {
    for (let offset = 0; offset < candidates.length; offset += 100) {
      const batch = candidates.slice(offset, offset + 100)
      const check = await admin.from('user_works').select('image_url').eq('deleted', false).in('image_url', batch)
      if (check.error) throw check.error
      const linked = new Set(check.data.map((item) => item.image_url))
      const unlinked = batch.filter((path) => !linked.has(path))
      if (unlinked.length === 0) continue
      const result = await bucket.remove(unlinked)
      if (result.error) throw result.error
      removed += result.data?.length || 0
    }
  }
  return { candidates, removed }
}
