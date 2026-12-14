import { ref } from 'vue'
import { safeParseJson } from '@/utils/request.js'

/**
 * 行政区划裁剪建网（异步构建管线）。
 * 负责建网请求、6 阶段进度推进（智能模拟 / 真实轮询双通道）、
 * 网关 504 超时后的落盘轮询兜底、成功倒计时与失败重试。
 *
 * 进度相关的 ref 由本 composable 持有并返回，直接供 XzqBuildModal 展示；
 * 建网成功后的路网刷新通过注入的 fetchRoadNetworks 回调完成。
 */
export function useNetworkBuild({
  selectedXzqItem,
  currentLevel,
  networksList,
  getXzqItemFullName,
  getNetworkLevel,
  xzqMsg,
  isXzqBuilding,
  showXzqModal,
  fetchRoadNetworks,
  xzqApiBase,
  pgrbApiBase,
  routeDataManageApiBase
}) {
  // 实时百分比进度追踪状态
  const xzqBuildTargetName = ref('')
  const xzqBuildPercent = ref(0)
  const xzqBuildCurrentStep = ref(1)
  const xzqBuildStageTitle = ref('正在准备 3D 构建环境...')
  const xzqBuildStageDetail = ref('正在连接空间数据库并校验行政区要素...')
  const xzqBuildElapsedSec = ref(0)
  let xzqElapsedInterval = null
  let xzqPollInterval = null
  let xzqSimInterval = null
  let countdownTimer = null

  const isBuildFinishedSuccess = ref(false)
  const buildSuccessCountdown = ref(3)
  const isBuildFailed = ref(false)
  const pendingBuiltNetId = ref('')

  async function pollCheckNetworkBuilt(targetNetId, maxAttempts = 16, intervalMs = 5000) {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, intervalMs))
      try {
        const resp = await fetch(`${routeDataManageApiBase}/networks?mode=3d`)
        if (resp.ok) {
          const data = await safeParseJson(resp)
          if (data.code === 200 && Array.isArray(data.data)) {
            const found = data.data.some(n => n.id === targetNetId)
            if (found) return true
          }
        }
      } catch (e) { }
    }
    return false
  }

  function clearBuildTimers() {
    if (xzqElapsedInterval) { clearInterval(xzqElapsedInterval); xzqElapsedInterval = null }
    if (xzqPollInterval) { clearInterval(xzqPollInterval); xzqPollInterval = null }
    if (xzqSimInterval) { clearInterval(xzqSimInterval); xzqSimInterval = null }
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null }
  }

  async function confirmEnterBuiltNetwork() {
    clearBuildTimers()
    isXzqBuilding.value = false
    isBuildFinishedSuccess.value = false
    isBuildFailed.value = false
    showXzqModal.value = false
    if (pendingBuiltNetId.value) {
      const netId = pendingBuiltNetId.value
      // 确保落盘并刷新
      try {
        await fetch(`${pgrbApiBase}/recompile?networkId=${encodeURIComponent(netId)}&level=${encodeURIComponent(currentLevel.value)}`, { method: 'POST' })
      } catch (e) { }
      await fetchRoadNetworks(netId)
    }
  }

  function resetAndRetryBuild() {
    clearBuildTimers()
    isBuildFailed.value = false
    isBuildFinishedSuccess.value = false
    isXzqBuilding.value = false
    submitXzqBuild()
  }

  // 平滑冲刺到 100% 成功状态，点亮所有步骤并保留成功卡片让用户确认
  async function finishBuildSmoothly(successMsg, netId) {
    clearBuildTimers()
    pendingBuiltNetId.value = netId

    // 触发后台落盘 .pgrb 二进制文件加速算路 (兼容兜底)
    if (netId) {
      fetch(`${pgrbApiBase}/recompile?networkId=${encodeURIComponent(netId)}&level=${encodeURIComponent(currentLevel.value)}`, { method: 'POST' }).catch(() => { })
    }

    const stepsTo100 = [
      { step: 4, percent: 75, title: '全局立体拓扑构建 (pgr_createTopology)', detail: '正在构建立体连通关系与端点顶点表...' },
      { step: 5, percent: 90, title: '通行代价与立体属性权值计算', detail: '正在根据单双向与高架隧道特征更新通行成本...' },
      { step: 6, percent: 100, title: '✓ 3D立体路网 (PGRB v4) 构建成功！', detail: successMsg || '空间包围盒与路网系统表已全部注册完成' }
    ]

    for (const s of stepsTo100) {
      if (xzqBuildPercent.value < s.percent) {
        xzqBuildCurrentStep.value = s.step
        xzqBuildPercent.value = s.percent
        xzqBuildStageTitle.value = s.title
        xzqBuildStageDetail.value = s.detail
        await new Promise(r => setTimeout(r, 140))
      }
    }

    xzqBuildPercent.value = 100
    xzqBuildCurrentStep.value = 6
    xzqBuildStageTitle.value = '✓ 3D 立体分层路网 (PGRB v4) 构建成功！'
    xzqBuildStageDetail.value = successMsg || '空间包围盒与系统注册就绪，可立即开启 3D 立体路径规划'
    isBuildFinishedSuccess.value = true
    isBuildFailed.value = false
    buildSuccessCountdown.value = 3

    if (countdownTimer) clearInterval(countdownTimer)
    countdownTimer = setInterval(() => {
      buildSuccessCountdown.value--
      if (buildSuccessCountdown.value <= 0) {
        confirmEnterBuiltNetwork()
      }
    }, 1000)
  }

  // 智能 3D 阶段驱动进度平滑推进引擎
  function startSmartProgressSimulation() {
    if (xzqSimInterval) clearInterval(xzqSimInterval)
    xzqSimInterval = setInterval(() => {
      if (isBuildFinishedSuccess.value || isBuildFailed.value) return
      const sec = xzqBuildElapsedSec.value
      if (sec < 6) {
        xzqBuildCurrentStep.value = 1
        xzqBuildStageTitle.value = '3D 空间要素检索与相交提取'
        xzqBuildStageDetail.value = '正在检索行政区边界范围内的 OSM 道路、桥梁与隧道要素...'
        xzqBuildPercent.value = Math.min(15, 3 + Math.floor((sec / 6) * 12))
      } else if (sec < 18) {
        xzqBuildCurrentStep.value = 2
        xzqBuildStageTitle.value = '3D 基础路网数据分批入库'
        xzqBuildStageDetail.value = '正在将道路线元连同 layer/bridge/tunnel 属性写入临时表...'
        xzqBuildPercent.value = Math.min(35, 15 + Math.floor(((sec - 6) / 12) * 20))
      } else if (sec < 55) {
        xzqBuildCurrentStep.value = 3
        xzqBuildStageTitle.value = '分层拓扑打散 (Layer-Aware Noding)'
        xzqBuildStageDetail.value = '正在对不同高程/图层隔离打散 (pgr_nodeNetwork)，避免立体立交被误打断...'
        xzqBuildPercent.value = Math.min(65, 35 + Math.floor(((sec - 18) / 37) * 30))
      } else if (sec < 75) {
        xzqBuildCurrentStep.value = 4
        xzqBuildStageTitle.value = '全局立体拓扑构建与 v4 二进制编译'
        xzqBuildStageDetail.value = '正在构建立体连通关系，并编译落盘为 PGRB v4 二进制路网...'
        xzqBuildPercent.value = Math.min(80, 65 + Math.floor(((sec - 55) / 20) * 15))
      } else if (sec < 90) {
        xzqBuildCurrentStep.value = 5
        xzqBuildStageTitle.value = '通行代价与 v4 多环边界落盘'
        xzqBuildStageDetail.value = '正在根据单双向与立体特征更新通行成本，并抽取统一多环边界...'
        xzqBuildPercent.value = Math.min(92, 80 + Math.floor(((sec - 75) / 15) * 12))
      } else {
        xzqBuildCurrentStep.value = 6
        xzqBuildStageTitle.value = '空间包围盒与 3D 系统表注册'
        xzqBuildStageDetail.value = '数据量庞大，后台正在完成包围盒分析与 3d_road 系统表注册...'
        if (xzqBuildPercent.value < 98) {
          xzqBuildPercent.value = Math.min(98, xzqBuildPercent.value + 1)
        }
      }
    }, 500)
  }

  async function submitXzqBuild() {
    if (!selectedXzqItem.value) {
      alert('请先在列表中点击选中具体的要素！')
      return
    }
    const netId = `xzq_${currentLevel.value}_${selectedXzqItem.value.id}_3d`
    const netName = getXzqItemFullName(selectedXzqItem.value) || selectedXzqItem.value.name || selectedXzqItem.value.id

    const alreadyExists = networksList.value.some(net => net.id === netId || (getNetworkLevel(net) === currentLevel.value && net.name === netName))
    if (alreadyExists) {
      alert(`⚠️ 该行政区【${netName}】已在数据库中构建为路网，请勿重复构建！`)
      return
    }

    clearBuildTimers()
    xzqBuildTargetName.value = netName
    xzqBuildPercent.value = 3
    xzqBuildCurrentStep.value = 1
    xzqBuildStageTitle.value = '3D 空间要素检索与相交提取'
    xzqBuildStageDetail.value = '正在连接空间数据库并校验行政区要素...'
    xzqBuildElapsedSec.value = 0
    isXzqBuilding.value = true
    isBuildFinishedSuccess.value = false
    isBuildFailed.value = false
    xzqMsg.show = false

    // 开启耗时秒表
    xzqElapsedInterval = setInterval(() => {
      xzqBuildElapsedSec.value++
    }, 1000)

    const formData = new URLSearchParams()
    formData.append('level', currentLevel.value)
    formData.append('featureId', selectedXzqItem.value.id)
    formData.append('networkId', netId)
    formData.append('networkName', netName)
    formData.append('is3d', 'true')

    try {
      // 优先尝试后端异步构建接口 (/build-async)
      let isAsyncSupported = false
      let asyncTaskId = null

      if (isAsyncSupported && asyncTaskId) {
        // ===== 方案 A：后端真实进度轮询模式 =====
        xzqPollInterval = setInterval(async () => {
          try {
            const pResp = await fetch(`${xzqApiBase}/build-progress?taskId=${encodeURIComponent(asyncTaskId)}`)
            if (pResp.ok) {
              const pRes = await safeParseJson(pResp)
              if (pRes.code === 200 && pRes.data) {
                const data = pRes.data
                xzqBuildPercent.value = data.percent || xzqBuildPercent.value
                xzqBuildCurrentStep.value = data.currentStep || xzqBuildCurrentStep.value
                if (data.stageTitle) xzqBuildStageTitle.value = data.stageTitle
                if (data.stageDetail) xzqBuildStageDetail.value = data.stageDetail

                if (data.status === 'SUCCESS') {
                  await finishBuildSmoothly(data.stageDetail, netId)
                } else if (data.status === 'FAILED') {
                  clearBuildTimers()
                  isBuildFailed.value = true
                  xzqBuildStageTitle.value = '❌ 构建失败: ' + (data.errorMsg || '后台计算异常')
                  xzqBuildStageDetail.value = '请检查网络日志或稍后重试'
                }
              }
            }
          } catch (err) {
            console.error('[Build Progress Poll Error 3D]', err)
          }
        }, 800)
      } else {
        // ===== 方案 B：全流程一体化构建落盘 (优先调用 pgrb /build-and-save 核心端点) =====
        startSmartProgressSimulation()

        const buildUrl = `${pgrbApiBase}/build-and-save`
        const response = await fetch(buildUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': 'application/json'
          },
          body: formData
        })

        const contentType = response.headers.get('content-type') || ''
        let res = null

        if (contentType.includes('application/json')) {
          res = await safeParseJson(response, { throwOnHttpError: false })
        } else {
          const rawText = await response.text()
          if (response.status === 504 || rawText.includes('504') || rawText.includes('Gateway Time-out')) {
            xzqBuildStageTitle.value = '后台正在全力进行 3D 立体打散计算...'
            xzqBuildStageDetail.value = '网关代理超时已转入后台无阻执行，系统正在自动同步检测结果...'
            const builtSuccess = await pollCheckNetworkBuilt(netId, 24, 4000)
            if (builtSuccess) {
              await finishBuildSmoothly('已成功检测到 3D 路网注册完成', netId)
              return
            } else {
              throw new Error('市级 3D 立体路网构建耗时较长，已转入后台继续处理。稍候在路网列表中刷新即可查看。')
            }
          } else if (response.status === 502) {
            throw new Error('网关错误 (502 Bad Gateway)，后端服务不可用或正在重启')
          } else {
            throw new Error(`服务端响应异常 (HTTP ${response.status})`)
          }
        }

        if (res && res.code === 200) {
          await finishBuildSmoothly((res.data && res.data.msg) || 'PGRB v4 二进制路网落盘与拓扑构建完成', netId)
        } else {
          clearBuildTimers()
          isBuildFailed.value = true
          xzqBuildStageTitle.value = '❌ ' + ((res && res.msg) || '构建失败')
          xzqBuildStageDetail.value = '拓扑几何校验未通过，请检查所选范围'
        }
      }
    } catch (err) {
      clearBuildTimers()
      isBuildFailed.value = true
      xzqBuildStageTitle.value = '❌ 请求异常中断'
      xzqBuildStageDetail.value = err.message || '网络通讯异常'
      console.error('Build Error:', err)
    }
  }

  return {
    xzqBuildTargetName,
    xzqBuildPercent,
    xzqBuildCurrentStep,
    xzqBuildStageTitle,
    xzqBuildStageDetail,
    xzqBuildElapsedSec,
    isBuildFinishedSuccess,
    buildSuccessCountdown,
    isBuildFailed,
    pendingBuiltNetId,
    clearBuildTimers,
    confirmEnterBuiltNetwork,
    resetAndRetryBuild,
    submitXzqBuild
  }
}