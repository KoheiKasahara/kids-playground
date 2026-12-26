import type { GlobeFeature } from '../types'
import worldFeaturesData from './worldFeatures.json'

// build-earth-globe-data.mjs が生成する千分の一度単位の差分を復元する。
function unpackRing(deltas: number[]) {
  let x = 0
  let y = 0
  const points: [number, number][] = []
  for (let i = 0; i < deltas.length; i += 2) {
    x += deltas[i]
    y += deltas[i + 1]
    points.push([x / 1000, y / 1000])
  }
  return points
}

type PackedFeature =
  | { id: number; type: 'Polygon'; rings: number[][] }
  | { id: number; type: 'MultiPolygon'; rings: number[][][] }

export const worldFeatures: readonly GlobeFeature[] = (worldFeaturesData as PackedFeature[]).map(feature => ({
  id: feature.id,
  geometry: {
    type: feature.type,
    coordinates: feature.type === 'Polygon'
      ? feature.rings.map(unpackRing)
      : feature.rings.map(polygon => polygon.map(unpackRing)),
  },
}))
