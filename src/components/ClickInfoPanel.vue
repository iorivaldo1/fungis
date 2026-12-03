<template>
  <div class="hud-panel click-info-panel">
    <!-- 顶部拾取开关（现代 Toggle Switch，替代原生复选框） -->
    <label class="hud-switch-row">
      <div class="hud-switch-meta">
        <span class="hud-switch-label">地图点击拾取</span>
        <span class="hud-switch-desc">
          {{ isChecked ? (hasPoint ? '点击地图任意位置更新坐标' : '已开启，请点击地图拾取坐标') : '开启后点击地图即可读取多系坐标' }}
        </span>
      </div>
      <span class="hud-switch is-success">
        <input
          type="checkbox"
          :checked="isChecked"
          role="switch"
          :aria-checked="isChecked"
          @change="onCheckboxChange"
        />
        <span class="hud-switch-track"></span>
      </span>
    </label>

    <!-- 多系坐标读数区：左标签、右等宽数字对齐、单行一键复制 -->
    <slot :coordInfo="computedCoord">
      <div class="hud-section">
        <div class="hud-section-head">
          <span class="hud-section-title">坐标读数</span>
          <span class="coord-crs-hint">{{ crs === 'bd09' ? 'BD09 优先' : 'WGS84 优先' }} · CGCS2000</span>
        </div>

        <div class="hud-kv-list" :class="{ 'is-idle': !hasPoint }">
          <div v-for="row in coordRows" :key="row.key" class="hud-kv-row">
            <span class="hud-kv-label">{{ row.label }}</span>
            <div class="hud-kv-right">
              <span
                class="hud-kv-value"
                :class="{ 'is-empty': row.value === '--' }"
                :title="row.value"
              >
                {{ row.value }}
              </span>
              <button
                type="button"
                class="hud-copy-btn"
                :class="{ copied: copiedKey === row.key }"
                :disabled="row.value === '--'"
                :title="copiedKey === row.key ? '已复制' : `复制${row.label}`"
                :aria-label="`复制${row.label}`"
                @click="handleCopyRow(row)"
              >
                <svg v-if="copiedKey === row.key" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 一键复制全部坐标 -->
      <div class="click-footer">
        <button
          type="button"
          class="hud-btn copy-all-btn"
          :class="{ 'is-copied': copiedKey === '__all__' }"
          :disabled="!hasPoint"
          @click="handleCopyAll"
        >
          <svg v-if="copiedKey === '__all__'" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>{{ copiedKey === '__all__' ? '已复制全部坐标' : '复制全部坐标' }}</span>
        </button>
      </div>
    </slot>
  </div>
</template>

<script setup>
import { ref, watch, computed, onUnmounted } from 'vue'
import proj4 from 'proj4'
import { wgs84ToGcj02, gcj02ToBd09, bd09ToWgs84 } from '@/utils/baiduUtils'
import { copyText } from '@/utils/clipboard'

const props = defineProps({
  point: {
    type: Object,
    default: null
  },
  crs: {
    type: String,
    default: 'wgs84', // 'wgs84' | 'bd09'
    validator: (v) => ['wgs84', 'bd09'].includes(v)
  },
  title: {
    type: String,
    default: '点击查询'
  },
  theme: {
    type: String,
    default: 'dark'
  },
  checked: {
    type: Boolean,
    default: false
  },
  defaultCollapsed: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:checked', 'change'])

const isChecked = ref(props.checked)
const copiedKey = ref(null)
let copyTimer = null

watch(() => props.checked, (val) => {
  isChecked.value = val
})

const onCheckboxChange = (e) => {
  isChecked.value = e.target.checked
  emit('update:checked', isChecked.value)
  emit('change', isChecked.value)
}

const computedCoord = computed(() => {
  if (!props.point || props.point.lng === undefined || props.point.lat === undefined) {
    return {
      wgsLng: '--',
      wgsLat: '--',
      bdLng: '--',
      bdLat: '--',
      zone: '--',
      projX: '--',
      projY: '--'
    }
  }

  const rawLng = Number(props.point.lng)
  const rawLat = Number(props.point.lat)

  if (isNaN(rawLng) || isNaN(rawLat)) {
    return {
      wgsLng: '--',
      wgsLat: '--',
      bdLng: '--',
      bdLat: '--',
      zone: '--',
      projX: '--',
      projY: '--'
    }
  }

  let wgsLng, wgsLat, bdLng, bdLat

  if (props.crs === 'bd09') {
    bdLng = rawLng
    bdLat = rawLat
    const [wLng, wLat] = bd09ToWgs84(bdLng, bdLat)
    wgsLng = wLng
    wgsLat = wLat
  } else {
    wgsLng = rawLng
    wgsLat = rawLat
    const [gcjLng, gcjLat] = wgs84ToGcj02(wgsLng, wgsLat)
    const [bLng, bLat] = gcj02ToBd09(gcjLng, gcjLat)
    bdLng = bLng
    bdLat = bLat
  }

  let zoneStr = '--'
  let projXStr = '--'
  let projYStr = '--'

  try {
    const zone = Math.floor((wgsLng + 1.5) / 3)
    const centralMeridian = zone * 3
    const cgcs2000Str = `+proj=tmerc +lat_0=0 +lon_0=${centralMeridian} +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs`
    const wgs84Str = `+proj=longlat +datum=WGS84 +no_defs`

    const [x, y] = proj4(wgs84Str, cgcs2000Str, [wgsLng, wgsLat])
    projXStr = x.toFixed(2)
    projYStr = y.toFixed(2)
    zoneStr = `${zone}带 (${centralMeridian}°)`
  } catch (e) {
    console.error('CGCS2000 投影转换失败:', e)
  }

  return {
    wgsLng: wgsLng.toFixed(6),
    wgsLat: wgsLat.toFixed(6),
    bdLng: bdLng.toFixed(6),
    bdLat: bdLat.toFixed(6),
    zone: zoneStr,
    projX: projXStr,
    projY: projYStr
  }
})

const hasPoint = computed(() => computedCoord.value.wgsLng !== '--')

const coordRows = computed(() => {
  const c = computedCoord.value
  const primary = props.crs === 'bd09'
    ? [
        { key: 'bdLng', label: 'BD09 经度', value: c.bdLng },
        { key: 'bdLat', label: 'BD09 纬度', value: c.bdLat },
        { key: 'wgsLng', label: 'WGS84 经度', value: c.wgsLng },
        { key: 'wgsLat', label: 'WGS84 纬度', value: c.wgsLat }
      ]
    : [
        { key: 'wgsLng', label: 'WGS84 经度', value: c.wgsLng },
        { key: 'wgsLat', label: 'WGS84 纬度', value: c.wgsLat },
        { key: 'bdLng', label: 'BD09 经度', value: c.bdLng },
        { key: 'bdLat', label: 'BD09 纬度', value: c.bdLat }
      ]

  return [
    ...primary,
    { key: 'zone', label: 'CGCS2000 分带', value: c.zone },
    { key: 'projX', label: '投影 X (m)', value: c.projX },
    { key: 'projY', label: '投影 Y (m)', value: c.projY }
  ]
})

const markCopied = (key) => {
  copiedKey.value = key
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copiedKey.value = null
  }, 1500)
}

const handleCopyRow = async (row) => {
  if (!row || row.value === '--') return
  const ok = await copyText(row.value)
  if (ok) markCopied(row.key)
}

const handleCopyAll = async () => {
  if (!hasPoint.value) return
  const summary = coordRows.value.map(r => `${r.label}: ${r.value}`).join('\n')
  const ok = await copyText(summary)
  if (ok) markCopied('__all__')
}

onUnmounted(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped>
.coord-crs-hint {
  font-size: 11px;
  color: var(--hud-text-subtle);
  white-space: nowrap;
}

.hud-kv-list.is-idle {
  opacity: 0.78;
}

.click-footer {
  display: flex;
}

.copy-all-btn {
  width: 100%;
}

.copy-all-btn.is-copied {
  background: var(--hud-success-soft);
  border-color: rgba(16, 185, 129, 0.4);
  color: #6ee7b7;
}
</style>
