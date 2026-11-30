<template>
  <!-- 路网管理 Modal 弹窗：只渲染快照数据，保存/编译/删除与新建入口全部外抛 -->
  <div id="manageModal" class="modal-overlay" :style="{ display: ui.visible ? 'block' : 'none' }">
    <div class="modal-content manage-modal-width">
      <div class="modal-header">
        <span class="modal-title">数据库路网数据集管理</span>
        <span id="btnCloseManageModal" class="modal-close" @click="$emit('close')">&times;</span>
      </div>
      <div class="modal-body max-modal-body">
        <div class="manage-sub-header">
          <span class="sub-header-desc">路网编辑与维护：</span>
          <div class="manage-header-actions">
            <button type="button" id="btnOpenUploadFolder" class="pick-btn btn-sm btn-upload-shp-badge"
              @click="$emit('open-upload', 'folder')">
              + 上传 SHP 文件夹
            </button>
            <button type="button" id="btnOpenUploadFiles" class="pick-btn btn-sm btn-upload-shp-badge"
              @click="$emit('open-upload', 'files')">
              + 多选 4 项 SHP 文件
            </button>
            <button type="button" id="btnOpenXzqFromManage" class="pick-btn btn-sm" @click="$emit('open-xzq')">
              + 相交新建路网
            </button>
          </div>
        </div>
        <div class="level-radio-group manage-level-radio">
          <label v-for="lv in levels" :key="lv.value" class="level-radio-item"
            :class="{ active: ui.level === lv.value }">
            <input type="radio" name="manageLevelFilter" :value="lv.value"
              :checked="ui.level === lv.value" @change="$emit('select-level', lv.value)">
            <span class="radio-dot"></span>
            <span class="radio-text">{{ lv.label }}</span>
          </label>
        </div>
        <table class="manage-table">
          <thead>
            <tr>
              <th style="width: 26%;">路网 ID</th>
              <th style="width: 32%;">显示名称 (可编辑)</th>
              <th style="width: 18%;">文件规模</th>
              <th style="width: 24%; text-align: center;">操作</th>
            </tr>
          </thead>
          <tbody id="manageTableBody">
            <tr v-if="!ui.rows.length">
              <td colspan="4" class="empty-td text-center">当前暂无路网配置</td>
            </tr>
            <tr v-for="row in ui.rows" :key="row.id">
              <td class="net-id-cell">
                <div>{{ row.id }}</div>
                <div v-if="row.buildTime" style="font-size: 11px; color: #64748b; margin-top: 2px;">{{ row.buildTime }}</div>
              </td>
              <td><input type="text" class="coord-input edit-name-input" :id="`editName_${row.id}`" v-model="row.name"></td>
              <td>{{ row.fileSizeFmt }}</td>
              <td class="action-cell">
                <button type="button" class="pick-btn btn-sm-action" @click="$emit('save', row)">保存</button>
                <button type="button" class="pick-btn btn-sm-action" :disabled="row.busy"
                  @click="$emit('recompile', row)">
                  {{ row.busy ? '编译中...' : '编译' }}
                </button>
                <span v-if="row.protected" class="protected-badge">系统保护</span>
                <button v-else type="button" class="pick-btn btn-del-net" @click="$emit('remove', row)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="modal-footer">
        <button type="button" id="btnCloseManageModalBtn" class="btn-reset" @click="$emit('close')">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// 行内改名直接写回父页传入的行副本（useNetworkManage 持有），保存时整行外抛
defineProps({
  ui: { type: Object, required: true },
  levels: { type: Array, default: () => [] }
})
defineEmits(['close', 'select-level', 'save', 'recompile', 'remove', 'open-upload', 'open-xzq'])
</script>
