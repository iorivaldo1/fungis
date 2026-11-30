<template>
  <!-- 导航抽屉：显隐靠 .open class（transform 过渡），步骤卡与按钮态全部来自快照 -->
  <div id="navDrawerPanel" class="nav-drawer-panel" :class="{ open: ui.visible }">
    <div class="nav-drawer-header">
      <div class="nav-header-left">
        <div>
          <div class="nav-drawer-title">路径导航指引</div>
          <div class="nav-drawer-subtitle" id="navTripSubtitle">{{ ui.subtitle }}</div>
        </div>
      </div>
      <button type="button" class="nav-close-btn" id="btnCloseNavDrawer" title="收起面板" @click="$emit('close')">&times;</button>
    </div>

    <div class="nav-drawer-body">
      <div class="nav-steps-header">
        <span>分步指引详情</span>
        <span class="nav-step-counter" id="navStepProgressText">{{ ui.progressText }}</span>
      </div>

      <div class="nav-step-ctrl-bar">
        <button type="button" class="nav-ctrl-btn" id="btnNavPrevStep" :disabled="ui.prevDisabled" @click="$emit('prev')">前一步</button>
        <button type="button" class="nav-ctrl-btn btn-curr" id="btnNavCurrStep" @click="$emit('curr')">当前步</button>
        <button type="button" class="nav-ctrl-btn" id="btnNavNextStep" :disabled="ui.nextDisabled" @click="$emit('next')">后一步</button>
      </div>

      <div class="nav-three-steps-list" id="navThreeStepsList">
        <template v-if="ui.cards.length">
          <div v-for="card in ui.cards" :key="card.key" class="nav-three-node-item"
            :class="[card.roleCls, { 'empty-node': card.empty }]" @click="$emit('go-step', card.targetIdx)">
            <template v-if="card.empty">
              <div class="empty-hint">{{ card.emptyText }}</div>
            </template>
            <template v-else>
              <div class="node-header">
                <span class="step-role-tag" :class="card.roleTagCls">{{ card.roleTagText }}</span>
                <span class="node-click-hint">点击定位</span>
              </div>
              <div class="node-body">
                <div class="maneuver-badge" :class="card.badgeCls">{{ card.badgeText }}</div>
                <div class="nav-step-content">
                  <div class="nav-step-main">{{ card.instruction }}</div>
                  <div class="nav-step-sub">
                    <span class="nav-step-dist">{{ card.distText }}</span>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </template>
        <div v-else class="nav-loading-placeholder">
          <div class="nav-spinner"></div>
          <div>正在解析沿途路名与转向节点...</div>
        </div>
      </div>
    </div>

    <div class="nav-drawer-footer">
      <button type="button" class="nav-footer-btn btn-fit-route" id="btnNavFitRoute" @click="$emit('fit')">全览路线</button>
      <button type="button" class="nav-footer-btn btn-close-nav" id="btnNavClose" @click="$emit('close')">收起指引</button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  ui: { type: Object, required: true }
})
defineEmits(['close', 'prev', 'curr', 'next', 'go-step', 'fit'])
</script>
