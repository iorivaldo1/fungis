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
  background: rgba(11, 17, 32, 0.75);
  backdrop-filter: blur(8px);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-content {
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 14px;
  width: 420px;
  padding: 20px;
  color: #f8fafc;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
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
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-title {
  font-size: 15px;
  font-weight: 700;
  color: #38bdf8;
}

.modal-close {
  font-size: 20px;
  cursor: pointer;
  color: #94a3b8;
}

.modal-close:hover {
  color: #ffffff;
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
  color: #94a3b8;
}

.btn-sm {
  padding: 4px 12px;
  font-size: 12px;
  width: auto;
  flex: none;
}

/* 共用控件类：scoped 样式不穿透子组件，按项目惯例在组件内复制副本 */
.btn-submit {
  background: linear-gradient(135deg, #0284c7, #2563eb);
  border: none;
  color: #ffffff;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);
  transition: all 0.2s ease;
}

.btn-submit:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(2, 132, 199, 0.6);
}

.btn-reset {
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 9px 18px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-reset:hover {
  background: rgba(71, 85, 105, 0.8);
  color: #ffffff;
}

.coord-input {
  min-width: 0;
  box-sizing: border-box;
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 7px 10px;
  color: #e2e8f0;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  outline: none;
  transition: all 0.2s ease;
  -moz-appearance: textfield;
  appearance: textfield;
}

.coord-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25);
}

.pick-btn {
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pick-btn:hover {
  background: rgba(56, 189, 248, 0.3);
}

.manage-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.manage-table th {
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
  color: #94a3b8;
  text-align: left;
  padding: 8px;
}

.manage-table td {
  padding: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.empty-td {
  color: #94a3b8;
}

.net-id-cell {
  font-family: monospace;
  color: #38bdf8;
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
  color: #64748b;
  padding: 2px 6px;
}

.btn-del-net {
  padding: 2px 8px;
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.4);
}

.btn-del-net:hover {
  background: rgba(239, 68, 68, 0.4);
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