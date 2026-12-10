import { mediaFallback } from '../data/assets.config'

const state = new WeakMap()

export default {
  mounted(element, binding, vnode) {
    const record = { src: vnode.props?.src, onError: null }
    record.onError = () => {
      element.classList.add('media-unavailable')
      if (element.tagName === 'IMG' && element.src !== mediaFallback) {
        element.removeAttribute('srcset')
        element.src = mediaFallback
      }
    }
    state.set(element, record)
    element.addEventListener('error', record.onError)
    if (element.tagName === 'IMG' && element.complete && !element.naturalWidth) record.onError()
  },
  updated(element, binding, vnode) {
    const record = state.get(element)
    if (record.src === vnode.props?.src) return
    record.src = vnode.props?.src
    element.classList.remove('media-unavailable')
  },
  unmounted(element) {
    element.removeEventListener('error', state.get(element)?.onError)
    state.delete(element)
  },
}
