export const THUMB_TARGET_WIDTH = 300
export const THUMB_TARGET_HEIGHT = 400
const THUMB_WEBP_QUALITY = 0.86
const THUMB_BG_HEX = '#071513'
const MAX_CUSTOM_IMAGE_BYTES = 20 * 1024 * 1024

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob || null), type, quality)
    } catch {
      resolve(null)
    }
  })
}

export function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || '').split(',')
  if (parts.length < 2) {
    throw new Error('无效的图片 DataURL')
  }
  const mimeMatch = parts[0].match(/data:([^;]+);base64/i)
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/png'
  const binary = atob(parts[1])
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mimeType })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取图片数据失败'))
    reader.readAsDataURL(blob)
  })
}

/**
 * Encodes an already-sized 2D canvas into WebP (falling back to PNG when WebP encoding is unsupported).
 */
export async function encodeCanvasAsThumbnail(canvas) {
  let blob = await canvasToBlob(canvas, 'image/webp', THUMB_WEBP_QUALITY)
  let mimeType = 'image/webp'

  if (!blob || blob.type !== 'image/webp') {
    blob = await canvasToBlob(canvas, 'image/png')
    mimeType = 'image/png'
  }

  if (!blob) {
    let dataUrl = canvas.toDataURL('image/webp', THUMB_WEBP_QUALITY)
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/png')
      mimeType = 'image/png'
    }
    blob = dataUrlToBlob(dataUrl)
    return {
      blob,
      dataUrl,
      mimeType,
      sizeBytes: blob.size
    }
  }

  const dataUrl = await blobToDataUrl(blob)
  return {
    blob,
    dataUrl,
    mimeType: blob.type || mimeType,
    sizeBytes: blob.size
  }
}

/**
 * Center-crops any image or canvas source into a crisp 3:4 portrait (300x400) studio thumbnail.
 */
function drawCoverToTargetCanvas(source, srcWidth, srcHeight) {
  const target = document.createElement('canvas')
  target.width = THUMB_TARGET_WIDTH
  target.height = THUMB_TARGET_HEIGHT
  const ctx = target.getContext('2d')
  if (!ctx) {
    throw new Error('浏览器不支持 2D 画布，无法生成预览图')
  }

  ctx.fillStyle = THUMB_BG_HEX
  ctx.fillRect(0, 0, THUMB_TARGET_WIDTH, THUMB_TARGET_HEIGHT)

  const targetRatio = THUMB_TARGET_WIDTH / THUMB_TARGET_HEIGHT
  const srcRatio = srcWidth / Math.max(1, srcHeight)

  let sx = 0
  let sy = 0
  let sw = srcWidth
  let sh = srcHeight

  if (srcRatio > targetRatio) {
    // Source is wider than 3:4 -> crop left & right symmetrically
    sw = srcHeight * targetRatio
    sx = (srcWidth - sw) / 2
  } else if (srcRatio < targetRatio) {
    // Source is taller than 3:4 -> crop slightly more from bottom to keep character head framed
    sh = srcWidth / targetRatio
    sy = (srcHeight - sh) * 0.35
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    source,
    sx,
    sy,
    sw,
    sh,
    0,
    0,
    THUMB_TARGET_WIDTH,
    THUMB_TARGET_HEIGHT
  )
  return target
}

/**
 * Captures an active WebGL/2D canvas into a normalized 300x400 WebP thumbnail.
 */
export async function captureCanvasToThumbnail(sourceCanvas) {
  if (!sourceCanvas || sourceCanvas.width <= 0 || sourceCanvas.height <= 0) {
    throw new Error('3D 预览画布尚未准备就绪')
  }
  const targetCanvas = drawCoverToTargetCanvas(
    sourceCanvas,
    sourceCanvas.width,
    sourceCanvas.height
  )
  return encodeCanvasAsThumbnail(targetCanvas)
}

/**
 * Loads a user-selected local image file and normalizes it to a 300x400 WebP thumbnail.
 */
export async function imageFileToThumbnail(file) {
  if (!file) {
    throw new Error('未选择图片文件')
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('请选择 PNG、JPG 或 WebP 格式的图片文件')
  }
  if (file.size > MAX_CUSTOM_IMAGE_BYTES) {
    throw new Error('封面图片体积过大，请选择 20 MB 以内的图片')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('无法解析所选图片，请更换文件重试'))
      el.src = objectUrl
    })

    const w = img.naturalWidth || img.width
    const h = img.naturalHeight || img.height
    if (!w || !h) {
      throw new Error('图片尺寸无效')
    }
    const targetCanvas = drawCoverToTargetCanvas(img, w, h)
    return encodeCanvasAsThumbnail(targetCanvas)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
