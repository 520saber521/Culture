import { cleanupLocalImages } from '../src/cleanup-local-images.js'

const deleteFiles = process.argv.includes('--delete')
const result = cleanupLocalImages(undefined, { deleteFiles })
console.log(JSON.stringify(result, null, 2))
if (!deleteFiles && result.candidates.length) console.log('以上图片超过 24 小时且未关联作品；加 --delete 执行清理。')
