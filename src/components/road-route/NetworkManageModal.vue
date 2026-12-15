<template>
  <!-- 数据库路网数据集管理弹窗：模板与样式从 RoadRouteCalc.vue 迁出 -->
  <div v-if="open" class="modal-overlay">
    <div class="modal-content manage-modal-width">
      <div class="modal-header">
        <span class="modal-title">⚙️ 数据库路网数据集管理</span>
        <span class="modal-close" @click="open = false">&times;</span>
      </div>
      <div class="modal-body max-modal-body">
        <div class="manage-sub-header">
          <span class="sub-header-desc">包含新建、名称修改与物理删除管理：</span>
          <button
            type="button"
            class="btn-submit btn-sm"
            @click="emit('upload')"
          >
            📁 + 上传 SHP 文件夹新建路网
          </button>
        </div>
        <table class="manage-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>显示名称 (可编辑)</th>
              <th class="text-center">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="networks.length === 0">
              <td colspan="3" class="text-center empty-td">暂无配置的路网数据</td>
            </tr>
            <tr v-for="net in networks" :key="net.id">
              <td class="net-id-cell">{{ net.id }}</td>
              <td>
                <input
                  type="text"
                  v-model="net.editingName"
                  class="coord-input edit-name-input"
                />
              </td>
              <td class="text-center">
                <button
                  type="button"
                  class="pick-btn btn-sm-action"
                  @click="emit('save', net)"
                >
                  💾 保存名称
                </button>
                <span v-if="net.id === 'shjd_road'" class="protected-badge">系统保护</span>
                <button
                  v-else
                  type="button"
                  class="pick-btn btn-del-net"
                  @click="emit('delete', net)"
                >
                  🗑️ 删除
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-reset" @click="open = false">
          关闭
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 路网管理弹窗。networks 是父页的 editableNetworks（每项带 editingName），
 * 行内改名直接写回这份数组，保存/删除仍由父页发请求。
 */
const emit = defineEmits(['save', 'delete', 'upload'])

const open = defineModel('open', { type: Boolean, default: false })
const networks = defineModel('networks', { type: Array, default: () => [] })
</script>

<style scoped>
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
  width: 420px;
  padding: 20px;
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(94, 206, 144, 0.08);
}

.manage-modal-width {
  width: 580px;
  max-width: 90vw;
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
}

.sub-header-desc {
  font-size: 13px;
  color: #90afa5;
}

.btn-sm {
  padding: 5px 12px;
  font-size: 12px;
  width: auto;
  flex: none;
}

/* 共用控件类：scoped 样式不穿透子组件，按项目惯例在组件内复制副本 */
.btn-submit {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.5);
  color: #031712;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.btn-submit:hover {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(94, 206, 144, 0.38);
}

.btn-reset {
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

.coord-input {
  min-width: 0;
  box-sizing: border-box;
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 6px;
  padding: 7px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  -moz-appearance: textfield;
  appearance: textfield;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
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

.pick-btn:focus-visible,
.btn-submit:focus-visible,
.btn-reset:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.manage-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.manage-table th {
  border-bottom: 1px solid rgba(94, 206, 144, 0.2);
  color: #90afa5;
  text-align: left;
  padding: 8px;
  font-weight: 600;
}

.manage-table td {
  padding: 8px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.1);
}

.empty-td {
  color: #90afa5;
}

.net-id-cell {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  color: #5ece90;
}

.edit-name-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  font-size: 12px;
}

.btn-sm-action {
  padding: 2px 8px;
  margin-right: 4px;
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

.text-center {
  text-align: center;
}
</style>