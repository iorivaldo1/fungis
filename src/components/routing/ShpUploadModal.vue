<template>
    <!-- 上传 SHP 新建路网 Modal 弹窗 (支持文件夹与多选文件双方案) -->
    <div v-if="visible" class="modal-overlay" @mousedown="mousedownGuard"
      @click="overlayClick(() => emit('close'), $event)">
      <div class="modal-content">
        <div class="modal-header">
          <span class="modal-title">📁 上传 SHP 新建路网 (PGRB V4)</span>
          <span class="modal-close" @click="emit('close')">&times;</span>
        </div>
        <div class="modal-body">
          <!-- 上传模式方案选择 (方案 1: 按文件夹 / 方案 2: 多选 4 个基本文件) -->
          <div class="form-group">
            <label class="form-label"> 选择上传方案</label>
            <div class="upload-mode-toggle">
              <button type="button" class="upload-mode-btn" :class="{ active: uploadMode === 'folder' }"
                @click="emit('switch-mode', 'folder')">
                📁 方案 1：选择 SHP 文件夹
              </button>
              <button type="button" class="upload-mode-btn" :class="{ active: uploadMode === 'files' }"
                @click="emit('switch-mode', 'files')">
                📑 方案 2：多选 4 个基本文件
              </button>
            </div>
          </div>

          <!-- 方案 1: 选择本地包含 Shapefile 的文件夹 -->
          <div v-if="uploadMode === 'folder'" class="form-group">
            <label class="form-label">📂 选择本地包含 Shapefile 的文件夹 (.shp, .dbf, .shx, .prj)</label>
            <input type="file" ref="shpFolderInputRef" class="coord-input full-width-input" webkitdirectory directory
              multiple @change="emit('files-change', $event, 'folder')" />
            <div class="input-sub-tip">💡 提示：直接选中存放 Shapefile 的目录，系统将自动关联匹配的主矢量与全部配套文件。</div>
            <div v-if="shpFilesSummary.show"
              :style="{ color: shpFilesSummary.color, fontSize: '11.5px', marginTop: '6px' }">
              {{ shpFilesSummary.text }}
            </div>
          </div>

          <!-- 方案 2: 多选本地 4 个基本 Shapefile 文件 -->
          <div v-else class="form-group">
            <label class="form-label">📄 多选本地 4 个基本文件 (按住 Ctrl 或 Shift 键同时多选)</label>
            <input type="file" ref="shpFilesInputRef" class="coord-input full-width-input" multiple
              accept=".shp,.dbf,.shx,.prj,.cpg,.sbn,.sbx" @change="emit('files-change', $event, 'files')" />
            <div class="input-sub-tip">
              📌 必备 4 大核心格式：<strong>.shp</strong> (几何形状)、<strong>.dbf</strong> (属性表)、<strong>.shx</strong>
              (空间索引)、<strong>.prj</strong> (坐标投影)
            </div>
            <div v-if="shpFilesSummary.show"
              :style="{ color: shpFilesSummary.color, fontSize: '11.5px', marginTop: '6px' }">
              {{ shpFilesSummary.text }}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">🔑 路网唯一标识 Code (英文字母、数字和下划线)</label>
            <input type="text" v-model="uploadNetId" class="coord-input full-width-input"
              placeholder="例: shp_cd_road 或 cd_road" />
          </div>
          <div class="form-group">
            <label class="form-label">🏷️ 路网前端显示名称</label>
            <input type="text" v-model="uploadNetName" class="coord-input full-width-input" placeholder="例: 成都局部路网" />
          </div>
          <div class="form-group">
            <label class="form-label"> 属性表字符编码</label>
            <select v-model="uploadEncoding" class="coord-input full-width-select">
              <option value="GBK">GBK (推荐中文常见标准，防止乱码)</option>
              <option value="UTF-8">UTF-8</option>
            </select>
          </div>
          <div v-if="uploadMsg.show" class="upload-msg" :style="{ color: uploadMsg.color }">
            {{ uploadMsg.text }}
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-cancel" @click="emit('close')">取消</button>
          <button type="button" class="btn-submit" :disabled="isUploadingShp" @click="emit('submit')">
            {{ isUploadingShp ? uploadSubmitText : ' 上传并编译为 V4 路网' }}
          </button>
        </div>
      </div>
    </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const visible = defineModel('visible', { type: Boolean, default: false })
const uploadMode = defineModel('uploadMode', { type: String, default: 'folder' })
const uploadNetId = defineModel('uploadNetId', { type: String, default: '' })
const uploadNetName = defineModel('uploadNetName', { type: String, default: '' })
const uploadEncoding = defineModel('uploadEncoding', { type: String, default: 'GBK' })

defineProps({
  // 父页遮罩交互函数（与其它 Modal 共用同一套实现）
  overlayClick: { type: Function, required: true },
  mousedownGuard: { type: Function, default: null },
  shpFilesSummary: { type: Object, default: () => ({}) },
  uploadMsg: { type: Object, default: () => ({}) },
  isUploadingShp: { type: Boolean, default: false },
  uploadSubmitText: { type: String, default: '' }
})

const emit = defineEmits(['close', 'switch-mode', 'files-change', 'submit'])

const shpFolderInputRef = ref(null)
const shpFilesInputRef = ref(null)

// 与拆分前 switchUploadMode 中直接清空 file input 的行为一致
watch(uploadMode, () => {
  if (shpFolderInputRef.value) shpFolderInputRef.value.value = ''
  if (shpFilesInputRef.value) shpFilesInputRef.value.value = ''
})
</script>

<style scoped>
/* 共用控件与 Modal 外壳副本 */
.form-group {
  margin-bottom: 12px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #90afa5;
  margin-bottom: 7px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  line-height: 1.2;
}

.coord-input {
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  padding: 7px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.coord-input::placeholder {
  color: #64877c;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-input,
.full-width-select {
  width: 100%;
}

.full-width-select {
  cursor: pointer;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

select.coord-input option {
  background-color: #061817;
  color: #edf7f3;
}

.btn-submit {
  flex: 2;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.5);
  color: #031712;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.btn-submit:hover:not(:disabled) {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(94, 206, 144, 0.38);
}

.btn-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.btn-cancel,
.btn-reset {
  flex: 1;
  background: rgba(11, 35, 33, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #bed5cd;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.btn-cancel:hover,
.btn-reset:hover {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.36);
  color: #edf7f3;
}

.upload-mode-btn:focus-visible,
.btn-cancel:focus-visible,
.btn-submit:focus-visible {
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

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.upload-msg {
  margin-top: 10px;
  font-size: 12px;
  padding: 8px 12px;
  background: rgba(4, 18, 17, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 7px;
}

/* 上传方案切换按钮组 */
.upload-mode-toggle {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.upload-mode-btn {
  flex: 1;
  padding: 8px 12px;
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 8px;
  color: #90afa5;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  text-align: center;
}

.upload-mode-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #edf7f3;
  border-color: rgba(94, 206, 144, 0.4);
}

.upload-mode-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.9) 0%, rgba(0, 102, 76, 0.76) 100%);
  border-color: #5ece90;
  color: #edf7f3;
  font-weight: 700;
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.24);
}

.input-sub-tip {
  font-size: 11px;
  color: #90afa5;
  margin-top: 5px;
  line-height: 1.45;
}

.input-sub-tip strong {
  color: #5ece90;
}
</style>
