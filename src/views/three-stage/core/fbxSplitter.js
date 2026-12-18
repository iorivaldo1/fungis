import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

const GENERIC_CLIP_NAMES = new Set([
  'mixamo.com',
  'take 001',
  'take001',
  'scene',
  'animation',
  'clip',
  'default'
])

export function sanitizeAssetName(raw) {
  return (raw || '')
    .trim()
    .replace(/\.[^.]+$/i, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64)
}

export function isValidAssetName(name) {
  const trimmed = (name || '').trim()
  if (!trimmed || trimmed.length > 64) return false
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('..')) return false
  return /^[\u4e00-\u9fa5A-Za-z0-9_-]+$/.test(trimmed)
}

function disambiguateDuplicateBoneNames(root) {
  const seenCounts = new Map()
  const queue = [root]

  while (queue.length > 0) {
    const node = queue.shift()
    if (node.isBone && node.name) {
      const baseName = node.name
      const count = seenCounts.get(baseName) || 0
      if (count > 0) {
        node.name = `${baseName}__skin${count}`
      }
      seenCounts.set(baseName, count + 1)
    }
    for (const child of node.children) {
      queue.push(child)
    }
  }
}

function findPrimaryHipsBone(root) {
  let hips = null
  root.traverse((obj) => {
    if (hips || !obj.isBone) return
    if (/hips|pelvis/i.test(obj.name) && !/__skin\d+$/i.test(obj.name)) {
      hips = obj
    }
  })
  return hips
}

const INTENTIONAL_TRANSPARENT_MAT_RE =
  /glass|window|crystal|transparent|trans|alpha|water|ice|lens|visor|ghost|fx|effect|aura|glow|hair|lash|brow|feather/i

function isSuspiciousZeroOpacity(mat) {
  if (!mat || typeof mat.opacity !== 'number') return false
  if (mat.opacity > 0.001) return false
  if (mat.alphaMap) return false
  if (INTENTIONAL_TRANSPARENT_MAT_RE.test(mat.name || '')) return false
  return true
}

function pickPrimaryMaterial(materials) {
  const withVisibleMap = materials.find(
    (m) => m && m.map && (typeof m.opacity !== 'number' || m.opacity > 0.01)
  )
  if (withVisibleMap) return withVisibleMap
  const withMap = materials.find((m) => m && m.map)
  if (withMap) return withMap
  const visible = materials.find(
    (m) => m && (typeof m.opacity !== 'number' || m.opacity > 0.01)
  )
  if (visible) return visible
  return materials.find(Boolean) || new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.55, metalness: 0.12 })
}

/**
 * Fixes Three.js FBXLoader's known AllSame + multi-material defect:
 * When an FBX mesh connects to 2+ material slots (e.g. after removing an outline modifier in Blender)
 * while all faces share one material (LayerElementMaterial mappingType === 'AllSame'),
 * FBXLoader assigns `mesh.material = [mat0, mat1]` yet leaves `geometry.groups = []`.
 * That causes BOTH WebGLRenderer (0 draw calls -> invisible) and GLTFExporter (returns null -> 0 meshes in GLB).
 */
export function sanitizeMeshMaterialGroups(root, notesSet = null) {
  let meshCount = 0
  root.traverse((obj) => {
    if (!obj.isMesh) return
    meshCount += 1
    obj.visible = true
    obj.frustumCulled = false

    const geom = obj.geometry
    const groups = Array.isArray(geom?.groups) ? geom.groups : []

    if (!obj.material) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0xcccccc,
        roughness: 0.55,
        metalness: 0.12
      })
      notesSet?.add('已补齐缺失默认材质')
      return
    }

    if (Array.isArray(obj.material)) {
      const validMaterials = obj.material.filter(Boolean)
      if (validMaterials.length === 0) {
        obj.material = new THREE.MeshStandardMaterial({
          color: 0xcccccc,
          roughness: 0.55,
          metalness: 0.12
        })
        notesSet?.add('已补齐缺失默认材质')
        return
      }

      if (validMaterials.length === 1) {
        obj.material = validMaterials[0]
      } else if (groups.length === 0) {
        obj.material = pickPrimaryMaterial(validMaterials)
        notesSet?.add('已自动修复多材质无分组（AllSame）缺陷')
      } else {
        let clamped = false
        for (const group of groups) {
          if (
            !Number.isInteger(group.materialIndex) ||
            group.materialIndex < 0 ||
            group.materialIndex >= validMaterials.length
          ) {
            group.materialIndex = 0
            clamped = true
          }
        }
        obj.material = validMaterials
        if (clamped) {
          notesSet?.add('已修正越界材质分组索引')
        }
      }
    }
  })
  return meshCount
}

function toStandardMaterial(mat, notesSet = null) {
  if (!mat) {
    return new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      roughness: 0.55,
      metalness: 0.12
    })
  }

  if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
    if (isSuspiciousZeroOpacity(mat)) {
      mat.opacity = 1
      mat.transparent = false
      notesSet?.add('已修正异常全透明材质')
    }
    return mat
  }

  const nameLower = (mat.name || '').toLowerCase()
  const isJointOrMetal =
    nameLower.includes('joint') ||
    nameLower.includes('metal') ||
    nameLower.includes('armor') ||
    nameLower.includes('gun') ||
    nameLower.includes('weapon')
  const shininess = typeof mat.shininess === 'number' ? mat.shininess : 30
  const derivedRoughness = THREE.MathUtils.clamp(
    1 - Math.sqrt(Math.max(shininess, 1) / 120),
    0.28,
    0.78
  )

  let opacity = typeof mat.opacity === 'number' ? mat.opacity : 1
  let transparent = Boolean(mat.transparent)
  if (isSuspiciousZeroOpacity(mat)) {
    opacity = 1
    transparent = false
    notesSet?.add('已修正 FBX 异常全透明材质')
  }

  const std = new THREE.MeshStandardMaterial({
    name: mat.name || '',
    color: mat.color ? mat.color.clone() : new THREE.Color(0xcccccc),
    emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: typeof mat.emissiveIntensity === 'number' ? mat.emissiveIntensity : 1,
    roughness: isJointOrMetal ? 0.36 : derivedRoughness,
    metalness: isJointOrMetal ? 0.42 : 0.14,
    opacity,
    transparent,
    alphaTest: typeof mat.alphaTest === 'number' ? mat.alphaTest : 0,
    side: typeof mat.side === 'number' ? mat.side : THREE.FrontSide,
    vertexColors: Boolean(mat.vertexColors)
  })

  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace
    std.map = mat.map
  }
  if (mat.normalMap) std.normalMap = mat.normalMap
  if (mat.aoMap) std.aoMap = mat.aoMap
  if (mat.emissiveMap) std.emissiveMap = mat.emissiveMap
  if (mat.alphaMap) std.alphaMap = mat.alphaMap

  return std
}

function optimizeMeshGeometry(mesh) {
  if (!mesh.geometry || mesh.geometry.index) return
  try {
    const indexed = mergeVertices(mesh.geometry, 1e-4)
    indexed.computeBoundingBox()
    indexed.computeBoundingSphere()
    mesh.geometry.dispose()
    mesh.geometry = indexed
  } catch {
    // Keep original geometry if attributes cannot be merged safely
  }
}

function cloneSkeletonHierarchy(node, referencedNames) {
  if (node.isMesh || node.isSkinnedMesh || node.isLight || node.isCamera) {
    return null
  }
  if (node.isBone && /__skin\d+$/i.test(node.name) && !referencedNames.has(node.name)) {
    return null
  }

  const clone = node.isBone ? new THREE.Bone() : new THREE.Group()
  clone.name = node.name
  clone.position.copy(node.position)
  clone.quaternion.copy(node.quaternion)
  clone.scale.copy(node.scale)

  for (const child of node.children) {
    const childClone = cloneSkeletonHierarchy(child, referencedNames)
    if (childClone) {
      clone.add(childClone)
    }
  }
  return clone
}

async function waitForTexturesLoaded(root) {
  const images = new Set()
  const collectTexture = (tex) => {
    if (!tex || !tex.image) return
    if (typeof HTMLImageElement !== 'undefined' && tex.image instanceof HTMLImageElement) {
      if (!tex.image.complete) {
        images.add(tex.image)
      }
    }
  }

  root.traverse((obj) => {
    if (!obj.isMesh) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (!mat) continue
      collectTexture(mat.map)
      collectTexture(mat.normalMap)
      collectTexture(mat.roughnessMap)
      collectTexture(mat.metalnessMap)
      collectTexture(mat.aoMap)
      collectTexture(mat.emissiveMap)
    }
  })

  if (images.size === 0) return

  await Promise.all(
    Array.from(images).map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            resolve()
            return
          }
          const timer = window.setTimeout(resolve, 4000)
          const done = () => {
            window.clearTimeout(timer)
            resolve()
          }
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
        })
    )
  )
}

function disposeGroup(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return
    obj.geometry?.dispose()
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (!mat) continue
      mat.map?.dispose()
      mat.normalMap?.dispose()
      mat.roughnessMap?.dispose()
      mat.metalnessMap?.dispose()
      mat.aoMap?.dispose()
      mat.emissiveMap?.dispose()
      mat.dispose()
    }
  })
}

function assertGlbContainsMeshes(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength < 20) {
    throw new Error('导出的模型 GLB 数据不完整，已拦截上传')
  }
  const view = new DataView(arrayBuffer)
  const magic = view.getUint32(0, true)
  const chunk0Len = view.getUint32(12, true)
  const chunk0Type = view.getUint32(16, true)
  if (magic !== 0x46546c67 || chunk0Type !== 0x4e4f534a || 20 + chunk0Len > arrayBuffer.byteLength) {
    throw new Error('导出的 GLB 结构头异常，已拦截上传')
  }
  const jsonBytes = new Uint8Array(arrayBuffer, 20, chunk0Len)
  const gltfJson = JSON.parse(new TextDecoder('utf-8').decode(jsonBytes))
  const validMesh =
    Array.isArray(gltfJson.meshes) &&
    gltfJson.meshes.some((m) => Array.isArray(m?.primitives) && m.primitives.length > 0)
  if (!validMesh) {
    throw new Error('导出的 GLB 未包含任何有效网格（meshes 为空），已拦截上传以避免生成损坏模型')
  }
}

async function exportBinaryGlb(object3d, animations, requireMeshes = false) {
  const exporter = new GLTFExporter()
  const result = await exporter.parseAsync(object3d, {
    binary: true,
    animations,
    onlyVisible: false
  })
  if (!(result instanceof ArrayBuffer)) {
    throw new Error('导出二进制 GLB 失败')
  }
  if (requireMeshes) {
    assertGlbContainsMeshes(result)
  }
  return new Blob([result], { type: 'model/gltf-binary' })
}

export async function parseFbxFile(file) {
  const arrayBuffer = await file.arrayBuffer()
  const loader = new FBXLoader()
  const group = loader.parse(arrayBuffer, '')
  const repairNotes = new Set()

  disambiguateDuplicateBoneNames(group)
  sanitizeMeshMaterialGroups(group, repairNotes)

  // Convert legacy FBX materials upfront so preview, thumbnail capture, and GLB export stay 100% consistent
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return
    obj.material = Array.isArray(obj.material)
      ? obj.material.map((m) => toStandardMaterial(m, repairNotes))
      : toStandardMaterial(obj.material, repairNotes)
  })

  await waitForTexturesLoaded(group)

  group.updateMatrixWorld(true)
  const rawBox = new THREE.Box3().setFromObject(group)
  const rawSize = new THREE.Vector3()
  rawBox.getSize(rawSize)

  let meshCount = 0
  let boneCount = 0
  const meshNames = []
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshCount++
      if (obj.name) meshNames.push(obj.name)
    }
    if (obj.isBone && !/__skin\d+$/i.test(obj.name)) boneCount++
  })

  const hipsBone = findPrimaryHipsBone(group)
  let restHipsHeight = 0
  if (hipsBone) {
    const hipsPos = new THREE.Vector3()
    hipsBone.getWorldPosition(hipsPos)
    restHipsHeight = hipsPos.y - (Number.isFinite(rawBox.min.y) ? rawBox.min.y : 0)
  }

  const validClips = (group.animations || [])
    .filter((clip) => clip.tracks.length > 0 && clip.duration > 0)
    .sort((a, b) => b.tracks.length - a.tracks.length || b.duration - a.duration)

  const fileStem = sanitizeAssetName(file.name) || 'character'
  const primaryClip = validClips[0]
  let defaultAnimationName = fileStem
  if (primaryClip?.name) {
    const cleanClip = sanitizeAssetName(primaryClip.name.split('|').pop() || primaryClip.name)
    if (cleanClip && !GENERIC_CLIP_NAMES.has(primaryClip.name.trim().toLowerCase())) {
      defaultAnimationName = cleanClip
    }
  }

  let geometryOptimized = false
  let disposed = false

  return {
    fileName: file.name,
    fileKind: 'fbx',
    fileSizeBytes: file.size,
    hasModel: meshCount > 0,
    meshCount,
    meshNames,
    boneCount,
    repairNotes: Array.from(repairNotes),
    clips: validClips.map((clip, index) => ({
      index,
      name: clip.name || `动作 ${index + 1}`,
      duration: clip.duration,
      trackCount: clip.tracks.length
    })),
    defaultModelName: fileStem,
    defaultAnimationName,
    sourceModelHeight: Number.isFinite(rawSize.y) ? rawSize.y : 0,
    restHipsHeight: Number.isFinite(restHipsHeight) ? restHipsHeight : 0,
    waitForTextures: () => waitForTexturesLoaded(group),
    createPreviewClone: () => {
      const cloned = SkeletonUtils.clone(group)
      sanitizeMeshMaterialGroups(cloned)
      cloned.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.material) {
            obj.material = Array.isArray(obj.material)
              ? obj.material.map((m) => m.clone())
              : obj.material.clone()
          }
          obj.visible = true
          obj.frustumCulled = false
        }
      })
      return {
        model: cloned,
        clips: validClips.map((c) => c.clone())
      }
    },
    exportGlbs: async (options) => {
      if (disposed) {
        throw new Error('解析会话已释放，请重新选择文件')
      }

      const result = {}

      if (options.saveAnimation) {
        const chosenClip = validClips[options.clipIndex] || validClips[0]
        if (!chosenClip) {
          throw new Error('当前 FBX 文件中未包含有效动画轨道')
        }
        const animClip = chosenClip.clone()
        animClip.name = options.animationName.trim()
        animClip.optimize()

        const referencedBones = new Set(animClip.tracks.map((track) => track.name.split('.')[0]))
        const animRigRoot = cloneSkeletonHierarchy(group, referencedBones)
        if (!animRigRoot) {
          throw new Error('未能从 FBX 中提取骨骼节点层级')
        }

        animRigRoot.name = `${animClip.name}_rig`
        animRigRoot.userData = {
          animationName: animClip.name,
          sourceModelName: options.saveModel ? options.modelName.trim() : fileStem,
          sourceModelHeight: Number.isFinite(rawSize.y) ? rawSize.y : 0,
          restHipsHeight: Number.isFinite(restHipsHeight) ? restHipsHeight : 0
        }

        result.animationGlb = await exportBinaryGlb(animRigRoot, [animClip], false)
      }

      if (options.saveModel) {
        if (meshCount === 0) {
          throw new Error('当前 FBX 文件中未包含网格模型')
        }

        await waitForTexturesLoaded(group)

        if (!geometryOptimized) {
          group.traverse((obj) => {
            if (obj.isMesh) {
              optimizeMeshGeometry(obj)
            }
          })
          sanitizeMeshMaterialGroups(group)
          geometryOptimized = true
        }

        const prevAnims = group.animations
        group.animations = []
        group.name = options.modelName.trim()
        group.userData = {
          ...(group.userData || {}),
          modelName: options.modelName.trim(),
          sourceModelHeight: Number.isFinite(rawSize.y) ? rawSize.y : 0,
          restHipsHeight: Number.isFinite(restHipsHeight) ? restHipsHeight : 0
        }

        try {
          result.modelGlb = await exportBinaryGlb(group, [], true)
        } finally {
          group.animations = prevAnims
        }
      }

      return result
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      disposeGroup(group)
    }
  }
}

export async function parseGlbFile(file) {
  const arrayBuffer = await file.arrayBuffer()
  if (arrayBuffer.byteLength < 12) {
    throw new Error('该文件体积过小，不是有效的二进制 GLB 模型')
  }
  const magic = new DataView(arrayBuffer, 0, 4).getUint32(0, true)
  if (magic !== 0x46546c67) {
    throw new Error('文件头校验失败，请选择有效的二进制 .glb 文件')
  }

  const loader = new GLTFLoader()
  const gltf = await loader.parseAsync(arrayBuffer, '')
  const group = gltf.scene
  const repairNotes = new Set()
  sanitizeMeshMaterialGroups(group, repairNotes)

  group.updateMatrixWorld(true)
  const rawBox = new THREE.Box3().setFromObject(group)
  const rawSize = new THREE.Vector3()
  rawBox.getSize(rawSize)

  let meshCount = 0
  let boneCount = 0
  const meshNames = []
  group.traverse((obj) => {
    if (obj.isMesh) {
      meshCount++
      if (obj.name) meshNames.push(obj.name)
    }
    if (obj.isBone) boneCount++
  })

  const hipsBone = findPrimaryHipsBone(group)
  let restHipsHeight = 0
  if (hipsBone) {
    const hipsPos = new THREE.Vector3()
    hipsBone.getWorldPosition(hipsPos)
    restHipsHeight = hipsPos.y - (Number.isFinite(rawBox.min.y) ? rawBox.min.y : 0)
  }

  const validClips = (gltf.animations || [])
    .filter((clip) => clip.tracks.length > 0 && clip.duration > 0)
    .sort((a, b) => b.tracks.length - a.tracks.length || b.duration - a.duration)

  const fileStem = sanitizeAssetName(file.name) || 'character'
  const primaryClip = validClips[0]
  let defaultAnimationName = fileStem
  if (primaryClip?.name) {
    const cleanClip = sanitizeAssetName(primaryClip.name.split('|').pop() || primaryClip.name)
    if (cleanClip && !GENERIC_CLIP_NAMES.has(primaryClip.name.trim().toLowerCase())) {
      defaultAnimationName = cleanClip
    }
  }

  let disposed = false

  return {
    fileName: file.name,
    fileKind: 'glb',
    fileSizeBytes: file.size,
    hasModel: meshCount > 0,
    meshCount,
    meshNames,
    boneCount,
    repairNotes: Array.from(repairNotes),
    clips: validClips.map((clip, index) => ({
      index,
      name: clip.name || `动作 ${index + 1}`,
      duration: clip.duration,
      trackCount: clip.tracks.length
    })),
    defaultModelName: fileStem,
    defaultAnimationName,
    sourceModelHeight: Number.isFinite(rawSize.y) ? rawSize.y : 0,
    restHipsHeight: Number.isFinite(restHipsHeight) ? restHipsHeight : 0,
    waitForTextures: () => waitForTexturesLoaded(group),
    createPreviewClone: () => {
      const cloned = SkeletonUtils.clone(group)
      sanitizeMeshMaterialGroups(cloned)
      cloned.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.material) {
            obj.material = Array.isArray(obj.material)
              ? obj.material.map((m) => m.clone())
              : obj.material.clone()
          }
          obj.visible = true
          obj.frustumCulled = false
        }
      })
      return {
        model: cloned,
        clips: validClips.map((c) => c.clone())
      }
    },
    exportGlbs: async (options) => {
      if (disposed) {
        throw new Error('解析会话已释放，请重新选择文件')
      }

      const result = {}

      if (options.saveModel) {
        if (meshCount === 0) {
          throw new Error('当前 GLB 文件中未包含网格模型')
        }
        result.modelGlb = file
      }

      if (options.saveAnimation) {
        const chosenClip = validClips[options.clipIndex] || validClips[0]
        if (!chosenClip) {
          throw new Error('当前 GLB 文件中未包含有效动画轨道')
        }
        if (meshCount === 0 && validClips.length === 1) {
          result.animationGlb = file
        } else {
          const animClip = chosenClip.clone()
          animClip.name = options.animationName.trim()
          animClip.optimize()

          const referencedBones = new Set(animClip.tracks.map((track) => track.name.split('.')[0]))
          const animRigRoot = cloneSkeletonHierarchy(group, referencedBones)
          if (!animRigRoot) {
            throw new Error('未能从 GLB 中提取骨骼节点层级')
          }

          animRigRoot.name = `${animClip.name}_rig`
          animRigRoot.userData = {
            animationName: animClip.name,
            sourceModelName: options.saveModel ? options.modelName.trim() : fileStem,
            sourceModelHeight: Number.isFinite(rawSize.y) ? rawSize.y : 0,
            restHipsHeight: Number.isFinite(restHipsHeight) ? restHipsHeight : 0
          }

          result.animationGlb = await exportBinaryGlb(animRigRoot, [animClip])
        }
      }

      return result
    },
    dispose: () => {
      if (disposed) return
      disposed = true
      disposeGroup(group)
    }
  }
}

export async function parseAssetFile(file) {
  const lower = (file?.name || '').toLowerCase()
  if (lower.endsWith('.glb')) {
    return parseGlbFile(file)
  }
  if (lower.endsWith('.fbx')) {
    return parseFbxFile(file)
  }
  throw new Error('仅支持 .fbx 或 .glb 格式的 3D 模型与动作文件')
}
