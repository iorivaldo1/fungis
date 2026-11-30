<template>
  <!-- 照片预览全屏浮层：显隐与 EXIF 信息来自 composable -->
  <div id="modalPhotoPreview" class="photo-preview-modal" :style="{ display: visible ? 'flex' : 'none' }">
    <div class="photo-preview-header">
      <span id="photoPreviewTitle" style="font-weight:600; font-size:13px; color:#38bdf8;">{{ preview.name || '照片信息预览' }}</span>
      <span id="btnClosePhotoPreview" class="fungis-panel-close" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="photo-preview-img-wrap">
      <img id="photoPreviewImg" :src="preview.url" alt="照片预览">
    </div>
    <div id="photoPreviewMeta" class="photo-preview-meta">
      <template v-if="preview.name">拍摄时间: <b style="color:#f8fafc;">{{ preview.date }}</b><br>空间坐标: <span style="color:#38bdf8;">{{ preview.lng }}, {{ preview.lat }}</span></template>
    </div>
  </div>
</template>

<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  preview: { type: Object, required: true }
})
defineEmits(['close'])
</script>
