<template>
  <!-- 上传 SHP 文件夹构建路网弹窗：内联校验与 .prj 投影预检二次确认，零原生 alert/confirm -->
  <div v-if="open" class="modal-overlay">
    <div class="modal-content">
      <div class="modal-header">
        <span class="modal-title">上传 SHP 文件夹新建路网</span>
        <span class="modal-close" role="button" tabindex="0" aria-label="关闭弹窗" @click="open = false" @keydown.enter="open = false">&times;</span>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">选择本地 SHP 文件夹 (.shp, .dbf, .shx, .prj)</label>
          <input
            type="file"
            ref="fileInput"
            class="coord-input full-width-input"
            webkitdirectory
            directory
            multiple
            @change="handleFolderSelect"
          />
        </div>
        <div class="form-group">
          <label class="form-label">路网标识 Code（仅含字母、数字、下划线）</label>
          <input
            type="text"
            v-model="netId"
            class="coord-input full-width-input"
            placeholder="例: cd_road"
          />
        </div>
        <div class="form-group">
          <label class="form-label">路网显示名称</label>
          <input
            type="text"
            v-model="netName"
            class="coord-input full-width-input"
            placeholder="例: 成都高新区路网"
          />
        </div>
        <div class="form-group">
          <label class="form-label">属性字符编码</label>
          <select v-model="encoding" class="coord-input full-width-select">
            <option value="GBK">GBK（推荐中文标准）</option>
            <option value="UTF-8">UTF-8</option>
          </select>
        </div>
        <div
          v-if="uploadMsg.show"
          class="upload-msg"
          :class="{ 'is-prj-warn': pendingPrjConfirm }"
          :style="{ color: uploadMsg.color }"
          role="status"
        >
          <div>{{ uploadMsg.text }}</div>
          <div v-if="pendingPrjConfirm" class="prj-confirm-actions">
            <button type="button" class="btn-prj-continue" @click="emit('confirm-prj')">
              继续上传
            </button>
            <button type="button" class="btn-prj-cancel" @click="emit('cancel-prj')">
              取消
            </button>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button
          type="button"
          class="btn-submit"
          :disabled="isUploading || pendingPrjConfirm"
          @click="handleSubmit"
        >
          {{ isUploading ? '构建中...' : '开始构建路网' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

defineProps({
  isUploading: { type: Boolean, default: false },
  pendingPrjConfirm: { type: Boolean, default: false },
  uploadMsg: {
    type: Object,
    default: () => ({ show: false, text: '', color: '' })
  }
})

const emit = defineEmits(['submit', 'confirm-prj', 'cancel-prj'])

const open = defineModel('open', { type: Boolean, default: false })

const fileInput = ref(null)
const netId = ref('')
const netName = ref('')
const encoding = ref('GBK')
const files = ref([])

watch(open, (val) => {
  if (!val) return
  netId.value = ''
  netName.value = ''
  encoding.value = 'GBK'
  files.value = []
  if (fileInput.value) fileInput.value.value = ''
})

function handleFolderSelect(e) {
  files.value = Array.from(e.target.files || [])
}

function handleSubmit() {
  emit('submit', {
    files: files.value,
    netId: netId.value,
    netName: netName.value,
    encoding: encoding.value
  })
}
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
  width: 440px;
  max-width: 92vw;
  padding: 20px;
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(94, 206, 144, 0.08);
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

.form-group {
  margin-bottom: 12px;
}

.form-label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #90afa5;
  margin-bottom: 7px;
  line-height: 1.2;
}

.coord-input {
  min-width: 0;
  box-sizing: border-box;
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  padding: 7px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.coord-input::placeholder {
  color: #64877c;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-select,
.full-width-input {
  width: 100%;
  box-sizing: border-box;
}

select.coord-input {
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

select.coord-input option {
  background-color: #061817;
  color: #edf7f3;
}

.btn-submit {
  width: 100%;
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

.btn-submit:focus-visible,
.btn-prj-continue:focus-visible,
.btn-prj-cancel:focus-visible,
.modal-close:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.btn-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.upload-msg {
  margin-top: 12px;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  background: rgba(4, 18, 17, 0.82);
  padding: 10px 14px;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.18);
}

.upload-msg.is-prj-warn {
  border-color: rgba(245, 158, 11, 0.45);
  background: rgba(245, 158, 11, 0.08);
}

.prj-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

.btn-prj-continue {
  padding: 4px 12px;
  border-radius: 6px;
  border: 1px solid rgba(245, 158, 11, 0.65);
  background: rgba(245, 158, 11, 0.2);
  color: #fef3c7;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-prj-continue:hover {
  background: rgba(245, 158, 11, 0.34);
}

.btn-prj-cancel {
  padding: 4px 12px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.26);
  background: transparent;
  color: #bed5cd;
  font-size: 12px;
  cursor: pointer;
}

.btn-prj-cancel:hover {
  background: rgba(94, 206, 144, 0.12);
  color: #edf7f3;
}
</style>