import { cities, items } from './content.js'

export function atlasSource(itemId, cityId) {
  const item = items.find(entry => entry.id === itemId)
  const city = cities.find(entry => entry.id === (item?.cityId || cityId))
  if (!city) return null
  return {
    itemId: item?.id,
    cityId: city.id,
    cityName: city.name,
    label: item ? `${city.name} · ${item.title}` : city.name,
    to: { path: '/', query: { atlas: '1', city: city.id, item: item?.id } },
  }
}
