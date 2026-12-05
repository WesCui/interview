import { useCallback, useEffect, useState, useRef, lazy, Suspense } from 'react'
import { SlidersHorizontal, MonitorSmartphone, Minus, X, MousePointerClick } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'
import { useShortcutsStore } from '@/stores/shortcutsStore'
import { useInterviewWS } from '@/hooks/useInterviewWS'
import { useAppBootstrap } from '@/hooks/useAppBootstrap'
import { useOverlayWindowSync } from '@/hooks/useOverlayWindowSync'
import { useAssistSplit } from '@/hooks/useAssistSplit'
import { api } from '@/lib/api'
import { updateConfigAndRefresh } from '@/lib/configSync'
import TranscriptionPanel from '@/components/TranscriptionPanel'
import AnswerPanel from '@/components/AnswerPanel'
import ControlBar from '@/components/ControlBar'
import SettingsDrawer from '@/components/SettingsDrawer'
import SessionSettingsPopover from '@/components/SessionSettingsPopover'
import KnowledgeDrawer from '@/components/kb/KnowledgeDrawer'
import { useKbStore } from '@/stores/kbStore'
import { AppToastStack } from '@/components/app/AppToastStack'
import { InitErrorScreen } from '@/components/app/InitErrorScreen'
import { ModelPriorityDropdown } from '@/components/app/ModelPriorityDropdown'
import { HeaderSystemStatus } from '@/components/app/HeaderSystemStatus'
import { HeaderMoreMenu } from '@/components/app/HeaderMoreMenu'
import { ShortcutsModal } from '@/components/app/ShortcutsModal'
import { OnboardingSheet } from '@/components/app/OnboardingSheet'
import { DualDeviceModal } from '@/components/app/DualDeviceModal'
import { MobileAnswerView } from '@/components/MobileAnswerView'
import { SegmentedControl } from '@/components/ui'
const PracticeMode = lazy(() => import('@/components/PracticeMode'))
const KnowledgeMap = lazy(() => import('@/components/KnowledgeMap'))
const ResumeOptimizer = lazy(() => import('@/components/ResumeOptimizer'))
const JobTracker = lazy(() => import('@/components/JobTracker'))

export default function App() {
  useInterviewWS()
  // 精确订阅, 避免 store 任意字段变化(LLM token 流式 / toast 等)触发 App 重渲染
  const { config, toggleSettings } = useInterviewStore(
    useShallow((s) => ({
      config: s.config,
      toggleSettings: s.toggleSettings,
    })),
  )
  const sttLoaded = useInterviewStore((s) => s.sttLoaded)
  const sttLoading = useInterviewStore((s) => s.sttLoading)
  const sttActiveProvider = useInterviewStore((s) => s.sttActiveProvider)
  const sttFallbackLoaded = useInterviewStore((s) => s.sttFallbackLoaded)
  const isRecording = useInterviewStore((s) => s.isRecording)
  const isPaused = useInterviewStore((s) => s.isPaused)
  const isExamMode = config?.written_exam_mode === true
  const [mobileTab, setMobileTab] = useState<'transcript' | 'answer'>('transcript')
  const appMode = useUiPrefsStore((s) => s.appMode)
  const setAppMode = useUiPrefsStore((s) => s.setAppMode)
  const assistTranscriptCollapsed = useUiPrefsStore((s) => s.assistTranscriptCollapsed)
  const setAssistTranscriptCollapsed = useUiPrefsStore((s) => s.setAssistTranscriptCollapsed)
  const toggleAssistTranscriptCollapsed = useUiPrefsStore((s) => s.toggleAssistTranscriptCollapsed)
  const answerFocusOnRecord = useUiPrefsStore((s) => s.answerFocusOnRecord)
  const windowAlwaysOnTop = useUiPrefsStore((s) => s.windowAlwaysOnTop)
  const setWindowAlwaysOnTop = useUiPrefsStore((s) => s.setWindowAlwaysOnTop)
  const windowCloseToTray = useUiPrefsStore((s) => s.windowCloseToTray)
  const windowClickThrough = useUiPrefsStore((s) => s.windowClickThrough)
  const setWindowClickThrough = useUiPrefsStore((s) => s.setWindowClickThrough)
  const windowTransparencyEnabled = useUiPrefsStore((s) => s.windowTransparencyEnabled)
  const windowOpacity = useUiPrefsStore((s) => s.windowOpacity)
  const shortcuts = useShortcutsStore((s) => s.shortcuts)
  useOverlayWindowSync(isRecording, appMode)

  useEffect(() => {
    const apiElectron = window.electronAPI
    if (!apiElectron) return
    const nextOpacity = windowTransparencyEnabled ? windowOpacity : 1
    void apiElectron.setWindowOpacity?.(nextOpacity)
  }, [windowTransparencyEnabled, windowOpacity])

  useEffect(() => {
    const apiElectron = window.electronAPI
    if (!apiElectron) return
    let active = true
    void apiElectron.getWindowState?.().then((state) => {
      if (!active || !state) return
      setWindowAlwaysOnTop(Boolean(state.alwaysOnTop))
      setWindowClickThrough(Boolean(state.clickThrough))
      if (typeof state.contentProtection === 'boolean') setContentProtection(state.contentProtection)
      if (typeof state.stealthDisguise === 'boolean') setStealthDisguise(state.stealthDisguise)
    }).catch(() => { /* ignore */ })
    const unsubscribe = apiElectron.onWindowState?.((state) => {
      setWindowAlwaysOnTop(Boolean(state.alwaysOnTop))
      setWindowClickThrough(Boolean(state.clickThrough))
      if (typeof state.contentProtection === 'boolean') setContentProtection(state.contentProtection)
      if (typeof state.stealthDisguise === 'boolean') setStealthDisguise(state.stealthDisguise)
    })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [setWindowAlwaysOnTop, setWindowClickThrough])

  const preRecordCollapsedRef = useRef<boolean | null>(null)
  const prevRecordingRef = useRef(isRecording)
  useEffect(() => {
    const wasRecording = prevRecordingRef.current
    prevRecordingRef.current = isRecording
    if (!wasRecording && isRecording && appMode === 'assist' && answerFocusOnRecord) {
      preRecordCollapsedRef.current = useUiPrefsStore.getState().assistTranscriptCollapsed
      setAssistTranscriptCollapsed(true)
    } else if (wasRecording && !isRecording && preRecordCollapsedRef.current !== null) {
      setAssistTranscriptCollapsed(preRecordCollapsedRef.current)
      preRecordCollapsedRef.current = null
    }
  }, [isRecording, appMode, answerFocusOnRecord, setAssistTranscriptCollapsed])

  const [serverScreenLoading, setServerScreenLoading] = useState(false)
  const [sessionPopoverOpen, setSessionPopoverOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [dualDeviceOpen, setDualDeviceOpen] = useState(false)
  const [forceFullMobile, setForceFullMobile] = useState(false)
  const [isMobileBrowser, setIsMobileBrowser] = useState(() => {
    if (typeof window === 'undefined' || window.electronAPI) return false
    if (window.location.search.includes('mobile=1')) return true
    return window.innerWidth < 900
  })

  useEffect(() => {
    if (window.electronAPI) return
    const onResize = () => setIsMobileBrowser(window.innerWidth < 900)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const [contentProtection, setContentProtection] = useState(true)

  useEffect(() => {
    const onOpenDual = () => setDualDeviceOpen(true)
    window.addEventListener('open-dual-device-modal', onOpenDual)
    return () => window.removeEventListener('open-dual-device-modal', onOpenDual)
  }, [])
  const [stealthDisguise, setStealthDisguise] = useState(true)
  const onboardingCheckedRef = useRef(false)
  const sessionAnchorRef = useRef<HTMLButtonElement | null>(null)
  const setKbDrawerOpen = useKbStore((s) => s.setDrawerOpen)
  const openConfigDrawer = useInterviewStore((s) => s.openConfigDrawer)
  const openModelsDrawer = useInterviewStore((s) => s.openModelsDrawer)

  useEffect(() => {
    if (onboardingCheckedRef.current || !config) return
    onboardingCheckedRef.current = true
    try {
      if (!config.api_key_set && localStorage.getItem('ia_onboarding_dismissed') !== '1') {
        setOnboardingOpen(true)
      }
    } catch {
      /* ignore */
    }
  }, [config])

  const {
    assistSplitContainerRef,
    assistSplitDragging,
    assistSplitPct,
    assistSplitPctRef,
    persistAssistSplitPct,
  } = useAssistSplit()

  const { initError } = useAppBootstrap()

  useEffect(() => {
    if (!window.electronAPI?.getShortcuts) return
    window.electronAPI.getShortcuts()
      .then((shortcuts) => useShortcutsStore.getState().setShortcuts(shortcuts))
      .catch(() => {})
  }, [])

  // Cmd+Shift+J / Ctrl+Shift+J: 切换实时转录面板显隐
  // 注: Chrome 等浏览器把 Cmd+J / Ctrl+J 保留给「下载」, 故叠加 Shift 降低冲突.
  // 仅桌面端 assist 模式下生效; 输入框/contenteditable 内按键忽略.
  useEffect(() => {
    if (appMode !== 'assist') return
    const onKeyDown = (e: KeyboardEvent) => {
      const isToggle =
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        !e.altKey &&
        (e.key === 'j' || e.key === 'J')
      if (!isToggle) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return
      e.preventDefault()
      toggleAssistTranscriptCollapsed()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [appMode, toggleAssistTranscriptCollapsed])

  const handleModelChange = useCallback(async (active_model: number) => {
    const targetModel = useInterviewStore.getState().config?.models?.[active_model]
    if (targetModel?.enabled === false) {
      useInterviewStore.getState().setToastMessage('该模型已停用，请先在设置中启用后再设为优先')
      return
    }
    await updateConfigAndRefresh({ active_model })
    useInterviewStore.getState().setToastMessage('已设为优先答题模型（实时辅助优先占用该路）')
  }, [])

  const handleServerScreenAsk = useCallback(async () => {
    setServerScreenLoading(true)
    try {
      await api.askFromServerScreen()
      useInterviewStore.getState().setToastMessage('已按当前截图区域配置提交服务端截图审题，请在答案区查看')
    } catch (e: unknown) {
      useInterviewStore.getState().setToastMessage(e instanceof Error ? e.message : '提交失败')
    } finally {
      setServerScreenLoading(false)
    }
  }, [])

  const modelHealth = useInterviewStore((s) => s.modelHealth)
  const modelHealthDetail = useInterviewStore((s) => s.modelHealthDetail)
  const modelHealthLatency = useInterviewStore((s) => s.modelHealthLatency)
  const fallbackToast = useInterviewStore((s) => s.fallbackToast)
  const toastMessage = useInterviewStore((s) => s.toastMessage)
  const toasts = useInterviewStore((s) => s.toasts)
  const dismissToast = useInterviewStore((s) => s.dismissToast)
  const wsIsLeader = useInterviewStore((s) => s.wsIsLeader)

  useEffect(() => {
    if (!fallbackToast) return
    const timer = setTimeout(() => useInterviewStore.getState().setFallbackToast(null), 4000)
    return () => clearTimeout(timer)
  }, [fallbackToast])
  useEffect(() => {
    if (!toastMessage) return
    const timer = setTimeout(() => useInterviewStore.getState().setToastMessage(null), 2000)
    return () => clearTimeout(timer)
  }, [toastMessage])

  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  useEffect(() => {
    const timers = toastTimersRef.current
    const currentIds = new Set(toasts.map((t) => t.id))
    for (const [id, timer] of timers) {
      if (!currentIds.has(id)) { clearTimeout(timer); timers.delete(id) }
    }
    for (const t of toasts) {
      if (!timers.has(t.id)) {
        const timer = setTimeout(() => useInterviewStore.getState().dismissToast(t.id), t.ttlMs)
        timers.set(t.id, timer)
      }
    }
  }, [toasts])
  useEffect(() => () => {
    for (const timer of toastTimersRef.current.values()) clearTimeout(timer)
    toastTimersRef.current.clear()
  }, [])
  if (initError) {
    return <InitErrorScreen initError={initError} />
  }

  if (isMobileBrowser && !forceFullMobile) {
    return (
      <>
        <MobileAnswerView
          onSwitchToFull={() => setForceFullMobile(true)}
          onServerScreenAsk={handleServerScreenAsk}
          serverScreenLoading={serverScreenLoading}
        />
        <AppToastStack
          wsIsLeader={wsIsLeader}
          fallbackToast={fallbackToast}
          toasts={toasts}
          dismissToast={dismissToast}
        />
      </>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-bg-primary overflow-hidden">
      {/* Header — Apple HIG 极简顶栏 */}
      <header className={`app-drag-region apple-glass apple-separator-b flex flex-row items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 md:px-4 flex-shrink-0 min-w-0 z-30 ${isRecording && appMode === 'assist' && answerFocusOnRecord ? 'py-1' : 'py-2'}`}>
        <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 flex-1 min-w-0 overflow-x-auto scrollbar-none">
          <HeaderSystemStatus
            onOpenSettingsTab={(tab) => {
              if (tab === 'models') openModelsDrawer()
              else if (tab === 'config') openConfigDrawer()
              else toggleSettings()
            }}
          />

          <SegmentedControl
            ariaLabel="功能模块"
            value={appMode === 'job-tracker' ? 'resume-opt' : appMode}
            onChange={(next) => setAppMode(next)}
            className="flex-shrink-0"
            options={[
              { value: 'assist', label: '实时辅助' },
              { value: 'practice', label: '模拟练习' },
              { value: 'knowledge', label: '成长' },
              { value: 'resume-opt', label: '简历' },
            ]}
          />

          {isRecording && (
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                isPaused
                  ? 'bg-accent-amber/12 text-accent-amber'
                  : 'bg-accent-red/12 text-accent-red'
              }`}
              role="status"
              aria-live="polite"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isPaused ? 'bg-accent-amber' : 'bg-accent-red'}`} />
              {isPaused ? '已暂停' : isExamMode ? '笔试中' : '聆听中'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0 flex-nowrap justify-end">
          {config?.models && config.models.length > 0 && (
            <ModelPriorityDropdown
              config={config}
              modelHealth={modelHealth}
              modelHealthDetail={modelHealthDetail}
              modelHealthLatency={modelHealthLatency}
              onModelChange={handleModelChange}
            />
          )}

          {/* 会场设置:聚合 Think + 岗位 + 语言 + Token */}
          <div className="relative">
            <button
              ref={sessionAnchorRef}
              type="button"
              onClick={() => setSessionPopoverOpen((v) => !v)}
              title="会场设置:Think 思考模式 / 岗位 / 语言 / Token 用量"
              aria-haspopup="dialog"
              aria-expanded={sessionPopoverOpen}
              aria-label="打开会场设置"
              className={`relative inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs transition-colors duration-150 flex-shrink-0 ${
                sessionPopoverOpen
                  ? 'bg-accent-blue/12 text-accent-blue'
                  : 'bg-apple-fill text-text-secondary hover:bg-apple-fill-hover hover:text-text-primary'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="font-medium hidden sm:inline">会场</span>
              {config?.think_mode && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-accent-green"
                  aria-hidden
                  title="Think 已开启"
                />
              )}
            </button>
            <SessionSettingsPopover
              open={sessionPopoverOpen}
              onClose={() => setSessionPopoverOpen(false)}
              anchorRef={sessionAnchorRef}
            />
          </div>

          <HeaderMoreMenu
            appMode={appMode}
            setAppMode={setAppMode}
            assistTranscriptCollapsed={assistTranscriptCollapsed}
            toggleAssistTranscriptCollapsed={toggleAssistTranscriptCollapsed}
            windowAlwaysOnTop={windowAlwaysOnTop}
            onToggleAlwaysOnTop={async () => {
              const next = !windowAlwaysOnTop
              setWindowAlwaysOnTop(next)
              await window.electronAPI?.setAlwaysOnTop?.(next)
            }}
            windowClickThrough={windowClickThrough}
            onToggleClickThrough={async () => {
              const next = !windowClickThrough
              setWindowClickThrough(next)
              await window.electronAPI?.setClickThrough?.(next)
            }}
            contentProtection={contentProtection}
            onToggleContentProtection={async () => {
              const next = await window.electronAPI?.toggleContentProtection?.()
              if (typeof next === 'boolean') setContentProtection(next)
            }}
            stealthDisguise={stealthDisguise}
            onToggleStealthDisguise={async () => {
              const next = await window.electronAPI?.toggleStealthDisguise?.()
              if (typeof next === 'boolean') setStealthDisguise(next)
            }}
            onOpenKnowledge={() => setKbDrawerOpen(true)}
            onOpenSettings={toggleSettings}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onOpenOnboarding={() => setOnboardingOpen(true)}
            onOpenDualDevice={() => setDualDeviceOpen(true)}
            hasElectron={Boolean(window.electronAPI)}
          />

          {window.electronAPI && (
            <div className="flex items-center gap-0.5 pl-1 ml-0.5 border-l border-black/[0.08] dark:border-white/[0.1]">
              <button
                type="button"
                onClick={() => window.electronAPI?.minimizeWindow()}
                className="inline-flex items-center justify-center w-7 h-7 rounded-[8px] hover:bg-apple-fill text-text-muted hover:text-text-primary transition-colors duration-150"
                title={`最小化到托盘 (${shortcuts.hideOrShowWindow?.key?.replace('CommandOrControl', 'Ctrl') || 'Ctrl+B'})`}
                aria-label="最小化窗口"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (windowCloseToTray) {
                    void window.electronAPI?.hideWindow?.()
                  } else {
                    void window.electronAPI?.quitApp()
                  }
                }}
                className="inline-flex items-center justify-center w-7 h-7 rounded-[8px] hover:bg-accent-red/90 text-text-muted hover:text-white transition-colors duration-150"
                title={windowCloseToTray ? '隐藏到托盘' : '退出'}
                aria-label={windowCloseToTray ? '隐藏到托盘' : '退出应用'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {windowClickThrough && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 px-3 py-1 bg-accent-amber/15 border-b border-accent-amber/30 text-[11px] font-medium text-accent-amber flex-shrink-0"
        >
          <MousePointerClick className="w-3.5 h-3.5" />
          <span>
            鼠标穿透模式已开启（鼠标点击将直接穿透到底层窗口）· 按{' '}
            <kbd className="px-1 py-0.5 rounded bg-bg-tertiary/80 font-mono text-[10px]">
              {shortcuts.scrollAnswerUp?.key?.replace('CommandOrControl', 'Ctrl').replace('Up', '↑') || 'Ctrl+Alt+↑'}
            </kbd>
            /{' '}
            <kbd className="px-1 py-0.5 rounded bg-bg-tertiary/80 font-mono text-[10px]">
              {shortcuts.scrollAnswerDown?.key?.replace('CommandOrControl', 'Ctrl').replace('Down', '↓') || 'Ctrl+Alt+↓'}
            </kbd>{' '}
            上下滚动答案 · 按{' '}
            <kbd className="px-1 py-0.5 rounded bg-bg-tertiary/80 font-mono text-[10px]">
              {shortcuts.toggleClickThrough?.key?.replace('CommandOrControl', 'Ctrl') || 'Ctrl+Shift+P'}
            </kbd>{' '}
            或通过托盘菜单恢复点击
          </span>
        </div>
      )}

      {/* ── Assist Mode ── */}
      {appMode === 'assist' && (
        <>
          {/* Mobile tab switcher */}
          <div className="flex md:hidden border-b border-bg-tertiary flex-shrink-0">
            <button onClick={() => setMobileTab('transcript')}
              className={`flex-1 py-2 text-xs font-medium text-center transition-colors ${mobileTab === 'transcript' ? 'text-accent-blue border-b-2 border-accent-blue' : 'text-text-muted'}`}>
              {isExamMode ? '答题记录' : '实时转录'}
            </button>
            <button onClick={() => setMobileTab('answer')}
              className={`flex-1 py-2 text-xs font-medium text-center transition-colors ${mobileTab === 'answer' ? 'text-accent-blue border-b-2 border-accent-blue' : 'text-text-muted'}`}>
              AI 答案
            </button>
          </div>

          <div
            ref={assistSplitContainerRef}
            className="flex-1 hidden md:flex overflow-hidden min-h-0"
          >
            {!assistTranscriptCollapsed && (
              <>
            <div
              className="flex flex-col min-w-0 flex-shrink-0 border-r border-bg-tertiary"
              style={{
                width: `${assistSplitPct}%`,
                minWidth: '220px',
                maxWidth: '70%',
              }}
            >
              <TranscriptionPanel />
            </div>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="拖动调节转录区与答案区宽度"
              aria-valuemin={24}
              aria-valuemax={62}
              aria-valuenow={Math.round(assistSplitPct)}
              tabIndex={0}
              className="w-1 flex-shrink-0 cursor-col-resize group relative z-10 outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/50 focus-visible:ring-inset bg-bg-hover/30 hover:bg-accent-blue/20 active:bg-accent-blue/40 transition-all duration-150"
              title="拖动调节左右宽度；双击恢复默认比例"
              onMouseDown={(e) => {
                e.preventDefault()
                assistSplitDragging.current = true
                document.body.style.cursor = 'col-resize'
                document.body.style.userSelect = 'none'
              }}
              onDoubleClick={(e) => {
                e.preventDefault()
                const c = 32
                assistSplitPctRef.current = c
                persistAssistSplitPct(c)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault()
                  const delta = e.key === 'ArrowLeft' ? -2 : 2
                  const c = Math.min(62, Math.max(24, assistSplitPctRef.current + delta))
                  assistSplitPctRef.current = c
                  persistAssistSplitPct(c)
                }
                if (e.key === 'Home' || e.key === 'End') {
                  e.preventDefault()
                  const c = e.key === 'Home' ? 24 : 62
                  assistSplitPctRef.current = c
                  persistAssistSplitPct(c)
                }
              }}
            >
              <span
                className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-bg-hover group-hover:bg-accent-blue/50 pointer-events-none"
                aria-hidden
              />
            </div>
              </>
            )}
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <AnswerPanel />
            </div>
          </div>

          <div className="flex-1 flex md:hidden overflow-hidden min-h-0">
            {mobileTab === 'transcript' ? <TranscriptionPanel /> : <AnswerPanel />}
          </div>

          {/* 仅手机/平板端：由服务端截本机主屏左半幅送 VL，也可在电脑按 Ctrl+/ 静默触发 */}
          {mobileTab === 'answer' && (
            <div className="md:hidden flex-shrink-0 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] apple-separator-t apple-glass">
              <button
                type="button"
                disabled={serverScreenLoading}
                onClick={handleServerScreenAsk}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] py-2.5 rounded-full bg-accent-blue text-white text-[14px] font-semibold shadow-sm disabled:opacity-60 active:scale-[0.99] transition-transform"
              >
                <MonitorSmartphone className="w-4 h-4 flex-shrink-0" />
                {serverScreenLoading ? '截图审题提交中…' : '服务端截图审题（电脑按 Ctrl+/ 亦可）'}
              </button>
            </div>
          )}

          <ControlBar />
        </>
      )}

      {/* ── Practice Mode ── */}
      {appMode === 'practice' && (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-text-muted">加载模拟练习中…</div>}>
          <PracticeMode />
        </Suspense>
      )}

      {/* ── Knowledge Map ── */}
      {appMode === 'knowledge' && (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-text-muted">加载能力分析中…</div>}>
          <KnowledgeMap />
        </Suspense>
      )}

      {/* ── Resume Optimizer ── */}
      {appMode === 'resume-opt' && (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-text-muted">加载简历优化中…</div>}>
          <ResumeOptimizer />
        </Suspense>
      )}

      {/* ── Job tracker ── */}
      {appMode === 'job-tracker' && (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-text-muted">加载求职看板中…</div>}>
          <JobTracker />
        </Suspense>
      )}

      <AppToastStack
        wsIsLeader={wsIsLeader}
        fallbackToast={fallbackToast}
        toasts={toasts}
        dismissToast={dismissToast}
      />

      <SettingsDrawer />
      <KnowledgeDrawer />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <OnboardingSheet open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
      <DualDeviceModal open={dualDeviceOpen} onClose={() => setDualDeviceOpen(false)} />
    </div>
  )
}
