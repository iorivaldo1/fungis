import { computed, watch } from 'vue'

/**
 * 路网 / 行政区划通用工具与列表交互：
 * 区划条目全名拼接、路网级别判定（ID 前缀 → level 枚举 → 语义推断三级兜底）、
 * 按级别计数、已建区划的 ID/名称集合、区划搜索防抖与列表滚动加载更多。
 *
 * 判定函数被列表过滤 computeds、管理弹窗、建网管线共用，因此这里只做纯函数与
 * 轻量响应式包装，不持有任何业务状态。
 */
export function useNetworkHelpers({
  networksList,
  editableNetworks,
  currentLevel,
  xzqSearchKeyword,
  xzqHasMore,
  isXzqLoadingMore,
  xzqListLoading,
  xzqPage,
  loadXzqList
}) {
  function getXzqItemFullName(item) {
    if (!item) return ''
    if (item.fields && typeof item.fields === 'object') {
      const vals = []
      for (const key of Object.keys(item.fields)) {
        const val = item.fields[key]
        if (val && typeof val === 'string' && val.trim() !== '') {
          vals.push(val.trim())
        }
      }
      if (vals.length > 0) {
        return vals.join('')
      }
    }
    return item.name || String(item.id || '')
  }

  function getNetworkLevel(net) {
    if (!net) return 'county'

    // 1. 优先按系统规范 ID 前缀强判定（100% 精确唯一，不受数据库 level 字段历史误标影响）
    const id = String(net.id || net.networkId || '').toLowerCase()
    if (id.startsWith('shp_') || id.includes('upload') || (!id.startsWith('xzq_') && id !== 'shjd_road')) return 'shp'
    if (id.startsWith('xzq_city_') || id.includes('_city_')) return 'city'
    if (id.startsWith('xzq_county_') || id.includes('_county_')) return 'county'
    if (id.startsWith('xzq_town_') || id.includes('_town_')) return 'town'
    if (id.startsWith('xzq_village_') || id.startsWith('xzq_street_') || id.includes('_village_') || id.includes('_street_') || id.startsWith('shjd')) return 'village'

    // 2. 其次按明确的 level 枚举值标准匹配（避免模糊匹配导致成都市全沦为 city）
    if (net.level) {
      const l = String(net.level).trim().toLowerCase()
      if (l === 'shp' || l === 'custom' || l.includes('自定义')) return 'shp'
      if (l === 'city' || l === '市级') return 'city'
      if (l === 'county' || l === '区县') return 'county'
      if (l === 'town' || l === '乡镇') return 'town'
      if (l === 'village' || l === 'street' || l === '街道') return 'village'
    }

    // 3. 语义推断兜底（从细粒度街道/村到粗粒度依次推断）
    const name = String(net.name || net.networkName || '')
    if (name.includes('街道') || name.includes('村') || name.includes('社区')) return 'village'
    if (name.includes('镇') || name.includes('乡')) return 'town'
    if (name.includes('区') || name.includes('县') || name.includes('旗')) return 'county'
    if (name.includes('市') || name.includes('州') || name.includes('盟')) return 'city'

    return 'county'
  }

  function countByLevel(level) {
    if (!Array.isArray(editableNetworks.value)) return 0
    return editableNetworks.value.filter(net => getNetworkLevel(net) === level).length
  }

  function getExistingXzqIdSet(level) {
    const idSet = new Set()
    if (!Array.isArray(networksList.value)) return idSet

    const prefix = `xzq_${level}_`
    for (const net of networksList.value) {
      if (!net || !net.id) continue
      if (net.id.startsWith(prefix)) {
        const featId = net.id.replace(prefix, '').replace(/_3d$/, '')
        idSet.add(String(featId).trim().toLowerCase())
      } else if (getNetworkLevel(net) === level) {
        idSet.add(String(net.id).replace(/_3d$/, '').trim().toLowerCase())
      }
    }
    return idSet
  }

  function getExistingXzqNameSet(level) {
    const nameSet = new Set()
    if (!Array.isArray(networksList.value)) return nameSet

    for (const net of networksList.value) {
      if (getNetworkLevel(net) === level && net.name) {
        nameSet.add(net.name.trim().toLowerCase())
      }
    }
    return nameSet
  }

  const currentLevelExistingCount = computed(() => {
    return getExistingXzqIdSet(currentLevel.value).size
  })

  let searchDebounceTimer = null
  watch(xzqSearchKeyword, () => {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
    searchDebounceTimer = setTimeout(() => {
      loadXzqList(currentLevel.value, false)
    }, 250)
  })

  function handleXzqScroll(e) {
    const el = e.target
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 35) {
      if (xzqHasMore.value && !isXzqLoadingMore.value && !xzqListLoading.value) {
        xzqPage.value++
        loadXzqList(currentLevel.value, true)
      }
    }
  }

  return {
    getXzqItemFullName,
    getNetworkLevel,
    countByLevel,
    getExistingXzqIdSet,
    getExistingXzqNameSet,
    currentLevelExistingCount,
    handleXzqScroll
  }
}