import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanupWorkImages, workUploadMaxAge } from '../supabase/functions/_shared/cleanup-work-images.js'

test('scheduled cleanup retains linked and recent images and rechecks candidates before deleting', async () => {
  const now = Date.parse('2026-11-25T00:00:00Z')
  const old = new Date(now - 3 * workUploadMaxAge).toISOString()
  const recent = new Date(now - workUploadMaxAge).toISOString()
  const removals = []
  const admin = {
    from(table) {
      assert.equal(table, 'user_works')
      return {
        select() { return this },
        eq() { return this },
        order() { return this },
        async range() { return { data: [{ image_url: 'https://example.com/storage/v1/object/public/user-works/1/aa.webp' }] } },
        async in(_key, paths) {
          assert.deepEqual(paths, ['1/cc.webp', '1/dd.webp'])
          return { data: [{ image_url: '1/cc.webp' }] }
        },
      }
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, 'user-works')
        return {
          async list(folder) {
            return { data: folder === '' ? [{ id: null, name: '1' }] : [
              { id: 'p1', name: 'aa.webp', created_at: old },
              { id: 'p2', name: 'bb.webp', created_at: recent },
              { id: 'p3', name: 'cc.webp', created_at: old },
              { id: 'p4', name: 'dd.webp', created_at: old },
            ] }
          },
          async remove(paths) { removals.push(...paths); return { data: paths } },
        }
      },
    },
  }
  const result = await cleanupWorkImages(admin, { deleteFiles: true, now })
  assert.deepEqual(removals, ['1/dd.webp'])
  assert.equal(result.removed, 1)
})
