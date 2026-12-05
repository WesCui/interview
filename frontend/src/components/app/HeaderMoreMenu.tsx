import { useRef, useState } from 'react'
import {
  MoreHorizontal,
  Pin,
  PinOff,
  MousePointerClick,
  PanelLeft,
  BookOpen,
  Briefcase,
  Settings,
  Keyboard,
  Sparkles,
  ShieldCheck,
  EyeOff,
  Smartphone,
} from 'lucide-react'
import { Popover } from '@/components/ui'
import type { AppMode } from '@/stores/uiPrefsStore'

interface HeaderMoreMenuProps {
  appMode: AppMode
  setAppMode: (mode: AppMode) => void
  assistTranscriptCollapsed: boolean
  toggleAssistTranscriptCollapsed: () => void
  windowAlwaysOnTop: boolean
  onToggleAlwaysOnTop: () => Promise<void> | void
  windowClickThrough: boolean
  onToggleClickThrough: () => Promise<void> | void
  contentProtection?: boolean
  onToggleContentProtection?: () => Promise<void> | void
  stealthDisguise?: boolean
  onToggleStealthDisguise?: () => Promise<void> | void
  onOpenKnowledge: () => void
  onOpenSettings: () => void
  onOpenShortcuts: () => void
  onOpenOnboarding?: () => void
  onOpenDualDevice?: () => void
  hasElectron: boolean
}

export function HeaderMoreMenu({
  appMode,
  setAppMode,
  assistTranscriptCollapsed,
  toggleAssistTranscriptCollapsed,
  windowAlwaysOnTop,
  onToggleAlwaysOnTop,
  windowClickThrough,
  onToggleClickThrough,
  contentProtection = true,
  onToggleContentProtection,
  stealthDisguise = true,
  onToggleStealthDisguise,
  onOpenKnowledge,
  onOpenSettings,
  onOpenShortcuts,
  onOpenOnboarding,
  onOpenDualDevice,
  hasElectron,
}: HeaderMoreMenuProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)

  const runAndClose = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  return (
    <div className="relative flex-shrink-0">
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="更多操作"
        aria-expanded={open}
        title="更多操作（置顶 / 穿透 / 知识库 / 求职看板 / 设置）"
        className={`inline-flex items-center justify-center w-8 h-8 rounded-[10px] transition-colors duration-150 ${
          open
            ? 'bg-apple-fill-hover text-text-primary'
            : 'text-text-secondary hover:bg-apple-fill hover:text-text-primary'
        }`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchorRef}
        align="right"
        className="w-[230px] p-1.5"
      >
        <div className="flex flex-col gap-0.5 text-[13px]">
          {hasElectron && (
            <>
              <button
                type="button"
                onClick={() => runAndClose(() => void onToggleAlwaysOnTop())}
                className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
              >
                <span className="flex items-center gap-2">
                  {windowAlwaysOnTop ? (
                    <Pin className="w-3.5 h-3.5 text-accent-blue" />
                  ) : (
                    <PinOff className="w-3.5 h-3.5 text-text-muted" />
                  )}
                  <span>{windowAlwaysOnTop ? '取消窗口置顶' : '窗口置顶'}</span>
                </span>
                <span className="text-[11px] text-text-muted">Ctrl+⇧+T</span>
              </button>

              <button
                type="button"
                onClick={() => runAndClose(() => void onToggleClickThrough())}
                className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
              >
                <span className="flex items-center gap-2">
                  <MousePointerClick
                    className={`w-3.5 h-3.5 ${
                      windowClickThrough ? 'text-accent-amber' : 'text-text-muted'
                    }`}
                  />
                  <span>{windowClickThrough ? '关闭鼠标穿透' : '鼠标穿透模式'}</span>
                </span>
                <span className="text-[11px] text-text-muted">Ctrl+⇧+P</span>
              </button>

              {onToggleContentProtection && (
                <button
                  type="button"
                  onClick={() => runAndClose(() => void onToggleContentProtection())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 ${
                        contentProtection ? 'text-accent-green' : 'text-text-muted'
                      }`}
                    />
                    <span>防截图 / 录屏隐身</span>
                  </span>
                  <span className={`text-[10px] font-medium ${contentProtection ? 'text-accent-green' : 'text-text-muted'}`}>
                    {contentProtection ? '已开启' : '已关闭'}
                  </span>
                </button>
              )}

              {onToggleStealthDisguise && (
                <button
                  type="button"
                  onClick={() => runAndClose(() => void onToggleStealthDisguise())}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <EyeOff
                      className={`w-3.5 h-3.5 ${
                        stealthDisguise ? 'text-accent-blue' : 'text-text-muted'
                      }`}
                    />
                    <span>窗口标题伪装</span>
                  </span>
                  <span className={`text-[10px] font-medium ${stealthDisguise ? 'text-accent-blue' : 'text-text-muted'}`}>
                    {stealthDisguise ? '已开启' : '已关闭'}
                  </span>
                </button>
              )}
              <div className="my-1 apple-separator-b" />
            </>
          )}

          {appMode === 'assist' && (
            <button
              type="button"
              onClick={() => runAndClose(toggleAssistTranscriptCollapsed)}
              className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
            >
              <span className="flex items-center gap-2">
                <PanelLeft className="w-3.5 h-3.5 text-text-muted" />
                <span>{assistTranscriptCollapsed ? '显示实时转录' : '隐藏实时转录'}</span>
              </span>
              <span className="text-[11px] text-text-muted">Ctrl+⇧+J</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => runAndClose(onOpenKnowledge)}
            className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-text-muted" />
              <span>参考资料 / 知识库</span>
            </span>
          </button>

          {onOpenDualDevice && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenDualDevice)}
              className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-3.5 h-3.5 text-accent-blue" />
                <span>双端隐身（手机看答案）</span>
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => runAndClose(() => setAppMode('job-tracker'))}
            className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <Briefcase className="w-3.5 h-3.5 text-text-muted" />
              <span>求职看板</span>
            </span>
            {appMode === 'job-tracker' && (
              <span className="text-[10px] text-accent-blue font-medium">当前</span>
            )}
          </button>

          <div className="my-1 apple-separator-b" />

          <button
            type="button"
            onClick={() => runAndClose(onOpenSettings)}
            className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-text-muted" />
              <span>设置中心</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenShortcuts)}
            className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
          >
            <span className="flex items-center gap-2">
              <Keyboard className="w-3.5 h-3.5 text-text-muted" />
              <span>快捷键速查</span>
            </span>
          </button>

          {onOpenOnboarding && (
            <button
              type="button"
              onClick={() => runAndClose(onOpenOnboarding)}
              className="flex items-center justify-between px-2.5 py-2 rounded-[9px] hover:bg-apple-fill text-text-primary transition-colors"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-accent-blue" />
                <span>新手配置向导</span>
              </span>
            </button>
          )}
        </div>
      </Popover>
    </div>
  )
}
