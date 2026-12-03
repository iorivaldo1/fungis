<template>
  <form class="hud-panel locate-control-panel" @submit.prevent="handleLocate">
    <!-- 坐标系分段切换器 -->
    <div class="hud-field">
      <span class="hud-field-label">坐标系</span>
      <div class="hud-segmented" role="radiogroup" aria-label="选择坐标系">
        <button
          v-for="item in crsOptions"
          :key="item.value"
          type="button"
          class="hud-seg-btn"
          :class="{ active: locateForm.type === item.value }"
          :aria-checked="locateForm.type === item.value"
          role="radio"
          @click="selectCrs(item.value)"
        >
          {{ item.short }}
        </button>
      </div>
    </div>

    <!-- WGS84 格式分段切换器 -->
    <div v-if="locateForm.type === 'WGS84'" class="hud-field">
      <span class="hud-field-label">坐标格式</span>
      <div class="hud-segmented" role="radiogroup" aria-label="坐标格式">
        <button
          type="button"
          class="hud-seg-btn"
          :class="{ active: locateForm.format === 'degree' }"
          @click="selectFormat('degree')"
        >
          十进制度 (DD)
        </button>
        <button
          type="button"
          class="hud-seg-btn"
          :class="{ active: locateForm.format === 'dms' }"
          @click="selectFormat('dms')"
        >
          度分秒 (DMS)
        </button>
      </div>
    </div>

    <!-- CGCS2000 3度分带选择 -->
    <div v-if="locateForm.type === 'CGCS2000'" class="hud-field">
      <label class="hud-field-label" for="hud-locate-zone">
        <span>CGCS2000 3° 分带号</span>
        <span class="zone-meridian">中央经线 {{ locateForm.zone * 3 }}°E</span>
      </label>
      <select id="hud-locate-zone" v-model="locateForm.zone" class="hud-select" @change="errorMsg = ''">
        <option v-for="z in 21" :key="z + 24" :value="z + 24">
          {{ z + 24 }}带（中央经线 {{ (z + 24) * 3 }}°）
        </option>
      </select>
    </div>

    <!-- 十进制度 / 投影坐标双列输入 -->
    <div v-if="locateForm.type !== 'WGS84' || locateForm.format === 'degree'" class="coord-grid">
      <div class="hud-field">
        <label class="hud-field-label" for="hud-locate-x">
          {{ locateForm.type === 'CGCS2000' ? '投影 X (m)' : '经度 (Lon)' }}
        </label>
        <input
          id="hud-locate-x"
          type="number"
          step="any"
          v-model="locateForm.x"
          class="hud-input"
          :placeholder="locateForm.type === 'CGCS2000' ? '如 500000' : '如 104.0657'"
          @input="errorMsg = ''"
        />
      </div>
      <div class="hud-field">
        <label class="hud-field-label" for="hud-locate-y">
          {{ locateForm.type === 'CGCS2000' ? '投影 Y (m)' : '纬度 (Lat)' }}
        </label>
        <input
          id="hud-locate-y"
          type="number"
          step="any"
          v-model="locateForm.y"
          class="hud-input"
          :placeholder="locateForm.type === 'CGCS2000' ? '如 3393000' : '如 30.6595'"
          @input="errorMsg = ''"
        />
      </div>
    </div>

    <!-- 度分秒 (DMS) 输入 -->
    <template v-else>
      <div class="hud-field">
        <span class="hud-field-label">经度 (DMS)</span>
        <div class="dms-grid">
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.x_deg" class="hud-input dms-input" placeholder="度" @input="errorMsg = ''" />
            <span class="dms-unit">°</span>
          </div>
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.x_min" class="hud-input dms-input" placeholder="分" @input="errorMsg = ''" />
            <span class="dms-unit">'</span>
          </div>
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.x_sec" class="hud-input dms-input" placeholder="秒" step="0.01" @input="errorMsg = ''" />
            <span class="dms-unit">"</span>
          </div>
        </div>
      </div>

      <div class="hud-field">
        <span class="hud-field-label">纬度 (DMS)</span>
        <div class="dms-grid">
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.y_deg" class="hud-input dms-input" placeholder="度" @input="errorMsg = ''" />
            <span class="dms-unit">°</span>
          </div>
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.y_min" class="hud-input dms-input" placeholder="分" @input="errorMsg = ''" />
            <span class="dms-unit">'</span>
          </div>
          <div class="dms-cell">
            <input type="number" v-model="locateForm.dms.y_sec" class="hud-input dms-input" placeholder="秒" step="0.01" @input="errorMsg = ''" />
            <span class="dms-unit">"</span>
          </div>
        </div>
      </div>
    </template>

    <!-- 内联校验错误提示（替代原生 alert） -->
    <div v-if="errorMsg" class="hud-notice is-error" role="alert">
      {{ errorMsg }}
    </div>

    <!-- 底部操作栏 -->
    <div class="locate-actions">
      <button type="submit" class="hud-btn hud-btn-primary locate-submit">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="7" x2="12" y2="17" />
          <line x1="7" y1="12" x2="17" y2="12" />
        </svg>
        <span>定位到坐标</span>
      </button>
      <button type="button" class="hud-btn hud-btn-ghost-danger" @click="handleClear">
        清除
      </button>
    </div>
  </form>
</template>

<script setup>
import { ref, computed } from 'vue'
import proj4 from 'proj4'
import { bd09ToWgs84 } from '@/utils/baiduUtils'

const props = defineProps({
  title: {
    type: String,
    default: '坐标定位'
  },
  theme: {
    type: String,
    default: 'dark'
  },
  crs: {
    type: String,
    default: 'wgs84' // 'wgs84' | 'bd09'
  },
  defaultCollapsed: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['locate', 'clear'])

const errorMsg = ref('')

const crsOptions = computed(() => {
  if (props.crs === 'bd09') {
    return [
      { short: 'BD09', label: 'BD09 (百度坐标)', value: 'BD09' },
      { short: 'WGS84', label: 'WGS84 (经纬度)', value: 'WGS84' },
      { short: 'CGCS2000', label: 'CGCS2000 投影', value: 'CGCS2000' }
    ]
  }
  return [
    { short: 'WGS84', label: 'WGS84 (经纬度)', value: 'WGS84' },
    { short: 'BD09', label: 'BD09 (百度坐标)', value: 'BD09' },
    { short: 'CGCS2000', label: 'CGCS2000 投影', value: 'CGCS2000' }
  ]
})

const initialType = props.crs === 'bd09' ? 'BD09' : 'WGS84'

const locateForm = ref({
  type: initialType,
  format: 'degree',
  x: '',
  y: '',
  zone: 34,
  dms: {
    x_deg: '', x_min: '', x_sec: '',
    y_deg: '', y_min: '', y_sec: ''
  }
})

const selectCrs = (val) => {
  locateForm.value.type = val
  errorMsg.value = ''
}

const selectFormat = (val) => {
  locateForm.value.format = val
  errorMsg.value = ''
}

const handleLocate = () => {
  errorMsg.value = ''
  let x, y

  if (locateForm.value.type === 'WGS84' && locateForm.value.format === 'dms') {
    const { x_deg, x_min, x_sec, y_deg, y_min, y_sec } = locateForm.value.dms
    if (x_deg === '' && x_min === '' && x_sec === '' && y_deg === '' && y_min === '' && y_sec === '') {
      errorMsg.value = '请输入有效的度分秒坐标数值'
      return
    }
    const parseDMS = (deg, min, sec) => {
      const d = parseFloat(deg || 0)
      const m = Math.abs(parseFloat(min || 0))
      const s = Math.abs(parseFloat(sec || 0))
      const sign = d < 0 || Object.is(d, -0) ? -1 : 1
      return sign * (Math.abs(d) + m / 60 + s / 3600)
    }
    x = parseDMS(x_deg, x_min, x_sec)
    y = parseDMS(y_deg, y_min, y_sec)
  } else {
    x = parseFloat(locateForm.value.x)
    y = parseFloat(locateForm.value.y)
  }

  if (isNaN(x) || isNaN(y)) {
    errorMsg.value = '请输入有效的坐标数值'
    return
  }

  let longitude, latitude

  if (locateForm.value.type === 'WGS84') {
    longitude = x
    latitude = y
  } else if (locateForm.value.type === 'BD09') {
    const [wLng, wLat] = bd09ToWgs84(x, y)
    longitude = wLng
    latitude = wLat
  } else if (locateForm.value.type === 'CGCS2000') {
    const zone = locateForm.value.zone
    const centralMeridian = zone * 3
    const cgcs2000Str = `+proj=tmerc +lat_0=0 +lon_0=${centralMeridian} +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs`
    const wgs84Str = `+proj=longlat +datum=WGS84 +no_defs`

    let actualX = x
    if (x > 10000000) {
      actualX = x % 1000000
    }

    try {
      const [lng, lat] = proj4(cgcs2000Str, wgs84Str, [actualX, y])
      longitude = lng
      latitude = lat
    } catch {
      errorMsg.value = 'CGCS2000 坐标转换失败，请检查输入与分带号'
      return
    }
  }

  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    errorMsg.value = '坐标超出有效经纬度范围（经度 ±180°，纬度 ±90°）'
    return
  }

  emit('locate', {
    longitude,
    latitude,
    rawX: x,
    rawY: y,
    type: locateForm.value.type
  })
}

const handleClear = () => {
  errorMsg.value = ''
  emit('clear')
}
</script>

<style scoped>
.zone-meridian {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-accent);
}

.coord-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.dms-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.dms-cell {
  position: relative;
  display: flex;
  align-items: center;
}

.dms-input {
  padding-right: 18px;
  text-align: center;
}

.dms-unit {
  position: absolute;
  right: 7px;
  font-family: var(--hud-mono);
  font-size: 12px;
  color: var(--hud-text-muted);
  pointer-events: none;
}

.locate-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 2px;
}

.locate-submit {
  flex: 1;
}
</style>
