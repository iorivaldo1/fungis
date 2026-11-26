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
/* 共用控件与 Modal 外壳副本（父页 <style scoped> 不作用于子组件内部元素，需本地复制） */
.form-group {
  margin-bottom: 4px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  margin-bottom: 7px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  line-height: 1.2;
}

.coord-field .coord-input {
  flex: 1;
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 6px 8px;
  color: #e2e8f0;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  outline: none;
  min-width: 0;
  width: 100%;
  box-shadow: none;
}

.coord-input {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  outline: none;
  transition: all 0.2s ease;
}

.coord-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25);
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
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
}

.level-radio-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: #94a3b8;
  transition: all 0.2s ease;
}

.level-radio-item:hover {
  color: #e2e8f0;
}

.level-radio-item.active {
  color: #38bdf8;
  font-weight: 600;
}

.level-radio-item input[type="radio"] {
  display: none;
}

.radio-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.35);
  background: rgba(15, 23, 42, 0.85);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.level-radio-item:hover .radio-dot {
  border-color: rgba(56, 189, 248, 0.7);
}

.level-radio-item.active .radio-dot {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.15);
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.5);
}

.level-radio-item.active .radio-dot::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #38bdf8;
}


select.coord-input option {
  background-color: #0f172a;
  color: #f8fafc;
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

.pick-btn.active {
  background: #0284c7;
  color: #ffffff;
  border-color: #38bdf8;
  box-shadow: 0 0 10px rgba(2, 132, 199, 0.6);
}


.btn-upload-shp-badge {
  padding: 2px 10px;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.45);
}

.btn-upload-shp-badge:hover {
  background: rgba(16, 185, 129, 0.35);
  border-color: #34d399;
  color: #ffffff;
}




.btn-submit {
  flex: 2;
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

.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-reset {
  flex: 1;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-reset:hover {
  background: rgba(71, 85, 105, 0.8);
  color: #ffffff;
}

/* Modal 弹窗样式 */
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
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  width: 90%;
  max-width: 600px;
  padding: 20px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
  color: #f8fafc;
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

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.upload-msg {
  margin-top: 10px;
  font-size: 12px;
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
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: center;
}

.upload-mode-btn:hover {
  background: rgba(56, 189, 248, 0.15);
  color: #e2e8f0;
  border-color: rgba(56, 189, 248, 0.4);
}

.upload-mode-btn.active {
  background: rgba(16, 185, 129, 0.2);
  border-color: #10b981;
  color: #34d399;
  font-weight: 600;
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.25);
}

.input-sub-tip {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 4px;
  line-height: 1.4;
}
</style>
