<template>
  <!-- 多系坐标定位面板：表单对象由 composable 持有，这里只写字段 -->
  <div id="panelLocate" :style="panelStyle('#panelLocate')" class="fungis-popup-panel">
    <div class="fungis-panel-header">
      <span class="fungis-panel-title">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        多系坐标定位
      </span>
      <span class="fungis-panel-close" title="收起" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="fungis-panel-body">
      <div class="fungis-form-row">
        <span class="fungis-form-label">坐标系:</span>
        <select id="locateCrsSelect" v-model="form.crs" class="fungis-select">
          <option value="WGS84" selected>WGS84 (经纬度)</option>
          <option value="BD09">BD09 (百度坐标)</option>
          <option value="CGCS2000">CGCS2000 投影</option>
        </select>
      </div>
      <div class="fungis-form-row" id="rowLocateFormat" v-show="view.showFormat">
        <span class="fungis-form-label">格 式:</span>
        <select id="locateFormatSelect" v-model="form.format" class="fungis-select">
          <option value="degree" selected>度 (DD)</option>
          <option value="dms">度分秒 (DMS)</option>
        </select>
      </div>
      <div class="fungis-form-row" id="rowLocateZone" v-show="view.showZone">
        <span class="fungis-form-label">分带号:</span>
        <select id="locateZoneSelect" v-model="form.zone" class="fungis-select">
          <option value="25">25带 (中央经线 75°)</option>
          <option value="26">26带 (中央经线 78°)</option>
          <option value="27">27带 (中央经线 81°)</option>
          <option value="28">28带 (中央经线 84°)</option>
          <option value="29">29带 (中央经线 87°)</option>
          <option value="30">30带 (中央经线 90°)</option>
          <option value="31">31带 (中央经线 93°)</option>
          <option value="32">32带 (中央经线 96°)</option>
          <option value="33">33带 (中央经线 99°)</option>
          <option value="34" selected>34带 (中央经线 102°)</option>
          <option value="35">35带 (中央经线 105°)</option>
          <option value="36">36带 (中央经线 108°)</option>
          <option value="37">37带 (中央经线 111°)</option>
          <option value="38">38带 (中央经线 114°)</option>
          <option value="39">39带 (中央经线 117°)</option>
          <option value="40">40带 (中央经线 120°)</option>
          <option value="41">41带 (中央经线 123°)</option>
          <option value="42">42带 (中央经线 126°)</option>
          <option value="43">43带 (中央经线 129°)</option>
          <option value="44">44带 (中央经线 132°)</option>
          <option value="45">45带 (中央经线 135°)</option>
        </select>
      </div>
      <div id="rowLocateDecimal" v-show="view.showDecimal" style="display: flex; flex-direction: column; gap: 8px;">
        <div class="fungis-form-row">
          <span class="fungis-form-label" id="lblCoordX">{{ view.labelX }}</span>
          <input type="number" step="any" id="locateCoordX" v-model="form.x" class="fungis-input" placeholder="输入经度或 X 坐标">
        </div>
        <div class="fungis-form-row">
          <span class="fungis-form-label" id="lblCoordY">{{ view.labelY }}</span>
          <input type="number" step="any" id="locateCoordY" v-model="form.y" class="fungis-input" placeholder="输入纬度或 Y 坐标">
        </div>
      </div>
      <div id="rowLocateDmsX" class="fungis-form-row" v-show="view.showDms">
        <span class="fungis-form-label">经度:</span>
        <div class="fungis-dms-row">
          <input type="number" id="dmsXdeg" v-model="form.dmsXdeg" class="fungis-dms-input" placeholder="度">°
          <input type="number" id="dmsXmin" v-model="form.dmsXmin" class="fungis-dms-input" placeholder="分">'
          <input type="number" step="0.01" id="dmsXsec" v-model="form.dmsXsec" class="fungis-dms-input" placeholder="秒">"
        </div>
      </div>
      <div id="rowLocateDmsY" class="fungis-form-row" v-show="view.showDms">
        <span class="fungis-form-label">纬度:</span>
        <div class="fungis-dms-row">
          <input type="number" id="dmsYdeg" v-model="form.dmsYdeg" class="fungis-dms-input" placeholder="度">°
          <input type="number" id="dmsYmin" v-model="form.dmsYmin" class="fungis-dms-input" placeholder="分">'
          <input type="number" step="0.01" id="dmsYsec" v-model="form.dmsYsec" class="fungis-dms-input" placeholder="秒">"
        </div>
      </div>
    </div>
    <div class="fungis-panel-footer">
      <button type="button" id="btnClearLocateForm" class="fungis-btn-secondary" @click="$emit('clear')">清空</button>
      <button type="button" id="btnDoLocate" class="fungis-btn-primary" @click="$emit('do-locate')">开始定位</button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  panelStyle: { type: Function, required: true },
  form: { type: Object, required: true },
  view: { type: Object, required: true }
})
defineEmits(['close', 'clear', 'do-locate'])
</script>
