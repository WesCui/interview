import { useRef, useState } from 'react'
import { Popover, StatusDot, Button, type StatusTone } from '@/components/ui'
import { useInterviewStore } from '@/stores/configStore'
import { useShallow } from 'zustand/react/shallow'

interface HeaderSystemStatusProps {
  onOpenSettingsTab: (tab: 'general' | 'config' | 'models') => void
  onOpenOnboarding?: () => void
}

export function HeaderSystemStatus({
  onOpenSettingsTab,
  onOpenOnboarding,
}: HeaderSystemStatusProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)

  const {
    config,
    devices,
    modelHealth,
    sttLoaded,
    sttLoading,
    sttActiveProvider,
    isRecording,
    isPaused,
  } = useInterviewStore(
    useShallow((s) => ({
      config: s.config,
      devices: s.devices,
      modelHealth: s.modelHealth,
      sttLoaded: s.sttLoaded,
      sttLoading: s.sttLoading,
      sttActiveProvider: s.sttActiveProvider,
      isRecording: s.isRecording,
      isPaused: s.isPaused,
    })),
  )

  const activeIdx = config?.active_model ?? 0
  const activeModel = config?.models?.[activeIdx]
  const activeHealth = modelHealth[activeIdx]
  const hasModels = Boolean(config?.models?.length)

  const modelTone: StatusTone = !hasModels || !config?.api_key_set
    ? 'error'
    : activeHealth === 'error'
      ? 'error'
      : activeHealth === 'ok'
        ? 'ok'
        : 'warn'

  const modelSummary = !hasModels || !config?.api_key_set
    ? '未连接（需填写 API Key）'
    : activeHealth === 'ok'
      ? `${activeModel?.name ?? '模型'} · 已连通`
      : activeHealth === 'checking'
        ? '正在检测连接…'
        : activeHealth === 'error'
          ? `${activeModel?.name ?? '模型'} · 连接失败`
          : `${activeModel?.name ?? '模型'} · 待检测`

  const sttTone: StatusTone = sttLoaded
    ? sttActiveProvider === 'whisper'
      ? 'warn'
      : 'ok'
    : sttLoading
      ? 'warn'
      : 'idle'

  const sttSummary = sttLoaded
    ? sttActiveProvider === 'whisper'
      ? '本地 Whisper 已就绪'
      : '语音识别已就绪'
    : sttLoading
      ? '语音识别加载中…'
      : '首次录音时自动加载'

  const hasDevices = devices.length > 0
  const deviceTone: StatusTone = hasDevices ? 'ok' : 'warn'
  const deviceSummary = hasDevices ? `已检测到 ${devices.length} 个音频设备` : '未检测到音频设备'

  const overallTone: StatusTone = isRecording
    ? isPaused
      ? 'warn'
      : 'error'
    : modelTone === 'error'
      ? 'error'
      : modelTone === 'warn' || sttTone === 'warn' || deviceTone === 'warn'
        ? 'warn'
        : 'ok'

  const statusTitle = isRecording
    ? isPaused
      ? '已暂停'
      : '正在聆听'
    : '系统状态'

  return (
    <div className="relative flex-shrink-0">
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="查看系统状态"
        title={statusTitle}
        className="inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-apple-fill transition-colors duration-150"
      >
        <div className="w-6 h-6 rounded-[7px] bg-accent-blue/12 flex items-center justify-center text-[13px]">
          🎙️
        </div>
        <span className="text-[13px] font-semibold tracking-tight text-text-primary hidden lg:inline">
          EchoNote
        </span>
        <StatusDot tone={overallTone} pulse={isRecording && !isPaused} />
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        align="left"
        className="w-[300px] p-3"
      >
        <div className="text-[12px] font-semibold text-text-primary px-1 pb-2 apple-separator-b">
          系统状态
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          <div className="py-2.5 px-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-text-primary">AI 模型</div>
              <StatusDot tone={modelTone} label={modelSummary} className="mt-0.5" />
            </div>
            {modelTone !== 'ok' && (
              <Button
                variant="tinted"
                size="sm"
                onClick={() => {
                  setOpen(false)
                  if (!config?.api_key_set && onOpenOnboarding) {
                    onOpenOnboarding()
                  } else {
                    onOpenSettingsTab('models')
                  }
                }}
              >
                去检查
              </Button>
            )}
          </div>

          <div className="py-2.5 px-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-text-primary">语音识别</div>
              <StatusDot tone={sttTone} label={sttSummary} className="mt-0.5" />
            </div>
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                setOpen(false)
                onOpenSettingsTab('config')
              }}
            >
              设置
            </Button>
          </div>

          <div className="py-2.5 px-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-text-primary">音频设备</div>
              <StatusDot tone={deviceTone} label={deviceSummary} className="mt-0.5" />
            </div>
            <Button
              variant="plain"
              size="sm"
              onClick={() => {
                setOpen(false)
                onOpenSettingsTab('config')
              }}
            >
              选择
            </Button>
          </div>
        </div>
      </Popover>
    </div>
  )
}
