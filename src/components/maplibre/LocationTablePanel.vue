<template>
  <!-- 定位结果台账：记录来自 composable，显隐/聚焦/删除逐行回抛 -->
  <div id="panelLocationTable" :style="panelStyle('#panelLocationTable')" class="fungis-popup-panel panel-wide">
    <div class="fungis-panel-header">
      <span class="fungis-panel-title">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path
            d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18">
          </path>
        </svg>
        定位结果列表
      </span>
      <span class="fungis-panel-close" title="收起" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="fungis-panel-body">
      <div class="location-table-container">
        <table class="location-table">
          <thead>
            <tr>
              <th style="width: 50px;">ID</th>
              <th>坐标 (经度, 纬度)</th>
              <th class="col-actions" style="width: 80px;">操作</th>
            </tr>
          </thead>
          <tbody id="locationTableBody">
            <tr v-if="records.length === 0">
              <td colspan="3" style="text-align:center;color:#64748b;padding:16px;">暂无定位点数据</td>
            </tr>
            <tr v-for="item in records" :key="item.id">
              <td><span style="color:#38bdf8;font-weight:600;">#{{ item.id }}</span></td>
              <td><div style="font-family:monospace;font-size:11px;">{{ item.lng.toFixed(5) }}, {{ item.lat.toFixed(5) }}</div></td>
              <td class="col-actions">
                <button type="button" class="table-action-icon-btn" :title="item.visible ? '隐藏' : '显示'"
                  @click.stop="$emit('toggle', item)">
                  <svg v-if="item.visible" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                  <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                </button>
                <button type="button" class="table-action-icon-btn" title="居中定位" @click.stop="$emit('focus', item)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                </button>
                <button type="button" class="table-action-icon-btn btn-del" title="删除" @click.stop="$emit('remove', item)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div class="fungis-panel-footer">
      <button type="button" id="btnClearAllLocations" class="fungis-btn-danger" @click="$emit('clear-all')">清空所有标记</button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  panelStyle: { type: Function, required: true },
  records: { type: Array, default: () => [] }
})
defineEmits(['close', 'toggle', 'focus', 'remove', 'clear-all'])
</script>
