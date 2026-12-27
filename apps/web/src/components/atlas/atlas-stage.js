import { Component, createElement, Fragment, Suspense, useLayoutEffect, useRef } from 'react'
import { createRoot, extend, useFrame } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { Group, UnsignedByteType } from 'three'

extend({ Group })

class EnvironmentBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

function Sky({ requestDraw }) {
  useLayoutEffect(() => { requestDraw() }, [requestDraw])
  return createElement(Environment, { preset: 'dawn', environmentIntensity: .13 })
}

function AtlasStage({ ocean, state, requestDraw, bloomSamples }) {
  const bloom = useRef(null)
  useFrame(({ camera, scene }) => {
    ocean.update(state.time, state.reduced, state.opacity, camera, scene.environment)
    if (bloom.current) bloom.current.intensity = ocean.settings.bloom * state.opacity + state.bloomBoost
  })
  return createElement(Fragment, null,
    createElement('primitive', { object: ocean.mesh, dispose: null }),
    createElement(EnvironmentBoundary, null,
      createElement(Suspense, { fallback: null }, createElement(Sky, { requestDraw }))),
    bloomSamples > 0 && createElement(EffectComposer, { frameBufferType: UnsignedByteType, multisampling: bloomSamples },
      createElement(Bloom, { ref: bloom, intensity: 0, luminanceThreshold: .92, luminanceSmoothing: .06, levels: 3, mipmapBlur: true })),
  )
}

export function createAtlasStage(canvas) {
  const root = createRoot(canvas)
  const state = { time: 0, reduced: false, opacity: 0, bloomBoost: 0 }
  let store
  let ready = false
  let disposed = false

  return {
    async mount({ renderer, scene, camera, ocean, width, height, requestDraw }) {
      await root.configure({
        gl: renderer, scene, camera, frameloop: 'never', shadows: 'percentage', flat: true, size: { width, height, top: 0, left: 0 },
        dpr: [1, 1.5], onCreated: () => { ready = true; requestDraw() },
      })
      if (disposed) return
      const gl = renderer.getContext()
      // Use a normalized color buffer throughout bloom. Some drivers produce
      // black tiles when resolving or blurring the atlas in a half-float buffer.
      const bloomSamples = width >= 720
        ? Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.SRGB8_ALPHA8, gl.SAMPLES)[0] || 0) : 0
      store = root.render(createElement(AtlasStage, { ocean, state, requestDraw, bloomSamples }))
    },
    resize(width, height, dpr) {
      const rootState = store?.getState()
      rootState?.setDpr(dpr)
      rootState?.setSize(width, height)
    },
    draw(timestamp, time, reduced, opacity, bloomBoost = 0) {
      if (!ready || !store) return false
      Object.assign(state, { time, reduced, opacity, bloomBoost })
      // R3F's manual clock uses seconds. Vue already schedules the atlas frames.
      store.getState().advance(timestamp / 1000, false)
      return true
    },
    dispose() {
      disposed = true
      ready = false
      root.unmount()
    },
  }
}
