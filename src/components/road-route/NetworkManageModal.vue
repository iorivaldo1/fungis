<template>
  <!-- 数据库路网数据集管理弹窗：内联反馈条 + 行内二次删除确认，零原生 alert/confirm -->
  <div v-if="open" class="modal-overlay">
    <div class="modal-content manage-modal-width">
      <div class="modal-header">
        <span class="modal-title">数据库路网数据集管理</span>
        <span class="modal-close" role="button" tabindex="0" aria-label="关闭弹窗" @click="open = false" @keydown.enter="open = false">&times;</span>
      </div>
      <div class="modal-body max-modal-body">
        <div
          v-if="notice.show"
          class="manage-notice"
          :class="`is-${notice.type}`"
          role="status"
        >
          <span>{{ notice.text }}</span>
          <button type="button" class="notice-close" @click="emit('dismiss-notice')" aria-label="关闭提示">×</button>
        </div>

        <div class="manage-sub-header">
          <span class="sub-header-desc">保留全部路网，支持重命名、上传新建与物理删除。</span>
          <button
            type="button"
            class="btn-submit btn-sm"
            @click="emit('upload')"
          >
            + 上传 SHP 文件夹
          </button>
        </div>
        <table class="manage-table">
          <thead>
            <tr>
              <th>标识与规模</th>
              <th>显示名称（可编辑）</th>
              <th class="text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="networks.length === 0">
              <td colspan="3" class="text-center empty-td">暂无配置的路网数据</td>
            </tr>
            <tr v-for="net in networks" :key="net.id">
              <td class="net-id-cell">
                <div class="net-id-text">{{ net.id }}</div>
                <div class="net-meta-sub">
                  <span>{{ net.levelLabel || '基础路网' }}</span>
                  <template v-if="net.edgeCount !== null">
                    <span aria-hidden="true">·</span>
                    <span class="meta-num">{{ net.edgeCount.toLocaleString() }} 边</span>
                  </template>
                </div>
              </td>
              <td>
                <input
                  type="text"
                  v-model="net.editingName"
                  class="coord-input edit-name-input"
                  :aria-label="`${net.id} 显示名称`"
                />
              </td>
              <td class="text-right action-cell">
                <template v-if="pendingDeleteId === net.id">
                  <span class="del-confirm-hint">将同步删除物理表</span>
                  <button
                    type="button"
                    class="pick-btn btn-del-confirm"
                    @click="emit('confirm-delete', net)"
                  >
                    确认删除
                  </button>
                  <button
                    type="button"
                    class="pick-btn btn-cancel-inline"
                    @click="emit('cancel-delete')"
                  >
                    取消
                  </button>
                </template>
                <template v-else>
                  <button
                    type="button"
                    class="pick-btn btn-sm-action"
                    @click="emit('save', net)"
                  >
                    保存
                  </button>
                  <span v-if="net.id === 'shjd_road'" class="protected-text">系统保护</span>
                  <button
                    v-else
                    type="button"
                    class="pick-btn btn-del-net"
                    @click="emit('request-delete', net)"
                  >
                    删除
                  </button>
                </template>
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
defineProps({
  pendingDeleteId: { type: String, default: null },
  notice: {
    type: Object,
    default: () => ({ show: false, type: 'info', text: '' })
  }
})

const emit = defineEmits([
  'save',
  'request-delete',
  'confirm-delete',
  'cancel-delete',
  'dismiss-notice',
  'upload'
])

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
  width: 680px;
  max-width: 92vw;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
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
  line-height: 1;
  cursor: pointer;
  color: #90afa5;
  padding: 2px 6px;
  border-radius: 6px;
  transition: color 0.16s ease, background 0.16s ease;
}

.modal-close:hover {
  color: #edf7f3;
  background: rgba(94, 206, 144, 0.12);
}

.max-modal-body {
  max-height: 62vh;
  overflow-y: auto;
}

.manage-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.5;
  border: 1px solid rgba(94, 206, 144, 0.28);
  background: rgba(94, 206, 144, 0.1);
  color: #d1fae5;
}

.manage-notice.is-warning {
  border-color: rgba(245, 158, 11, 0.42);
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
}

.manage-notice.is-error {
  border-color: rgba(248, 113, 113, 0.45);
  background: rgba(239, 68, 68, 0.12);
  color: #fecaca;
}

.notice-close {
  background: transparent;
  border: none;
  color: inherit;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.78;
  padding: 0 2px;
}

.notice-close:hover {
  opacity: 1;
}

.manage-sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.sub-header-desc {
  font-size: 12.5px;
  color: #90afa5;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12px;
  width: auto;
  flex: none;
  white-space: nowrap;
}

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
  transition: transform 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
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
  padding: 8px 18px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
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
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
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
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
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
.btn-reset:focus-visible,
.modal-close:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.manage-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.manage-table th {
  border-bottom: 1px solid rgba(94, 206, 144, 0.2);
  color: #90afa5;
  text-align: left;
  padding: 8px;
  font-weight: 600;
  white-space: nowrap;
}

.manage-table td {
  padding: 8px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.1);
  vertical-align: middle;
}

.empty-td {
  color: #90afa5;
  padding: 18px 8px;
}

.net-id-cell {
  min-width: 170px;
}

.net-id-text {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: #5ece90;
  font-size: 12px;
}

.net-meta-sub {
  margin-top: 2px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #82a398;
}

.meta-num {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.edit-name-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  font-size: 12px;
}

.action-cell {
  white-space: nowrap;
}

.btn-sm-action {
  padding: 2px 9px;
  margin-right: 6px;
}

.protected-text {
  font-size: 11px;
  color: #6f9186;
  padding: 2px 4px;
}

.btn-del-net {
  padding: 2px 9px;
  background: rgba(239, 68, 68, 0.14);
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.36);
}

.btn-del-net:hover {
  background: rgba(239, 68, 68, 0.28);
  border-color: rgba(248, 113, 113, 0.55);
  color: #fee2e2;
}

.del-confirm-hint {
  display: block;
  margin-bottom: 4px;
  font-size: 11px;
  color: #fca5a5;
}

.btn-del-confirm {
  padding: 2px 9px;
  margin-right: 5px;
  background: rgba(220, 38, 38, 0.85);
  color: #fff;
  border-color: rgba(248, 113, 113, 0.8);
}

.btn-del-confirm:hover {
  background: rgba(239, 68, 68, 0.95);
}

.btn-cancel-inline {
  padding: 2px 8px;
  background: transparent;
  color: #bed5cd;
  border-color: rgba(94, 206, 144, 0.26);
}

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.text-center {
  text-align: center;
}

.text-right {
  text-align: right;
}
</style>