import * as THREE from 'three'

const REST_HIPS_HEIGHT_KEY = '__restLocalHipsHeight'

export function normalizeBoneName(name) {
  return (name || '')
    .replace(/__skin\d+$/i, '')
    .replace(/^mixamorig\d*[:_]?/i, '')
    .replace(/^armature[:_|/]/i, '')
    .replace(/^bip0*\d+[:_\s]?/i, '')
    .replace(/^character\d*[:_]?/i, '')
    .replace(/[\s:_-]+/g, '')
    .toLowerCase()
}

function collectModelBoneIndex(root) {
  const exactNames = new Set()
  const normalizedToExact = new Map()
  let hipsBone = null

  root.traverse((obj) => {
    if (!obj.isBone || !obj.name) return
    if (/__skin\d+$/i.test(obj.name)) return

    exactNames.add(obj.name)
    const key = normalizeBoneName(obj.name)
    if (!normalizedToExact.has(key)) {
      normalizedToExact.set(key, obj.name)
    }
    if (!hipsBone && (key === 'hips' || key === 'pelvis' || key === 'root')) {
      hipsBone = obj
    }
  })

  return { exactNames, normalizedToExact, hipsBone }
}

function getHipsParentWorldScaleY(hipsBone, fallbackRoot) {
  const scale = new THREE.Vector3()
  if (hipsBone.parent) {
    hipsBone.parent.getWorldScale(scale)
  } else {
    fallbackRoot.getWorldScale(scale)
  }
  const absY = Math.abs(scale.y)
  return absY > 1e-6 ? absY : 1
}

export function captureRestHipsHeight(root) {
  const { hipsBone } = collectModelBoneIndex(root)
  if (!hipsBone) return 0

  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const hipsWorld = new THREE.Vector3()
  hipsBone.getWorldPosition(hipsWorld)

  const parentScaleY = getHipsParentWorldScaleY(hipsBone, root)
  let restHeight = hipsBone.position.y
  if (!box.isEmpty() && Number.isFinite(box.min.y)) {
    restHeight = (hipsWorld.y - box.min.y) / parentScaleY
  }

  if (Number.isFinite(restHeight) && restHeight > 1e-4) {
    root.userData = {
      ...(root.userData || {}),
      [REST_HIPS_HEIGHT_KEY]: restHeight
    }
    return restHeight
  }
  return 0
}

export function measureAnimationRigHipsHeight(root) {
  const { hipsBone } = collectModelBoneIndex(root)
  if (!hipsBone) return 0
  if (Number.isFinite(hipsBone.position.y) && Math.abs(hipsBone.position.y) > 1e-4) {
    return Math.abs(hipsBone.position.y)
  }
  root.updateMatrixWorld(true)
  const hipsWorld = new THREE.Vector3()
  hipsBone.getWorldPosition(hipsWorld)
  const parentScaleY = getHipsParentWorldScaleY(hipsBone, root)
  const derived = Math.abs(hipsWorld.y) / parentScaleY
  return Number.isFinite(derived) && derived > 1e-4 ? derived : 0
}

export function measureLocalHipsHeight(root) {
  const cached = root.userData?.[REST_HIPS_HEIGHT_KEY]
  if (typeof cached === 'number' && Number.isFinite(cached) && cached > 1e-4) {
    return cached
  }
  return captureRestHipsHeight(root)
}

export function retargetClipForModel(sourceClip, targetModel, targetModelName, sourceMeta = {}) {
  const { exactNames, normalizedToExact } = collectModelBoneIndex(targetModel)
  const isSameSourceModel =
    Boolean(sourceMeta.sourceModelName) &&
    sourceMeta.sourceModelName.toLowerCase() === (targetModelName || '').toLowerCase()

  const targetLocalHipsHeight =
    measureLocalHipsHeight(targetModel) || sourceMeta.targetRestHipsHeight || 0
  let sourceRestHipsHeight =
    sourceMeta.restHipsHeight || sourceMeta.sourceHipsHeight || 0

  // Fallback: if animation GLB lacks a rig rest height, derive height from frame-0 hips Y track
  if (sourceRestHipsHeight <= 1e-4) {
    for (const track of sourceClip.tracks) {
      const dotIdx = track.name.indexOf('.')
      if (dotIdx === -1) continue
      const key = normalizeBoneName(track.name.slice(0, dotIdx))
      const prop = track.name.slice(dotIdx)
      if ((key === 'hips' || key === 'pelvis') && prop === '.position' && track.values.length >= 2) {
        const y0 = Math.abs(track.values[1])
        if (Number.isFinite(y0) && y0 > 1e-4) {
          sourceRestHipsHeight = y0
          break
        }
      }
    }
  }

  let hipsPositionScale = 1
  if (!isSameSourceModel && sourceRestHipsHeight > 1e-4 && targetLocalHipsHeight > 1e-4) {
    hipsPositionScale = targetLocalHipsHeight / sourceRestHipsHeight
  }

  const adaptedTracks = []

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.indexOf('.')
    if (dotIdx === -1) continue

    const rawBoneName = track.name.slice(0, dotIdx)
    const propertyPath = track.name.slice(dotIdx)
    const normalizedKey = normalizeBoneName(rawBoneName)

    const resolvedBoneName = exactNames.has(rawBoneName)
      ? rawBoneName
      : normalizedToExact.get(normalizedKey)

    if (!resolvedBoneName) {
      continue
    }

    const isHips = normalizedKey === 'hips' || normalizedKey === 'pelvis'
    const isPositionTrack = propertyPath === '.position'
    const isScaleTrack = propertyPath === '.scale'

    if (!isSameSourceModel && isScaleTrack) {
      continue
    }
    if (!isSameSourceModel && isPositionTrack && !isHips) {
      continue
    }

    const clonedTrack = track.clone()
    clonedTrack.name = `${resolvedBoneName}${propertyPath}`

    if (isPositionTrack && isHips && Math.abs(hipsPositionScale - 1) > 1e-4) {
      const scaledValues = new Float32Array(clonedTrack.values.length)
      for (let i = 0; i < clonedTrack.values.length; i++) {
        scaledValues[i] = clonedTrack.values[i] * hipsPositionScale
      }
      clonedTrack.values = scaledValues
    }

    adaptedTracks.push(clonedTrack)
  }

  return new THREE.AnimationClip(
    `${sourceClip.name}__${targetModelName}`,
    sourceClip.duration,
    adaptedTracks
  )
}
