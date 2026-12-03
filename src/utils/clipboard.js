/**
 * 可靠文本复制工具（兼容 HTTPS Clipboard API 与 iframe 预览降级）
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyText(text) {
  const str = String(text ?? '')
  if (!str) return false

  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(str)
      return true
    } catch {
      // 某些受限 iframe 策略下回退至 textarea execCommand
    }
  }

  try {
    const ta = document.createElement('textarea')
    ta.value = str
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-9999px'
    ta.style.left = '-9999px'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return Boolean(ok)
  } catch {
    return false
  }
}
