<template>
    <!-- 路网管理 Modal 弹窗 -->
    <div v-if="visible" class="modal-overlay" @mousedown="mousedownGuard"
      @click="overlayClick(() => emit('close'), $event)">
      <div class="modal-content manage-modal-width">
        <div class="modal-header">
          <span class="modal-title">⚙️ 数据库路网数据集管理 (3D 立体分层)</span>
          <span class="modal-close" @click="emit('close')">&times;</span>
        </div>
        <div class="modal-body max-modal-body">
          <div class="manage-sub-header">
            <span class="sub-header-desc">包含新建、名称修改与物理删除管理：</span>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="btn-submit btn-sm btn-upload-shp-badge"
                @click="emit('open-upload', 'folder')">
                📁 + 上传 SHP 文件夹
              </button>
              <button type="button" class="btn-submit btn-sm btn-upload-shp-badge"
                @click="emit('open-upload', 'files')">
                📑 + 多选 4 个 SHP 文件
              </button>
              <button type="button" class="btn-submit btn-sm" @click="emit('open-xzq')">
                🏛️ + 行政区划相交新建路网
              </button>
            </div>
          </div>

          <!-- 行政级别单选切换 (全部、市级、区县、乡镇、街道、SHP) -->
          <div class="level-radio-group manage-level-radio">
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'city' }">
              <input type="radio" name="manageLevelFilter" value="city" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">市级 ({{ countByLevel('city') }})</span>
            </label>
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'county' }">
              <input type="radio" name="manageLevelFilter" value="county" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">区县 ({{ countByLevel('county') }})</span>
            </label>
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'town' }">
              <input type="radio" name="manageLevelFilter" value="town" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">乡镇 ({{ countByLevel('town') }})</span>
            </label>
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'village' }">
              <input type="radio" name="manageLevelFilter" value="village" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">街道 ({{ countByLevel('village') }})</span>
            </label>
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'shp' }">
              <input type="radio" name="manageLevelFilter" value="shp" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">SHP ({{ countByLevel('shp') }})</span>
            </label>
            <label class="level-radio-item" :class="{ active: manageLevelFilter === 'all' }">
              <input type="radio" name="manageLevelFilter" value="all" v-model="manageLevelFilter" />
              <span class="radio-dot"></span>
              <span class="radio-text">全部 ({{ editableNetworks.length }})</span>
            </label>
          </div>

          <table class="manage-table">
            <thead>
              <tr>
                <th style="width: 24%;">路网 ID 与级别</th>
                <th style="width: 26%;">路网别名 (可修改)</th>
                <th style="width: 22%;">磁盘落盘与统计</th>
                <th style="width: 28%; text-align: center; white-space: nowrap;">快捷操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredEditableNetworks.length === 0">
                <td colspan="4" class="text-center empty-td">当前级别暂无配置的路网数据</td>
              </tr>
              <tr v-for="net in filteredEditableNetworks" :key="net.id">
                <td class="net-id-cell">
                  <div>{{ net.id }} <span class="pgrb-level-badge">{{ getNetworkLevel(net) }}</span></div>
                  <div v-if="net.buildTime" style="font-size: 11px; color: #64877c; margin-top: 2px;">🕒 {{
                    net.buildTime }}
                  </div>
                </td>
                <td>
                  <input type="text" v-model="net.editingName" class="coord-input edit-name-input" />
                </td>
                <td>
                  <div>
                    <span v-if="net.fileSizeFmt" class="pgrb-size-badge">{{ net.fileSizeFmt }}</span>
                    <span v-else style="color:#64877c; font-size:11px;">未落盘</span>
                  </div>
                  <div v-if="net.nodeCount || net.edgeCount" style="font-size: 11px; color: #90afa5; margin-top: 2px; font-variant-numeric: tabular-nums;">
                    {{ (net.nodeCount || 0).toLocaleString() }} 节点 / {{ (net.edgeCount || 0).toLocaleString() }} 边
                  </div>
                </td>
                <td class="text-center action-btns-td">
                  <div class="action-btn-group">
                    <button type="button" class="pick-btn btn-sm-action" @click="emit('save', net)">
                      💾 保存
                    </button>
                    <button type="button" class="pick-btn btn-sm-action" @click="emit('recompile', net)">
                      编译
                    </button>
                    <span v-if="net.id === 'shjd_road'" class="protected-badge">系统保护</span>
                    <button v-else type="button" class="pick-btn btn-del-net" @click="emit('delete', net)">
                      🗑️ 删除
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-reset" @click="emit('close')">
            关闭
          </button>
        </div>
      </div>
    </div>
</template>

<script setup>
const visible = defineModel('visible', { type: Boolean, default: false })
const manageLevelFilter = defineModel('manageLevelFilter', { type: String, default: 'all' })

defineProps({
  // 父页遮罩交互函数（与其它 Modal 共用同一套实现）
  overlayClick: { type: Function, required: true },
  mousedownGuard: { type: Function, default: null },
  // 路网数据与纯函数（保持原有实现，不在组件内重复）
  editableNetworks: { type: Array, default: () => [] },
  filteredEditableNetworks: { type: Array, default: () => [] },
  countByLevel: { type: Function, required: true },
  getNetworkLevel: { type: Function, required: true }
})

const emit = defineEmits(['close', 'save', 'recompile', 'delete', 'open-upload', 'open-xzq'])
</script>

<style scoped>
/* 共用控件类副本（父页 <style scoped> 不作用于子组件内部元素，需本地复制） */
.coord-input {
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 6px;
  padding: 6px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-select {
  width: 100%;
  cursor: pointer;
}

/* 行政级别单选圆点样式 */
.level-radio-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 8px 0;
  padding: 4px 6px;
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 7px;
}

.level-radio-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: #90afa5;
  transition: color 0.2s ease;
}

.level-radio-item:hover {
  color: #edf7f3;
}

.level-radio-item.active {
  color: #5ece90;
  font-weight: 600;
}

.level-radio-item input[type="radio"] {
  display: none;
}

.radio-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.5px solid rgba(94, 206, 144, 0.35);
  background: rgba(4, 18, 17, 0.88);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
  flex-shrink: 0;
}

.level-radio-item:hover .radio-dot {
  border-color: rgba(94, 206, 144, 0.7);
}

.level-radio-item.active .radio-dot {
  border-color: #5ece90;
  background: rgba(94, 206, 144, 0.16);
  box-shadow: 0 0 8px rgba(94, 206, 144, 0.45);
}

.level-radio-item.active .radio-dot::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #5ece90;
}

select.coord-input option {
  background-color: #061817;
  color: #edf7f3;
}

.pick-btn {
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.34);
  color: #5ece90;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pick-btn:hover {
  background: rgba(94, 206, 144, 0.22);
  border-color: rgba(94, 206, 144, 0.52);
  color: #edf7f3;
}

.pick-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.92) 0%, rgba(0, 102, 76, 0.78) 100%);
  color: #edf7f3;
  border-color: rgba(94, 206, 144, 0.65);
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.32);
}

.btn-submit {
  flex: 2;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.5);
  color: #031712;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.btn-submit:hover {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(94, 206, 144, 0.38);
}

.btn-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.btn-upload-shp-badge {
  padding: 4px 12px;
  background: rgba(11, 35, 33, 0.8);
  color: #5ece90;
  border: 1px solid rgba(94, 206, 144, 0.38);
  box-shadow: none;
  font-weight: 600;
}

.btn-upload-shp-badge:hover {
  background: rgba(94, 206, 144, 0.2);
  border-color: #5ece90;
  color: #edf7f3;
  box-shadow: 0 4px 14px rgba(94, 206, 144, 0.2);
}

.btn-reset {
  flex: 1;
  background: rgba(11, 35, 33, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #bed5cd;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px 18px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.btn-reset:hover {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.36);
  color: #edf7f3;
}

.pick-btn:focus-visible,
.btn-submit:focus-visible,
.btn-reset:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

/* Modal 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(3, 14, 13, 0.78);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-content {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.96) 0%, rgba(6, 22, 26, 0.98) 100%);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 14px;
  width: 90%;
  max-width: 600px;
  padding: 20px;
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.manage-modal-width {
  max-width: 880px;
}

.pgrb-level-badge {
  display: inline-block;
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 600;
  color: #5ece90;
  background: rgba(94, 206, 144, 0.14);
  border: 1px solid rgba(94, 206, 144, 0.34);
  border-radius: 4px;
  margin-left: 4px;
}

.pgrb-size-badge {
  display: inline-block;
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  color: #34d399;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 4px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.modal-title {
  font-size: 15px;
  font-weight: 700;
  color: #edf7f3;
}

.modal-close {
  font-size: 20px;
  cursor: pointer;
  color: #90afa5;
  transition: color 0.18s ease;
}

.modal-close:hover {
  color: #edf7f3;
}

.max-modal-body {
  max-height: 60vh;
  overflow-y: auto;
}

.manage-sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  gap: 10px;
  flex-wrap: wrap;
}

.sub-header-desc {
  font-size: 13px;
  color: #90afa5;
}

.btn-sm {
  padding: 5px 12px;
  font-size: 12px;
  flex: none;
  width: auto;
}

.manage-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.manage-table thead tr {
  border-bottom: 1px solid rgba(94, 206, 144, 0.2);
  color: #90afa5;
  text-align: left;
}

.manage-table th,
.manage-table td {
  padding: 8px;
}

.manage-table tbody tr {
  border-bottom: 1px solid rgba(94, 206, 144, 0.1);
}

.net-id-cell {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  color: #5ece90;
}

.edit-name-input {
  width: 180px;
  padding: 4px 8px;
  font-size: 12px;
}

.text-center {
  text-align: center;
}

.action-btns-td {
  white-space: nowrap;
}

.action-btn-group {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
}

.btn-sm-action {
  padding: 2px 8px;
  margin-right: 0;
}

.protected-badge {
  font-size: 11px;
  color: #64877c;
  padding: 2px 6px;
}

.btn-del-net {
  padding: 2px 8px;
  background: rgba(239, 68, 68, 0.16);
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.38);
}

.btn-del-net:hover {
  background: rgba(239, 68, 68, 0.32);
  border-color: rgba(248, 113, 113, 0.55);
  color: #fee2e2;
}

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.modal-footer .btn-reset {
  flex: none;
}

.empty-td {
  padding: 12px;
  color: #90afa5;
}

.manage-level-radio {
  margin: 10px 0 14px 0;
  padding: 7px 12px;
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.18);
  border-radius: 8px;
  justify-content: flex-start;
  gap: 20px;
  flex-wrap: wrap;
}
</style>
