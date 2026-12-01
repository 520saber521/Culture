import 'dotenv/config'
import { getAdmin } from '../src/lib.js'
import { cleanupWorkImages } from '../supabase/functions/_shared/cleanup-work-images.js'

const deleteFiles = process.argv.includes('--delete')
const result = await cleanupWorkImages(getAdmin(), { deleteFiles })
console.log(JSON.stringify(result, null, 2))
