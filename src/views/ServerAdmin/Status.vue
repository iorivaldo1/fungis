<template>
  <div class="status-dashboard">
    <header class="dashboard-header">
      <div class="header-content">
        <div class="icon-wrapper">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
            stroke-linejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
        </div>
        <div class="title-container">
          <div>
            <h2>后台设置与服务器监控</h2>
            <p>Admin Settings & Real-time Services Monitoring</p>
          </div>
          <button class="refresh-btn" @click="handleRefresh" :disabled="loading" title="手动刷新">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round" :class="{ 'spin': loading }">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
          </button>
        </div>
      </div>
      <button class="logout-btn" @click="handleLogout">
        退出登录
      </button>
    </header>

    <div class="metrics-grid">
      <!-- 天地图 Token 配置卡片 -->
      <div class="metric-card tdt-token-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon tdt-icon">🗺️</div>
            <h3>天地图 API Token 配置</h3>
          </div>
          <span class="status-badge" :class="isAdmin ? 'online' : 'warning'">
            <span class="pulse-dot"></span>
            {{ isAdmin ? '管理员(可编辑)' : '只读权限' }}
          </span>
        </div>
        <div class="card-body" v-if="!loadingToken">
          <div class="token-info-box">
            <div class="stat-row">
              <span>当前生效 Token</span>
              <span class="token-display">
                <code>{{ showToken ? currentToken : maskToken(currentToken) }}</code>
                <button class="icon-toggle-btn" @click="showToken = !showToken" :title="showToken ? '隐匿' : '明文显示'">
                  {{ showToken ? '👁️' : '🔒' }}
                </button>
              </span>
            </div>
            <div class="stat-row mt" v-if="tokenUpdatedAt">
              <span>配置文件更新时间</span>
              <span class="stat-value" style="font-size: 12px; color: #94a3b8;">{{ tokenUpdatedAt }}</span>
            </div>
          </div>

          <div class="token-edit-form">
            <div class="preset-tokens">
              <span class="preset-label">预设 Key 快速填入：</span>
              <div class="preset-btns">
                <button 
                  v-for="(tok, idx) in presetTokens" 
                  :key="idx" 
                  class="preset-btn"
                  :class="{ active: (newTokenInput ? newTokenInput === tok.val : currentToken === tok.val) }"
                  @click="newTokenInput = tok.val"
                  :title="tok.val"
                  :disabled="!isAdmin"
                >
                  {{ tok.name }}
                </button>
              </div>
            </div>
            <div class="input-group">
              <input 
                type="text" 
                v-model="newTokenInput" 
                placeholder="输入或选择预设天地图 Key / Token" 
                :disabled="!isAdmin || updatingToken"
                class="token-input"
                @keyup.enter="handleSaveToken"
              />
              <button 
                class="save-token-btn" 
                @click="handleSaveToken" 
                :disabled="!isAdmin || updatingToken || !newTokenInput.trim()"
              >
                {{ updatingToken ? '保存中...' : '保存并切换' }}
              </button>
            </div>
            <div class="permission-tip" v-if="!isAdmin">
              🔒 只有后台管理员 (serverAdmin 权限) 可以修改配置文件中的天地图 Token。
            </div>
            <div class="token-msg" :class="tokenMsgType" v-if="tokenMsg">
              {{ tokenMsg }}
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- MapLibre 矢量瓦片最大级别配置卡片 -->
      <div class="metric-card maplibre-zoom-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon maplibre-icon">📐</div>
            <h3>MapLibre 切片最大层级配置</h3>
          </div>
          <span class="status-badge" :class="isAdmin ? 'online' : 'warning'">
            <span class="pulse-dot"></span>
            {{ isAdmin ? '管理员(可配置)' : '只读权限' }}
          </span>
        </div>
        <div class="card-body" v-if="!loadingZoom">
          <div class="token-info-box">
            <div class="stat-row">
              <span>当前生效层级</span>
              <span class="zoom-display">
                <code class="zoom-badge">Level {{ currentMaxZoom }}</code>
                <span class="zoom-desc" style="font-size: 12px; color: #94a3b8; margin-left: 8px;">
                  ({{ getZoomDescription(currentMaxZoom) }})
                </span>
              </span>
            </div>
            <div class="stat-row mt" v-if="zoomUpdatedAt">
              <span>配置更新时间</span>
              <span class="stat-value" style="font-size: 12px; color: #94a3b8;">{{ zoomUpdatedAt }}</span>
            </div>
          </div>

          <div class="token-edit-form">
            <div class="preset-tokens">
              <span class="preset-label">快捷预设级别选择：</span>
              <div class="preset-btns">
                <button 
                  v-for="(preset, idx) in presetZooms" 
                  :key="idx" 
                  class="preset-btn"
                  :class="{ active: (newZoomInput ? Number(newZoomInput) === preset.val : currentMaxZoom === preset.val) }"
                  @click="newZoomInput = preset.val"
                  :title="preset.desc"
                  :disabled="!isAdmin"
                >
                  {{ preset.label }}
                </button>
              </div>
            </div>
            <div class="input-group">
              <input 
                type="number" 
                v-model.number="newZoomInput" 
                placeholder="输入切片最大层级 (例如 14)" 
                min="1"
                max="22"
                :disabled="!isAdmin || updatingZoom"
                class="token-input"
                @keyup.enter="handleSaveZoom"
              />
              <button 
                class="save-token-btn save-zoom-btn" 
                @click="handleSaveZoom" 
                :disabled="!isAdmin || updatingZoom || !newZoomInput"
              >
                {{ updatingZoom ? '保存中...' : '保存配置' }}
              </button>
            </div>
            <div class="permission-tip" v-if="!isAdmin">
              🔒 只有后台管理员 (serverAdmin 权限) 可以修改切片最大层级配置。
            </div>
            <div class="token-msg" :class="zoomMsgType" v-if="zoomMsg">
              {{ zoomMsg }}
            </div>

            <!-- 服务端全局同步命令展示（可复制） -->
            <div class="server-sync-hint" v-if="showServerSyncCommand">
              <div class="hint-title">💡 服务端全局同步命令 (选填，多终端/访客统一生效)：</div>
              <div class="command-box">
                <code>{{ serverSyncCommand }}</code>
                <button class="copy-cmd-btn" @click="copySyncCommand" :title="'点击复制命令'">
                  {{ copiedCmd ? '已复制 ✔️' : '复制命令' }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- 地图工作台移动端入口开关配置卡片 -->
      <div class="metric-card mobile-entry-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon mobile-entry-icon">📱</div>
            <h3>地图工作台入口配置</h3>
          </div>
          <span class="status-badge" :class="showMobileEntry ? 'online' : 'offline-muted'">
            <span class="pulse-dot"></span>
            {{ showMobileEntry ? '已开启' : '已关闭' }}
          </span>
        </div>
        <div class="card-body" v-if="!loadingMobileEntry">
          <div class="token-info-box">
            <div class="stat-row">
              <span>当前显示状态</span>
              <span class="mobile-state-badge" :class="{ active: showMobileEntry }">
                {{ showMobileEntry ? '已开启 · 菜单与首页卡片可见' : '已关闭 · 默认隐藏（直链仍可访问）' }}
              </span>
            </div>
            <div class="stat-row mt" v-if="mobileEntryUpdatedAt">
              <span>配置更新时间</span>
              <span class="stat-value" style="font-size: 12px; color: #94a3b8;">{{ mobileEntryUpdatedAt }}</span>
            </div>
          </div>

          <div class="token-edit-form">
            <div class="switch-control-row">
              <div class="switch-meta">
                <span class="switch-title">显示「移动端」子菜单与首页卡片</span>
                <span class="switch-desc">开启后在左侧「地图工作台」与首页分类卡片中展示移动端入口</span>
              </div>
              <button
                type="button"
                role="switch"
                :aria-checked="showMobileEntry"
                aria-label="切换地图工作台移动端入口显示状态"
                class="switch-toggle"
                :class="{ active: showMobileEntry }"
                :disabled="!isAdmin || updatingMobileEntry"
                @click="handleToggleMobileEntry"
              >
                <span class="switch-thumb"></span>
              </button>
            </div>

            <div class="permission-tip" v-if="!isAdmin">
              🔒 只有后台管理员 (serverAdmin 权限) 可以修改地图工作台入口开关。
            </div>
            <div class="token-msg" :class="mobileEntryMsgType" v-if="mobileEntryMsg">
              {{ mobileEntryMsg }}
            </div>

            <div class="server-sync-hint mobile-sync-hint" v-if="showMobileSyncCommand">
              <div class="hint-title">💡 服务端全局同步命令 (选填，多终端/访客统一生效)：</div>
              <div class="command-box">
                <code>{{ mobileSyncCommand }}</code>
                <button class="copy-cmd-btn mobile-copy-btn" @click="copyMobileSyncCommand" :title="'点击复制命令'">
                  {{ copiedMobileCmd ? '已复制 ✔️' : '复制命令' }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- 规划路径 Shader 动效配置卡片 -->
      <div class="metric-card route-shader-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon route-shader-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 18c4 0 4-12 8-12s4 12 8 12"></path>
                <circle cx="4" cy="18" r="2"></circle>
                <circle cx="20" cy="18" r="2"></circle>
              </svg>
            </div>
            <h3>规划路径 Shader 动效配置</h3>
          </div>
          <span class="status-badge online">
            <span class="pulse-dot"></span>
            {{ activeRouteShaderMeta.label }}
          </span>
        </div>
        <div class="card-body" v-if="!loadingRouteShader">
          <div class="token-info-box">
            <div class="stat-row">
              <span>当前生效风格</span>
              <span class="route-shader-badge">
                {{ activeRouteShaderMeta.label }} · {{ activeRouteShaderMeta.badge }}
              </span>
            </div>
            <div class="stat-row mt">
              <span>覆盖地图引擎</span>
              <span class="stat-value" style="width: auto; font-size: 12px; color: #cbd5e1;">
                MapLibre &amp; Leaflet（单路线 / 多路线）
              </span>
            </div>
            <div class="stat-row mt" v-if="routeShaderUpdatedAt">
              <span>配置更新时间</span>
              <span class="stat-value" style="width: auto; font-size: 12px; color: #94a3b8;">{{ routeShaderUpdatedAt }}</span>
            </div>
          </div>

          <div class="token-edit-form">
            <div class="shader-option-list">
              <button
                v-for="opt in routeShaderOptions"
                :key="opt.value"
                type="button"
                class="shader-option-card"
                :class="{ active: currentRouteShaderStyle === opt.value }"
                :disabled="!isAdmin || updatingRouteShader"
                @click="handleSelectRouteShaderStyle(opt.value)"
              >
                <div class="shader-option-top">
                  <span class="shader-option-name">{{ opt.label }}</span>
                  <span class="shader-option-tag" :class="{ active: currentRouteShaderStyle === opt.value }">
                    {{ currentRouteShaderStyle === opt.value ? '当前生效' : opt.badge }}
                  </span>
                </div>
                <div class="shader-preview-track" :class="opt.previewClass" aria-hidden="true">
                  <span class="shader-preview-beam"></span>
                  <span class="shader-preview-beam secondary"></span>
                </div>
                <p class="shader-option-desc">{{ opt.desc }}</p>
              </button>
            </div>

            <div class="permission-tip" v-if="!isAdmin">
              🔒 只有后台管理员 (serverAdmin 权限) 可以切换规划路径 Shader 动态效果。
            </div>
            <div class="token-msg" :class="routeShaderMsgType" v-if="routeShaderMsg">
              {{ routeShaderMsg }}
            </div>

            <div class="server-sync-hint route-shader-sync-hint" v-if="showRouteShaderSyncCommand">
              <div class="hint-title">💡 服务端全局同步命令 (选填，多终端/访客统一生效)：</div>
              <div class="command-box">
                <code>{{ routeShaderSyncCommand }}</code>
                <button class="copy-cmd-btn route-shader-copy-btn" @click="copyRouteShaderSyncCommand" :title="'点击复制命令'">
                  {{ copiedRouteShaderCmd ? '已复制 ✔️' : '复制命令' }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- 起终点 3D 立体模型 Shader 风格配置 -->
      <div class="metric-card pin-shader-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon pin-shader-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 20 8.5 12 15 4 8.5 12 2"></polygon>
                <polyline points="4 14 12 20.5 20 14"></polyline>
                <line x1="12" y1="15" x2="12" y2="20.5"></line>
              </svg>
            </div>
            <h3>起终点 3D 模型 Shader 配置</h3>
          </div>
          <span class="status-badge online">
            {{ activePinShaderMeta.label }}
          </span>
        </div>
        <div class="card-body" v-if="!loadingPinShader">
          <div class="token-info-box">
            <div class="stat-row">
              <span>当前生效造型</span>
              <span class="pin-shader-status-text">
                {{ activePinShaderMeta.label }} · {{ activePinShaderMeta.badge }}
              </span>
            </div>
            <div class="stat-row mt">
              <span>覆盖标记范围</span>
              <span class="stat-value" style="width: auto; font-size: 12px; color: #cbd5e1;">
                MapLibre &amp; Leaflet（起终点 / D1·S1 多点）
              </span>
            </div>
            <div class="stat-row mt" v-if="pinShaderUpdatedAt">
              <span>配置更新时间</span>
              <span class="stat-value" style="width: auto; font-size: 12px; color: #94a3b8;">{{ pinShaderUpdatedAt }}</span>
            </div>
          </div>

          <div class="token-edit-form">
            <div class="shader-option-list">
              <button
                v-for="opt in pinShaderOptions"
                :key="opt.value"
                type="button"
                class="shader-option-card pin-option-card"
                :class="{ active: currentPinShaderStyle === opt.value }"
                :disabled="!isAdmin || updatingPinShader"
                @click="handleSelectPinShaderStyle(opt.value)"
              >
                <div class="shader-option-top">
                  <span class="shader-option-name">{{ opt.label }}</span>
                  <span class="pin-option-meta" :class="{ active: currentPinShaderStyle === opt.value }">
                    {{ currentPinShaderStyle === opt.value ? '当前生效' : opt.badge }}
                  </span>
                </div>
                <div class="pin-preview-stage" :class="opt.previewClass" aria-hidden="true">
                  <div class="pin-preview-unit origin">
                    <span class="pin-preview-body"></span>
                    <span class="pin-preview-ring"></span>
                  </div>
                  <div class="pin-preview-link"></div>
                  <div class="pin-preview-unit dest">
                    <span class="pin-preview-body"></span>
                    <span class="pin-preview-ring"></span>
                  </div>
                </div>
                <p class="shader-option-desc">{{ opt.desc }}</p>
              </button>
            </div>

            <div class="permission-tip" v-if="!isAdmin">
              只有后台管理员 (serverAdmin 权限) 可以切换起终点 3D 模型风格。
            </div>
            <div class="token-msg" :class="pinShaderMsgType" v-if="pinShaderMsg">
              {{ pinShaderMsg }}
            </div>

            <div class="server-sync-hint pin-shader-sync-hint" v-if="showPinShaderSyncCommand">
              <div class="hint-title">服务端全局同步命令 (选填，多终端/访客统一生效)：</div>
              <div class="command-box">
                <code>{{ pinShaderSyncCommand }}</code>
                <button class="copy-cmd-btn pin-shader-copy-btn" @click="copyPinShaderSyncCommand" :title="'点击复制命令'">
                  {{ copiedPinShaderCmd ? '已复制' : '复制命令' }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- 整体服务器状态 -->
      <div class="metric-card server-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
                <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
                <line x1="6" y1="6" x2="6.01" y2="6"></line>
                <line x1="6" y1="18" x2="6.01" y2="18"></line>
              </svg></div>
            <h3>宿主机状态</h3>
          </div>
          <span class="status-badge" :class="status.server.state">
            <span class="pulse-dot"></span>
            {{ status.server.state === 'online' ? '运行中' : '异常' }}
          </span>
        </div>
        <div class="card-body" v-if="!loading">
          <div class="stat-row">
            <span>CPU 使用率</span>
            <div class="progress-bar-bg">
              <div class="progress-bar" :style="{ width: status.server.cpu + '%' }"
                :class="getCpuColor(status.server.cpu)"></div>
            </div>
            <span class="stat-value">{{ status.server.cpu }}%</span>
          </div>
          <div class="stat-row"
            :title="status.server.usedMemoryStr ? (status.server.usedMemoryStr + ' / ' + status.server.totalMemoryStr) : ''">
            <span>内存使用率</span>
            <div class="progress-bar-bg">
              <div class="progress-bar" :style="{ width: status.server.memory + '%' }"
                :class="getCpuColor(status.server.memory)"></div>
            </div>
            <span class="stat-value" style="width: auto; min-width: 40px;">
              {{ status.server.memory }}%
              <small v-if="status.server.usedMemoryStr" style="color: #94a3b8; font-size: 12px; margin-left: 4px;">({{ status.server.usedMemoryStr }} / {{ status.server.totalMemoryStr }})</small>
            </span>
          </div>
          <div class="stat-row mt">
            <span>运行时间</span>
            <span class="stat-value">{{ status.server.uptime }}</span>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- Java Services -->
      <div class="metric-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon spring-icon">J</div>
            <h3>Java 进程</h3>
          </div>
          <span class="status-badge" :class="status.springboot.state">
            <span class="pulse-dot"></span>
            {{ status.springboot.state === 'online' ? '运行中' : '异常' }}
          </span>
        </div>
        <div class="card-body" v-if="!loading">
          <div class="stat-row">
            <span>JVM 内存</span>
            <div class="progress-bar-bg">
              <div class="progress-bar bg-success"
                :style="{ width: (status.springboot.memory / 4096 * 100).toFixed(0) + '%' }"></div>
            </div>
            <span class="stat-value">{{ status.springboot.memory }} MB</span>
          </div>

          <div class="app-list-container mt" style="margin-top: 12px; padding-top: 12px;">
            <div class="app-list-title">系统运行中的 Java 服务 ({{ status.springboot.processes?.length || 0 }})</div>
            <div class="app-list" style="max-height: 180px;">
              <div v-for="proc in status.springboot.processes" :key="proc.pid" class="app-item">
                <div class="app-name" style="word-break: break-all; font-size: 12px; padding-right: 8px;">{{ proc.name
                  || 'java.exe' }}</div>
                <div class="app-status running" style="flex-shrink: 0;">
                  <span class="status-dot"></span>
                  PID: {{ proc.pid }}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- Tomcat -->
      <div class="metric-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon tomcat-icon">T</div>
            <h3>Tomcat</h3>
          </div>
          <span class="status-badge" :class="status.tomcat.state">
            <span class="pulse-dot"></span>
            {{ status.tomcat.state === 'online' ? '运行中' : '异常' }}
          </span>
        </div>
        <div class="card-body" v-if="!loading">
          <div class="stat-box-container">
            <div class="stat-box">
              <span class="label">线程池</span>
              <span class="value">{{ status.tomcat.threads }}</span>
            </div>
            <div class="stat-box">
              <span class="label">请求吞吐量</span>
              <span class="value">{{ status.tomcat.tps }} /s</span>
            </div>
          </div>
          <div class="stat-row mt">
            <span>会话数量</span>
            <span class="stat-value">{{ status.tomcat.sessions }}</span>
          </div>
          <div class="app-list-container mt">
            <div class="app-list-title">已部署服务 ({{ status.tomcat.apps.length }})</div>
            <div class="app-list">
              <div v-for="(app, index) in status.tomcat.apps" :key="index" class="app-item">
                <div class="app-name">{{ app.name }}</div>
                <div class="app-status" :class="app.status">
                  <span class="status-dot"></span>
                  {{ app.status === 'running' ? '运行中' : '已停止' }}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>

      <!-- GeoServer -->
      <div class="metric-card">
        <div class="card-header">
          <div class="service-info">
            <div class="service-icon geo-icon">G</div>
            <h3>GeoServer</h3>
          </div>
          <span class="status-badge" :class="status.geoserver.state">
            <span class="pulse-dot"></span>
            {{ status.geoserver.state === 'online' ? '运行中' : '异常' }}
          </span>
        </div>
        <div class="card-body" v-if="!loading">
          <div class="stat-box-container" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
            <div class="stat-box">
              <span class="label">WMTS 响应</span>
              <span class="value">{{ status.geoserver.wmsLatency }}ms</span>
            </div>
            <div class="stat-box">
              <span class="label">GWC 缓存</span>
              <span class="value">{{ status.geoserver.cache }} MB</span>
            </div>
            <div class="stat-box">
              <span class="label">GPW 缓存</span>
              <span class="value">{{ status.geoserver.gpwCache }} MB</span>
            </div>
          </div>
          <div class="stat-row mt">
            <span>正在处理请求</span>
            <span class="stat-value">{{ status.geoserver.processing }}</span>
          </div>
        </div>
        <div class="skeleton-loader" v-else></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { setToken, api } from '@/utils/request.js'
import { getTiandituToken, switchTiandituToken } from '@/utils/tiandituToken.js'
import {
  getLocalMaxZoom,
  saveLocalMaxZoom,
  getZoomDescription,
  generateServerSyncCommand,
  STORAGE_TIME_KEY,
  getMobileEntryVisible,
  saveMobileEntryVisible,
  MOBILE_ENTRY_TIME_KEY,
  ROUTE_SHADER_OPTIONS,
  ROUTE_SHADER_TIME_KEY,
  getRouteShaderStyle,
  saveRouteShaderStyle,
  getRouteShaderOption,
  PIN_SHADER_OPTIONS,
  PIN_SHADER_TIME_KEY,
  getPinShaderStyle,
  savePinShaderStyle,
  getPinShaderOption
} from '@/utils/mapConfig.js'

const router = useRouter()
const loading = ref(true)

const presetTokens = [
  { name: 'Key 1 (默认)', val: '73a87062ca36baaed0feebe7989f453a' },
  { name: 'Key 2', val: 'ce4546b64fa98c94f8fbc75a4f897919' },
  { name: 'Key 3', val: '251fde23a9628cd71799ed209e7292ab' },
  { name: 'Key 4', val: '439681263a168a3cb87a19c93b209ecb' }
]

const isAdmin = ref(true)
const currentToken = ref('')
const newTokenInput = ref('')
const tokenUpdatedAt = ref('')
const loadingToken = ref(true)
const updatingToken = ref(false)
const showToken = ref(false)
const tokenMsg = ref('')
const tokenMsgType = ref('success')

const maskToken = (tok) => {
  if (!tok || tok.length < 8) return '********'
  return tok.substring(0, 4) + '****************' + tok.substring(tok.length - 4)
}

const fetchTokenData = async () => {
  loadingToken.value = true
  try {
    const tok = await getTiandituToken()
    currentToken.value = tok
    const authority = sessionStorage.getItem('authority')
    isAdmin.value = (authority === 'serverAdmin' || authority === 'admin' || authority === null || authority === undefined)
  } catch (e) {
    console.error('加载天地图 Token 失败:', e)
  } finally {
    loadingToken.value = false
  }
}

const handleSaveToken = async () => {
  if (!newTokenInput.value.trim()) return
  updatingToken.value = true
  tokenMsg.value = ''
  try {
    await switchTiandituToken(newTokenInput.value.trim())
    currentToken.value = newTokenInput.value.trim()
    newTokenInput.value = ''
    tokenMsg.value = '✅ Token 切换成功！配置文件已更新，天地图已实时刷新生效。'
    tokenMsgType.value = 'success'
    tokenUpdatedAt.value = new Date().toLocaleString()
  } catch (err) {
    tokenMsg.value = '❌ ' + (err.message || '切换失败')
    tokenMsgType.value = 'error'
  } finally {
    updatingToken.value = false
  }
}

// MapLibre 最大瓦片层级配置
const presetZooms = [
  { val: 12, label: '12 级 (市级)', desc: '市级宏观概览' },
  { val: 13, label: '13 级 (区县)', desc: '区县级中尺度' },
  { val: 14, label: '14 级 (默认街道)', desc: '街道/村级，当前已解压数据层级' },
  { val: 15, label: '15 级 (高精细)', desc: '高精细建筑道路 (需服务器解压15级)' },
  { val: 16, label: '16 级 (极精细)', desc: '极高精度局部瓦片' }
]

const currentMaxZoom = ref(14)
const newZoomInput = ref(14)
const zoomUpdatedAt = ref('')
const loadingZoom = ref(true)
const updatingZoom = ref(false)
const zoomMsg = ref('')
const zoomMsgType = ref('success')
const copiedCmd = ref(false)
const showServerSyncCommand = ref(false)
const serverSyncCommand = ref('')

const fetchZoomData = async () => {
  loadingZoom.value = true
  try {
    const z = await getLocalMaxZoom()
    currentMaxZoom.value = z
    newZoomInput.value = z
    zoomUpdatedAt.value = localStorage.getItem(STORAGE_TIME_KEY) || ''
    serverSyncCommand.value = generateServerSyncCommand(z)
  } catch (e) {
    console.error('加载 MapLibre 切片层级配置失败:', e)
  } finally {
    loadingZoom.value = false
  }
}

const handleSaveZoom = async () => {
  if (!newZoomInput.value) return
  updatingZoom.value = true
  zoomMsg.value = ''
  try {
    const val = await saveLocalMaxZoom(newZoomInput.value)
    currentMaxZoom.value = val
    zoomUpdatedAt.value = new Date().toLocaleString()
    serverSyncCommand.value = generateServerSyncCommand(val)
    showServerSyncCommand.value = true
    zoomMsg.value = `✅ MapLibre 切片最大层级已更新为 ${val} 级！本浏览器已即时生效。`
    zoomMsgType.value = 'success'
  } catch (err) {
    zoomMsg.value = '❌ ' + (err.message || '保存配置失败')
    zoomMsgType.value = 'error'
  } finally {
    updatingZoom.value = false
  }
}

const copySyncCommand = async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(serverSyncCommand.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = serverSyncCommand.value
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    copiedCmd.value = true
    setTimeout(() => {
      copiedCmd.value = false
    }, 2500)
  } catch (e) {
    console.error('复制命令失败:', e)
  }
}

// 地图工作台移动端入口显示开关配置
const showMobileEntry = ref(false)
const mobileEntryUpdatedAt = ref('')
const loadingMobileEntry = ref(true)
const updatingMobileEntry = ref(false)
const mobileEntryMsg = ref('')
const mobileEntryMsgType = ref('success')
const showMobileSyncCommand = ref(false)
const mobileSyncCommand = ref('')
const copiedMobileCmd = ref(false)

const fetchMobileEntryData = async () => {
  loadingMobileEntry.value = true
  try {
    const visible = await getMobileEntryVisible()
    showMobileEntry.value = visible
    mobileEntryUpdatedAt.value = localStorage.getItem(MOBILE_ENTRY_TIME_KEY) || ''
    mobileSyncCommand.value = generateServerSyncCommand(currentMaxZoom.value, visible)
  } catch (e) {
    console.error('加载移动端入口开关配置失败:', e)
  } finally {
    loadingMobileEntry.value = false
  }
}

const handleToggleMobileEntry = async () => {
  if (!isAdmin.value || updatingMobileEntry.value) return
  updatingMobileEntry.value = true
  mobileEntryMsg.value = ''
  try {
    const nextVal = await saveMobileEntryVisible(!showMobileEntry.value)
    showMobileEntry.value = nextVal
    mobileEntryUpdatedAt.value = new Date().toLocaleString()
    mobileSyncCommand.value = generateServerSyncCommand(currentMaxZoom.value, nextVal)
    serverSyncCommand.value = mobileSyncCommand.value
    showMobileSyncCommand.value = true
    mobileEntryMsg.value = nextVal
      ? '✅ 已开启：地图工作台「移动端」子菜单与首页卡片现已显示。'
      : '✅ 已关闭：地图工作台「移动端」子菜单与首页卡片现已隐藏（直链仍可访问）。'
    mobileEntryMsgType.value = 'success'
  } catch (err) {
    mobileEntryMsg.value = '❌ ' + (err.message || '更新开关配置失败')
    mobileEntryMsgType.value = 'error'
  } finally {
    updatingMobileEntry.value = false
  }
}

const copyMobileSyncCommand = async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(mobileSyncCommand.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = mobileSyncCommand.value
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    copiedMobileCmd.value = true
    setTimeout(() => {
      copiedMobileCmd.value = false
    }, 2500)
  } catch (e) {
    console.error('复制命令失败:', e)
  }
}

// 规划路径 Shader 动态效果配置
const routeShaderOptions = ROUTE_SHADER_OPTIONS
const currentRouteShaderStyle = ref('flow_pulse')
const routeShaderUpdatedAt = ref('')
const loadingRouteShader = ref(true)
const updatingRouteShader = ref(false)
const routeShaderMsg = ref('')
const routeShaderMsgType = ref('success')
const showRouteShaderSyncCommand = ref(false)
const routeShaderSyncCommand = ref('')
const copiedRouteShaderCmd = ref(false)

const activeRouteShaderMeta = computed(() => getRouteShaderOption(currentRouteShaderStyle.value))

const fetchRouteShaderData = async () => {
  loadingRouteShader.value = true
  try {
    const style = await getRouteShaderStyle()
    currentRouteShaderStyle.value = style
    routeShaderUpdatedAt.value = localStorage.getItem(ROUTE_SHADER_TIME_KEY) || ''
    routeShaderSyncCommand.value = generateServerSyncCommand(currentMaxZoom.value, showMobileEntry.value, style)
  } catch (e) {
    console.error('加载规划路径 Shader 动效配置失败:', e)
  } finally {
    loadingRouteShader.value = false
  }
}

const handleSelectRouteShaderStyle = async (styleValue) => {
  if (!isAdmin.value || updatingRouteShader.value || styleValue === currentRouteShaderStyle.value) return
  updatingRouteShader.value = true
  routeShaderMsg.value = ''
  try {
    const nextStyle = await saveRouteShaderStyle(styleValue)
    currentRouteShaderStyle.value = nextStyle
    routeShaderUpdatedAt.value = new Date().toLocaleString()
    const syncCmd = generateServerSyncCommand(currentMaxZoom.value, showMobileEntry.value, nextStyle, currentPinShaderStyle.value)
    routeShaderSyncCommand.value = syncCmd
    pinShaderSyncCommand.value = syncCmd
    serverSyncCommand.value = syncCmd
    mobileSyncCommand.value = syncCmd
    showRouteShaderSyncCommand.value = true
    const meta = getRouteShaderOption(nextStyle)
    routeShaderMsg.value = `✅ 已切换为「${meta.label}」，MapLibre 与 Leaflet 规划路径已即时生效。`
    routeShaderMsgType.value = 'success'
  } catch (err) {
    routeShaderMsg.value = '❌ ' + (err.message || '切换规划路径 Shader 动效失败')
    routeShaderMsgType.value = 'error'
  } finally {
    updatingRouteShader.value = false
  }
}

const copyRouteShaderSyncCommand = async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(routeShaderSyncCommand.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = routeShaderSyncCommand.value
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    copiedRouteShaderCmd.value = true
    setTimeout(() => {
      copiedRouteShaderCmd.value = false
    }, 2500)
  } catch (e) {
    console.error('复制命令失败:', e)
  }
}

// 起终点 3D 立体模型 Shader 风格配置
const pinShaderOptions = PIN_SHADER_OPTIONS
const currentPinShaderStyle = ref('crystal_beacon')
const pinShaderUpdatedAt = ref('')
const loadingPinShader = ref(true)
const updatingPinShader = ref(false)
const pinShaderMsg = ref('')
const pinShaderMsgType = ref('success')
const showPinShaderSyncCommand = ref(false)
const pinShaderSyncCommand = ref('')
const copiedPinShaderCmd = ref(false)

const activePinShaderMeta = computed(() => getPinShaderOption(currentPinShaderStyle.value))

const fetchPinShaderData = async () => {
  loadingPinShader.value = true
  try {
    const style = await getPinShaderStyle()
    currentPinShaderStyle.value = style
    pinShaderUpdatedAt.value = localStorage.getItem(PIN_SHADER_TIME_KEY) || ''
    pinShaderSyncCommand.value = generateServerSyncCommand(
      currentMaxZoom.value,
      showMobileEntry.value,
      currentRouteShaderStyle.value,
      style
    )
  } catch (e) {
    console.error('加载起终点 3D 模型 Shader 配置失败:', e)
  } finally {
    loadingPinShader.value = false
  }
}

const handleSelectPinShaderStyle = async (styleValue) => {
  if (!isAdmin.value || updatingPinShader.value || styleValue === currentPinShaderStyle.value) return
  updatingPinShader.value = true
  pinShaderMsg.value = ''
  try {
    const nextStyle = await savePinShaderStyle(styleValue)
    currentPinShaderStyle.value = nextStyle
    pinShaderUpdatedAt.value = new Date().toLocaleString()
    const syncCmd = generateServerSyncCommand(
      currentMaxZoom.value,
      showMobileEntry.value,
      currentRouteShaderStyle.value,
      nextStyle
    )
    pinShaderSyncCommand.value = syncCmd
    routeShaderSyncCommand.value = syncCmd
    serverSyncCommand.value = syncCmd
    mobileSyncCommand.value = syncCmd
    showPinShaderSyncCommand.value = true
    const meta = getPinShaderOption(nextStyle)
    pinShaderMsg.value = `已切换为「${meta.label}」，MapLibre 与 Leaflet 起终点及多点 3D 模型已即时生效。`
    pinShaderMsgType.value = 'success'
  } catch (err) {
    pinShaderMsg.value = err.message || '切换起终点 3D 模型风格失败'
    pinShaderMsgType.value = 'error'
  } finally {
    updatingPinShader.value = false
  }
}

const copyPinShaderSyncCommand = async () => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(pinShaderSyncCommand.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = pinShaderSyncCommand.value
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    copiedPinShaderCmd.value = true
    setTimeout(() => {
      copiedPinShaderCmd.value = false
    }, 2500)
  } catch (e) {
    console.error('复制命令失败:', e)
  }
}

const status = ref({
  server: { state: 'online', cpu: 0, memory: 0, uptime: '0天 0小时', totalMemoryStr: '0 GB', usedMemoryStr: '0 GB' },
  springboot: { state: 'online', latency: 0, connections: 0, memory: 0, processes: [] },
  tomcat: { state: 'online', threads: 0, tps: 0, sessions: 0, apps: [] },
  geoserver: { state: 'online', wmsLatency: 0, cache: 0, gpwCache: 0, processing: 0 }
})

const handleRefresh = async () => {
  if (loading.value) return;
  loading.value = true;
  await updateMetrics();
  await fetchTokenData();
  await fetchZoomData();
  await fetchMobileEntryData();
  await fetchRouteShaderData();
  await fetchPinShaderData();
  loading.value = false;
}

const fetchStatus = async () => {
  try {
    await updateMetrics()
  } catch (e) {
    console.error('Initial fetch failed', e)
  } finally {
    loading.value = false
  }
}

const updateMetrics = async () => {
  try {
    const res = await api.get(`${import.meta.env.VITE_API_BASE_URL}/get_geo_pg/server/status`)
    if (res && res.code === 200 && res.data) {
      status.value = res.data
    }
  } catch (error) {
    console.error('获取服务器状态失败:', error)
  }
}

const getCpuColor = (value) => {
  if (value > 85) return 'bg-danger'
  if (value > 70) return 'bg-warning'
  return 'bg-success'
}

const handleLogout = () => {
  setToken('')
  sessionStorage.removeItem('authority')
  router.push('/')
}

onMounted(() => {
  fetchStatus()
  fetchTokenData()
  fetchZoomData()
  fetchMobileEntryData()
  fetchRouteShaderData()
  fetchPinShaderData()
})
</script>

<style scoped>
.status-dashboard {
  padding: 30px;
  background-color: #0b1120;
  min-height: 100vh;
  color: #e2e8f0;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.header-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.icon-wrapper {
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #10b981, #059669);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 16px -4px rgba(16, 185, 129, 0.3);
}

.icon-wrapper svg {
  width: 24px;
  height: 24px;
  color: white;
}

.dashboard-header h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: #f8fafc;
}

.title-container {
  display: flex;
  align-items: center;
  gap: 20px;
}

.dashboard-header p {
  margin: 4px 0 0;
  font-size: 14px;
  color: #94a3b8;
}

.refresh-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.2s;
}

.refresh-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

.logout-btn {
  padding: 8px 16px;
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
  border: 1px solid rgba(239, 68, 68, 0.2);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  font-weight: 500;
}

.logout-btn:hover {
  background: rgba(239, 68, 68, 0.2);
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 24px;
}

.metric-card {
  background: #1e293b;
  border-radius: 16px;
  padding: 24px;
  border: 1px solid rgba(255, 255, 255, 0.05);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.metric-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 15px 30px -5px rgba(0, 0, 0, 0.4);
}

.server-card {
  grid-column: 1 / -1;
  background: linear-gradient(145deg, #1e293b, #0f172a);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.service-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.service-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 18px;
  background: #334155;
  color: #cbd5e1;
}

.service-icon svg {
  width: 20px;
  height: 20px;
}

.spring-icon {
  background: rgba(104, 189, 69, 0.2);
  color: #68bd45;
}

.tomcat-icon {
  background: rgba(246, 210, 88, 0.2);
  color: #f6d258;
}

.geo-icon {
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
}

.card-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
}

.status-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 500;
}

.status-badge.online {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.status-badge.error {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: currentColor;
}

.status-badge.online .pulse-dot {
  box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
  }

  70% {
    transform: scale(1);
    box-shadow: 0 0 0 6px rgba(16, 185, 129, 0);
  }

  100% {
    transform: scale(0.95);
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0);
  }
}

.stat-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 14px;
}

.stat-row>span:first-child {
  width: 80px;
  color: #94a3b8;
}

.progress-bar-bg {
  flex: 1;
  height: 6px;
  background: #334155;
  border-radius: 3px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 3px;
  transition: width 0.5s ease, background-color 0.5s ease;
}

.bg-success {
  background: #10b981;
}

.bg-warning {
  background: #f59e0b;
}

.bg-danger {
  background: #ef4444;
}

.stat-value {
  width: 40px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}

.stat-box-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.stat-box {
  background: #0f172a;
  padding: 16px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border: 1px solid rgba(255, 255, 255, 0.02);
}

.stat-box .label {
  font-size: 13px;
  color: #94a3b8;
}

.stat-box .value {
  font-size: 20px;
  font-weight: 600;
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
}

.mt {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
}

.skeleton-loader {
  height: 150px;
  background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%);
  background-size: 200% 100%;
  animation: loading 1.5s infinite;
  border-radius: 12px;
}

@keyframes loading {
  0% {
    background-position: 200% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

.app-list-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.app-list-title {
  font-size: 13px;
  color: #94a3b8;
  font-weight: 500;
}

.app-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 140px;
  overflow-y: auto;
  padding-right: 4px;
}

.app-list::-webkit-scrollbar {
  width: 4px;
}

.app-list::-webkit-scrollbar-thumb {
  background: #334155;
  border-radius: 4px;
}

.app-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.02);
  transition: background 0.2s;
}

.app-item:hover {
  background: rgba(255, 255, 255, 0.06);
}

.app-name {
  font-size: 13px;
  color: #cbd5e1;
  font-weight: 500;
}

.app-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.app-status.running {
  color: #10b981;
}

.app-status.stopped {
  color: #94a3b8;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: currentColor;
}

.status-badge.warning {
  background: rgba(245, 158, 11, 0.15);
  color: #f59e0b;
}

/* 天地图 Token 卡片特有样式 */
.tdt-token-card {
  grid-column: span 1;
}

.tdt-icon {
  background: rgba(14, 165, 233, 0.15);
  color: #38bdf8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.token-info-box {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 8px;
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.04);
  margin-bottom: 16px;
}

.token-display {
  display: flex;
  align-items: center;
  gap: 8px;
}

.token-display code {
  font-family: monospace;
  background: rgba(0, 0, 0, 0.3);
  padding: 2px 8px;
  border-radius: 4px;
  color: #38bdf8;
  font-size: 13px;
  letter-spacing: 0.5px;
}

.icon-toggle-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 14px;
  padding: 2px 4px;
  border-radius: 4px;
  transition: background 0.2s;
}

.icon-toggle-btn:hover {
  background: rgba(255, 255, 255, 0.1);
}

.token-edit-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.input-group {
  display: flex;
  gap: 10px;
}

.preset-tokens {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;
}

.preset-label {
  font-size: 12px;
  color: #94a3b8;
}

.preset-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-btn {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.preset-btn:hover:not(:disabled) {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
}

.preset-btn.active {
  background: rgba(56, 189, 248, 0.25);
  border-color: #38bdf8;
  color: #38bdf8;
  font-weight: 600;
}

.preset-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.token-input {
  flex: 1;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px 14px;
  color: #f8fafc;
  font-size: 13px;
  outline: none;
  transition: all 0.2s;
}

.token-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
}

.token-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.save-token-btn {
  background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.save-token-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #0369a1 0%, #075985 100%);
  box-shadow: 0 4px 12px rgba(2, 132, 199, 0.3);
}

.save-token-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.permission-tip {
  font-size: 12px;
  color: #f59e0b;
  line-height: 1.5;
}

.token-msg {
  font-size: 12.5px;
  padding: 8px 12px;
  border-radius: 6px;
  line-height: 1.4;
}

.token-msg.success {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.token-msg.error {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

/* MapLibre 瓦片最大层级特有样式 */
.maplibre-zoom-card {
  grid-column: span 1;
}

.maplibre-icon {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.zoom-display {
  display: flex;
  align-items: center;
}

.zoom-badge {
  font-family: monospace;
  background: rgba(168, 85, 247, 0.2);
  border: 1px solid rgba(168, 85, 247, 0.4);
  padding: 3px 10px;
  border-radius: 6px;
  color: #d8b4fe;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.save-zoom-btn {
  background: linear-gradient(135deg, #9333ea 0%, #7e22ce 100%) !important;
}

.save-zoom-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #a855f7 0%, #9333ea 100%) !important;
  box-shadow: 0 4px 12px rgba(168, 85, 247, 0.3) !important;
}

.server-sync-hint {
  margin-top: 10px;
  padding: 10px 12px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px dashed rgba(168, 85, 247, 0.35);
  border-radius: 8px;
  font-size: 12px;
}

.hint-title {
  color: #cbd5e1;
  font-weight: 500;
  margin-bottom: 6px;
}

.command-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: #090d16;
  padding: 6px 10px;
  border-radius: 6px;
  overflow-x: auto;
}

.command-box code {
  color: #38bdf8;
  font-family: monospace;
  font-size: 11.5px;
  white-space: nowrap;
  user-select: all;
}

.copy-cmd-btn {
  background: rgba(168, 85, 247, 0.2);
  color: #e9d5ff;
  border: 1px solid rgba(168, 85, 247, 0.4);
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.copy-cmd-btn:hover {
  background: rgba(168, 85, 247, 0.35);
  color: #fff;
}

/* 地图工作台移动端入口开关卡片样式 */
.mobile-entry-card {
  grid-column: span 1;
}

.mobile-entry-icon {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.status-badge.offline-muted {
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
}

.mobile-state-badge {
  font-size: 12px;
  font-weight: 500;
  padding: 3px 10px;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.14);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #cbd5e1;
}

.mobile-state-badge.active {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.switch-control-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.switch-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.switch-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #f1f5f9;
}

.switch-desc {
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.45;
}

.switch-toggle {
  position: relative;
  flex-shrink: 0;
  width: 50px;
  height: 28px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  background: #334155;
  cursor: pointer;
  transition: background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}

.switch-toggle.active {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  border-color: rgba(52, 211, 153, 0.6);
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.35);
}

.switch-toggle:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #f8fafc;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.switch-toggle.active .switch-thumb {
  transform: translateX(22px);
}

.mobile-sync-hint {
  border-color: rgba(16, 185, 129, 0.35);
}

.mobile-copy-btn {
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
  border-color: rgba(16, 185, 129, 0.4);
}

.mobile-copy-btn:hover {
  background: rgba(16, 185, 129, 0.35);
  color: #fff;
}

/* 规划路径 Shader 动效配置卡片样式 */
.route-shader-card {
  grid-column: span 1;
}

.route-shader-icon {
  background: rgba(56, 189, 248, 0.16);
  color: #38bdf8;
}

.route-shader-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #7dd3fc;
}

.shader-option-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.shader-option-card {
  width: 100%;
  text-align: left;
  padding: 11px 13px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.16);
  color: #e2e8f0;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.shader-option-card:hover:not(:disabled) {
  border-color: rgba(56, 189, 248, 0.45);
  background: rgba(15, 23, 42, 0.92);
}

.shader-option-card.active {
  border-color: rgba(56, 189, 248, 0.8);
  background: rgba(14, 116, 144, 0.16);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.25), 0 6px 16px -6px rgba(14, 165, 233, 0.35);
}

.shader-option-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.shader-option-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.shader-option-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #f8fafc;
}

.shader-option-tag {
  font-size: 11px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.14);
  color: #94a3b8;
}

.shader-option-tag.active {
  background: rgba(56, 189, 248, 0.22);
  color: #7dd3fc;
}

.shader-option-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: #94a3b8;
}

.shader-preview-track {
  position: relative;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(56, 189, 248, 0.22);
}

.shader-preview-beam {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -40%;
}

.shader-preview-track.preview-flow-pulse {
  background: linear-gradient(90deg, rgba(2, 132, 199, 0.35), rgba(56, 189, 248, 0.55), rgba(2, 132, 199, 0.35));
}

.shader-preview-track.preview-flow-pulse .shader-preview-beam {
  width: 38%;
  background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.9), #f0f9ff, rgba(56, 189, 248, 0.7), transparent);
  animation: routeShaderPreviewFlow 2.2s linear infinite;
}

.shader-preview-track.preview-flow-pulse .shader-preview-beam.secondary {
  animation-delay: -1.1s;
}

.shader-preview-track.preview-comet-trail {
  background: rgba(30, 64, 175, 0.35);
}

.shader-preview-track.preview-comet-trail .shader-preview-beam {
  width: 34%;
  background: linear-gradient(90deg, transparent 0%, rgba(56, 189, 248, 0.25) 45%, rgba(125, 211, 252, 0.9) 84%, #ffffff 96%, transparent 100%);
  animation: routeShaderPreviewFlow 1.45s linear infinite;
}

.shader-preview-track.preview-comet-trail .shader-preview-beam.secondary {
  animation-delay: -0.72s;
}

.shader-preview-track.preview-chevron-ribbon {
  background: repeating-linear-gradient(
    120deg,
    rgba(14, 116, 144, 0.35) 0px,
    rgba(14, 116, 144, 0.35) 8px,
    rgba(56, 189, 248, 0.75) 8px,
    rgba(224, 249, 255, 0.92) 13px,
    rgba(14, 116, 144, 0.35) 16px
  );
  background-size: 32px 100%;
  animation: routeShaderChevronScroll 1.1s linear infinite;
}

.shader-preview-track.preview-chevron-ribbon .shader-preview-beam {
  display: none;
}

@keyframes routeShaderPreviewFlow {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(360%);
  }
}

@keyframes routeShaderChevronScroll {
  0% {
    background-position: 0 0;
  }
  100% {
    background-position: 32px 0;
  }
}

.route-shader-sync-hint {
  border-color: rgba(56, 189, 248, 0.35);
}

.route-shader-copy-btn {
  background: rgba(56, 189, 248, 0.2);
  color: #bae6fd;
  border-color: rgba(56, 189, 248, 0.4);
}

.route-shader-copy-btn:hover {
  background: rgba(56, 189, 248, 0.35);
  color: #fff;
}

/* 起终点 3D 立体模型 Shader 配置卡片样式 */
.pin-shader-card {
  grid-column: span 1;
}

.pin-shader-icon {
  background: rgba(16, 185, 129, 0.16);
  color: #34d399;
}

.pin-shader-status-text {
  font-size: 12.5px;
  font-weight: 600;
  color: #34d399;
}

.pin-option-card:hover:not(:disabled) {
  border-color: rgba(52, 211, 153, 0.45);
  background: rgba(15, 23, 42, 0.92);
}

.pin-option-card.active {
  border-color: rgba(52, 211, 153, 0.8);
  background: rgba(6, 95, 70, 0.18);
  box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.25), 0 6px 16px -6px rgba(16, 185, 129, 0.35);
}

.pin-option-meta {
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
  white-space: nowrap;
}

.pin-option-meta.active {
  color: #34d399;
  font-weight: 600;
}

.pin-preview-stage {
  position: relative;
  height: 44px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 110%, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.96) 72%);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.pin-preview-link {
  flex: 1;
  height: 2px;
  margin: 14px 12px 0;
  background: linear-gradient(90deg, rgba(16, 185, 129, 0.7), rgba(56, 189, 248, 0.5), rgba(239, 68, 68, 0.7));
  opacity: 0.65;
}

.pin-preview-unit {
  position: relative;
  width: 24px;
  height: 36px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  --pin-primary: #10b981;
  --pin-bright: #a7f3d0;
  --pin-glow: rgba(16, 185, 129, 0.55);
}

.pin-preview-unit.dest {
  --pin-primary: #ef4444;
  --pin-bright: #fecaca;
  --pin-glow: rgba(239, 68, 68, 0.55);
}

.pin-preview-ring {
  position: absolute;
  bottom: 3px;
  width: 20px;
  height: 7px;
  border-radius: 50%;
  border: 1.5px solid var(--pin-primary);
  box-shadow: 0 0 8px var(--pin-glow);
  animation: pinPreviewRadar 2.1s ease-out infinite;
}

/* 预览 1：悬浮棱晶信标 */
.pin-preview-stage.preview-crystal-beacon .pin-preview-body {
  width: 12px;
  height: 18px;
  margin-bottom: 10px;
  background: linear-gradient(135deg, var(--pin-bright) 0%, var(--pin-primary) 55%, rgba(15, 23, 42, 0.85) 100%);
  clip-path: polygon(50% 0%, 100% 48%, 50% 100%, 0% 48%);
  filter: drop-shadow(0 0 6px var(--pin-glow));
  animation: pinPreviewFloat 2s ease-in-out infinite;
}

/* 预览 2：立体光柱定位塔 */
.pin-preview-stage.preview-holo-pillar .pin-preview-body {
  position: relative;
  width: 9px;
  height: 22px;
  margin-bottom: 5px;
  border-radius: 2px 2px 0 0;
  background: linear-gradient(180deg, var(--pin-bright) 0%, var(--pin-primary) 45%, rgba(15, 23, 42, 0.15) 100%);
  box-shadow: 0 0 10px var(--pin-glow);
  animation: pinPreviewPillar 1.8s ease-in-out infinite;
}

.pin-preview-stage.preview-holo-pillar .pin-preview-body::before {
  content: '';
  position: absolute;
  top: -8px;
  left: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  transform: translateX(-50%);
  background: radial-gradient(circle at 35% 35%, #ffffff, var(--pin-primary));
  box-shadow: 0 0 8px var(--pin-bright);
}

/* 预览 3：3D 科技图钉 */
.pin-preview-stage.preview-cyber-pin .pin-preview-body {
  position: relative;
  width: 14px;
  height: 14px;
  margin-bottom: 13px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ffffff 0%, var(--pin-bright) 28%, var(--pin-primary) 78%, #0f172a 100%);
  box-shadow: 0 0 8px var(--pin-glow);
  animation: pinPreviewFloat 2.4s ease-in-out infinite;
}

.pin-preview-stage.preview-cyber-pin .pin-preview-body::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -9px;
  transform: translateX(-50%);
  border-left: 3.5px solid transparent;
  border-right: 3.5px solid transparent;
  border-top: 10px solid var(--pin-primary);
}

@keyframes pinPreviewFloat {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-3.5px);
  }
}

@keyframes pinPreviewPillar {
  0%, 100% {
    opacity: 0.78;
    transform: scaleY(0.94);
  }
  50% {
    opacity: 1;
    transform: scaleY(1.06);
  }
}

@keyframes pinPreviewRadar {
  0% {
    transform: scale(0.65);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.45);
    opacity: 0;
  }
}

.pin-shader-sync-hint {
  border-color: rgba(52, 211, 153, 0.35);
}

.pin-shader-copy-btn {
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
  border-color: rgba(52, 211, 153, 0.4);
}

.pin-shader-copy-btn:hover {
  background: rgba(16, 185, 129, 0.35);
  color: #fff;
}

@media (prefers-reduced-motion: reduce) {
  .pin-preview-body,
  .pin-preview-ring {
    animation: none !important;
  }
}

@media (min-width: 1200px) {
  .server-card {
    grid-column: span 1;
  }
}
</style>
