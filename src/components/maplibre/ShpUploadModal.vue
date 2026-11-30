<template>
  <!-- 上传 SHP 新建路网 Modal：表单值与校验提示来自快照，原生 file input 只在本组件内读写 -->
  <div id="uploadModal" class="modal-overlay" :style="{ display: ui.visible ? 'flex' : 'none' }">
    <div class="modal-content">
      <div class="modal-header">
        <span class="modal-title">上传 SHP 新建路网 (PGRB V3)</span>
        <span id="btnCloseUploadModal" class="modal-close" @click="$emit('close')">&times;</span>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">选择上传模式</label>
          <div class="upload-mode-toggle">
            <button type="button" id="btnModeFolder" class="upload-mode-btn"
              :class="{ active: ui.mode === 'folder' }" @click="$emit('switch-mode', 'folder')">方案 1：选择 SHP 文件夹</button>
            <button type="button" id="btnModeFiles" class="upload-mode-btn"
              :class="{ active: ui.mode === 'files' }" @click="$emit('switch-mode', 'files')">方案 2：多选 4 项文件</button>
          </div>
        </div>

        <div id="groupUploadFolder" class="form-group" style="margin-top: 12px;"
          v-show="ui.mode === 'folder'">
          <label class="form-label">选择包含 Shapefile 的本地文件夹 (.shp, .dbf, .shx, .prj)</label>
          <input type="file" id="shpFolderInput" ref="folderInput" class="coord-input full-width-input" webkitdirectory
            directory multiple @change="$emit('files-change', $event.target.files, 'folder')">
          <div class="input-sub-tip">提示：直接选中包含 Shapefile 的目录，系统自动匹配提取所有相关文件</div>
        </div>

        <div id="groupUploadFiles" class="form-group" style="margin-top: 12px; display: none;"
          v-show="ui.mode === 'files'">
          <label class="form-label">多选 4 项核心文件 (按住 Ctrl 或 Shift 键)</label>
          <input type="file" id="shpFilesInput" ref="filesInput" class="coord-input full-width-input" multiple
            accept=".shp,.dbf,.shx,.prj,.cpg,.sbn,.sbx" @change="$emit('files-change', $event.target.files, 'files')">
          <div class="input-sub-tip">必须同时包含 4 个基本格式：<strong>.shp</strong> (几何)、<strong>.dbf</strong>
            (属性)、<strong>.shx</strong> (索引)、<strong>.prj</strong> (投影)</div>
        </div>

        <div v-if="ui.summary.visible" id="shpFilesSummary" class="shp-files-summary"
          style="font-size: 11.5px; margin-top: 8px;" :style="{ color: ui.summary.color }">{{ ui.summary.text }}</div>

        <div class="form-group" style="margin-top: 12px;">
          <label class="form-label">路网唯一标识 Code (英文字母、数字或下划线)</label>
          <input type="text" id="netIdInput" class="coord-input full-width-input"
            placeholder="例如: shp_cd_road 或 cd_road" :value="ui.form.id"
            @input="$emit('form-change', { id: $event.target.value })">
        </div>
        <div class="form-group" style="margin-top: 12px;">
          <label class="form-label">路网显示名称</label>
          <input type="text" id="netNameInput" class="coord-input full-width-input"
            placeholder="例如: 成都道路网 (SHP)" :value="ui.form.name"
            @input="$emit('form-change', { name: $event.target.value })">
        </div>
        <div class="form-group" style="margin-top: 12px;">
          <label class="form-label">属性表字符编码</label>
          <select id="netEncodingInput" class="coord-input full-width-input" :value="ui.form.encoding"
            @change="$emit('form-change', { encoding: $event.target.value })">
            <option value="GBK">GBK (推荐，大多数国内国测标准矢量)</option>
            <option value="UTF-8">UTF-8</option>
          </select>
        </div>
        <div v-if="ui.msg.visible" id="uploadMsg" class="upload-msg" :style="{ color: ui.msg.color }">{{ ui.msg.text }}</div>
      </div>
      <div class="modal-footer">
        <button type="button" id="btnCloseUploadModalBtn" class="btn-reset" style="margin-right: 10px;" @click="$emit('close')">取消</button>
        <button type="button" id="btnSubmitUpload" class="btn-submit" :disabled="ui.submitting"
          @click="$emit('submit')">{{ ui.submitText }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

// 原生 file input 的 value 不可程序化赋值：只在弹窗打开时清空，用户才能重复选择同一批文件
const props = defineProps({ ui: { type: Object, required: true } })
defineEmits(['close', 'switch-mode', 'files-change', 'form-change', 'submit'])

const folderInput = ref(null)
const filesInput = ref(null)

watch(() => props.ui.visible, (visible) => {
  if (!visible) return
  if (folderInput.value) folderInput.value.value = ''
  if (filesInput.value) filesInput.value.value = ''
})
</script>
