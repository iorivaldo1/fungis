<template>
  <!-- 行政区划相交新建路网 Modal：级别胶囊、搜索、分页表与选中汇总全部来自快照 -->
  <div id="xzqModal" class="modal-overlay" :style="{ display: ui.visible ? 'flex' : 'none' }">
    <div class="modal-content manage-modal-width">
      <div class="modal-header">
        <span class="modal-title">行政区划相交新建路网</span>
        <span id="btnCloseXzqModal" class="modal-close" @click="$emit('close')">&times;</span>
      </div>
      <div class="modal-body max-modal-body">
        <div class="form-group">
          <label class="form-label">选择行政层级</label>
          <div id="xzqLevelBtnContainer" class="xzq-level-container">
            <div v-if="ui.levelLoading" class="loading-state">正在检索数据库行政层级...</div>
            <div v-else-if="ui.levelError" style="font-size: 12px; color: #ef4444;">{{ ui.levelError }}</div>
            <button v-for="lvl in ui.levels" :key="lvl.key" type="button" class="pick-btn xzq-lvl-btn"
              :class="{ active: ui.level === lvl.key }" @click="$emit('select-level', lvl.key)">{{ lvl.name }}</button>
          </div>
          <div v-if="ui.tip" id="existingFilterTip" class="existing-filter-tip">{{ ui.tip }}</div>
        </div>

        <div class="form-group" style="margin-top: 12px;">
          <label class="form-label">选择行政区划要素</label>
          <input type="text" id="xzqSearchInput" class="coord-input full-width-input"
            placeholder="输入关键字快速搜索匹配..." :value="ui.keyword"
            @input="$emit('search', $event.target.value)">
          <div id="xzqListWrapper" class="xzq-list-wrapper" @scroll="$emit('scroll', $event)">
            <div v-if="ui.loading" class="loading-state">正在加载行政区划列表中...</div>
            <template v-else>
              <div v-if="!ui.rows.length" class="empty-state"
                :style="ui.emptyTipError ? { color: '#ef4444' } : null">{{ ui.emptyTip }}</div>
              <table v-else class="xzq-table">
                <thead>
                  <tr><th v-for="field in ui.fields" :key="field">{{ field }}</th></tr>
                </thead>
                <tbody>
                  <tr v-for="row in ui.rows" :key="row.id"
                    :class="{ selected: ui.selected && ui.selected.id === row.id }" @click="$emit('select-item', row)">
                    <td v-for="(cell, idx) in row.cells" :key="idx">{{ cell }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-if="hint" class="scroll-more-hint" :class="{ 'end-hint': hintEnd }">{{ hint }}</div>
            </template>
          </div>
          <div v-if="ui.selected" id="selectedSummaryBar" class="selected-summary-bar">
            <span class="summary-label">已选择：</span>
            <span id="summaryValue" class="summary-value">{{ ui.selected.label }}</span>
          </div>
        </div>

        <div v-if="ui.msg.visible" id="xzqMsg" class="upload-msg" :style="{ color: ui.msg.color }">{{ ui.msg.text }}</div>
      </div>
      <div class="modal-footer">
        <button type="button" id="btnCloseXzqModalBtn" class="btn-reset" style="margin-right: 10px;" @click="$emit('close')">取消</button>
        <button type="button" id="btnSubmitXzqBuild" class="btn-submit" :disabled="ui.submitting"
          @click="$emit('submit')">{{ ui.submitting ? '构建中...' : '开始相交构建路网' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// 滚动提示文案由 useXzqModal 派生后传入，组件不做任何状态判断
defineProps({
  ui: { type: Object, required: true },
  hint: { type: String, default: '' },
  hintEnd: { type: Boolean, default: false }
})
defineEmits(['close', 'select-level', 'search', 'select-item', 'scroll', 'submit'])
</script>
