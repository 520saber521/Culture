import test from 'node:test'
import assert from 'node:assert/strict'
import { adminContent, editorialBody } from '../../../api/src/editorial.js'
import { fieldsFor, changes, formValues, sectionsFor, types } from './admin.js'

test('the dashboard covers the seven editorial schemas, including required fields and data types', () => {
  assert.deepEqual(Object.keys(types).sort(), Object.keys(adminContent).sort())
  for (const [type, config] of Object.entries(adminContent)) {
    const fields = fieldsFor(type)
    assert.deepEqual(fields.map(field => field.key).sort(), Object.keys(config.fields).sort())
    assert.ok(fields.every(field => field.label))
    const draft = formValues(fields, {})
    const special = { featureType: 'food', sourceUrl: 'https://example.com' }
    for (const field of fields) {
      draft[field.key] = special[field.key] ?? (field.list ? '甲\n乙' : field.number ? '0' : '示例')
    }
    const input = changes(fields, {}, draft)
    assert.deepEqual(editorialBody(config, input, true), input)
    for (const field of fields.filter(field => field.required)) {
      const partial = { ...input }
      delete partial[field.key]
      assert.throws(() => editorialBody(config, partial, true))
    }
  }
})

test('editing one field keeps the other values and review metadata out of the update', () => {
  const fields = fieldsFor('heritage')
  const item = { id: 2, status: 4, level: 0, reviewMessage: '补充资料', tags: ['刺绣','丝线'], name: '苏绣' }
  const form = formValues(fields, item)
  assert.deepEqual(changes(fields, item, form), {})
  form.tags = ' 刺绣 \n\n丝线\n江南 '
  assert.deepEqual(changes(fields, item, form), { tags: ['刺绣','丝线','江南'] })
})

test('dashboard sections are restricted to each editorial role', () => {
  assert.deepEqual(sectionsFor('admin'), ['metrics','content','reports','users','operation-logs'])
  assert.deepEqual(sectionsFor('reviewer'), ['content','reports'])
  assert.deepEqual(sectionsFor('editor'), ['content'])
  for (const role of ['user', 'exhibition', 'unknown', undefined]) assert.deepEqual(sectionsFor(role), [])
})
