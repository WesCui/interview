import { Eye, EyeOff, Layers, MousePointerClick, Palette, Pin } from 'lucide-react'
import { useShortcutsStore } from '@/stores/shortcutsStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'

export const ANSWER_COLOR_PRESETS = [
  { color: '#ffffff', label: '纯白高对比' },
  { color: '#e0f2fe', label: '冰蓝护眼' },
  { color: '#fef08a', label: '暖黄高亮' },
  { color: '#bbf7d0', label: '薄荷绿' },
  { color: '#111827', label: '深墨黑' },
] as const

interface WindowAppearanceControlsProps {
  compact?: boolean
}

export function WindowAppearanceControls({ compact = false }: WindowAppearanceControlsProps) {
  const windowAlwaysOnTop = useUiPrefsStore((s) => s.windowAlwaysOnTop)
  const setWindowAlwaysOnTop = useUiPrefsStore((s) => s.setWindowAlwaysOnTop)
  const windowCloseToTray = useUiPrefsStore((s) => s.windowCloseToTray)
  const setWindowCloseToTray = useUiPrefsStore((s) => s.setWindowCloseToTray)
  const windowClickThrough = useUiPrefsStore((s) => s.windowClickThrough)
  const setWindowClickThrough = useUiPrefsStore((s) => s.setWindowClickThrough)
  const windowTransparencyEnabled = useUiPrefsStore((s) => s.windowTransparencyEnabled)
  const setWindowTransparencyEnabled = useUiPrefsStore((s) => s.setWindowTransparencyEnabled)
  const windowOpacity = useUiPrefsStore((s) => s.windowOpacity)
  const setWindowOpacity = useUiPrefsStore((s) => s.setWindowOpacity)
  const answerCustomColorEnabled = useUiPrefsStore((s) => s.answerCustomColorEnabled)
  const setAnswerCustomColorEnabled = useUiPrefsStore((s) => s.setAnswerCustomColorEnabled)
  const answerFontColor = useUiPrefsStore((s) => s.answerFontColor)
  const setAnswerFontColor = useUiPrefsStore((s) => s.setAnswerFontColor)
  const answerTextShadowEnabled = useUiPrefsStore((s) => s.answerTextShadowEnabled)
  const setAnswerTextShadowEnabled = useUiPrefsStore((s) => s.setAnswerTextShadowEnabled)
  const shortcuts = useShortcutsStore((s) => s.shortcuts)

  const topShortcut = shortcuts.toggleAlwaysOnTop?.key?.replace('CommandOrControl', 'Ctrl') || 'Ctrl+Shift+T'
  const clickShortcut = shortcuts.toggleClickThrough?.key?.replace('CommandOrControl', 'Ctrl') || 'Ctrl+Shift+P'
  const scrollUpShortcut = shortcuts.scrollAnswerUp?.key?.replace('CommandOrControl', 'Ctrl').replace('Up', '↑') || 'Ctrl+Alt+↑'
  const scrollDownShortcut = shortcuts.scrollAnswerDown?.key?.replace('CommandOrControl', 'Ctrl').replace('Down', '↓') || 'Ctrl+Alt+↓'
  const hideShortcut = shortcuts.hideOrShowWindow?.key?.replace('CommandOrControl', 'Ctrl') || 'Ctrl+B'
  const opacityPct = Math.round(windowOpacity * 100)

  const handleToggleTop = async () => {
    const next = !windowAlwaysOnTop
    setWindowAlwaysOnTop(next)
    await window.electronAPI?.setAlwaysOnTop?.(next)
  }

  const handleToggleClickThrough = async () => {
    const next = !windowClickThrough
    setWindowClickThrough(next)
    await window.electronAPI?.setClickThrough?.(next)
  }

  const handleToggleTransparency = async () => {
    const next = !windowTransparencyEnabled
    setWindowTransparencyEnabled(next)
    await window.electronAPI?.setWindowOpacity?.(next ? windowOpacity : 1)
  }

  const handleOpacityChange = async (value: number) => {
    setWindowOpacity(value)
    if (!windowTransparencyEnabled) {
      setWindowTransparencyEnabled(true)
    }
    await window.electronAPI?.setWindowOpacity?.(value)
  }

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {/* 系统托盘与无任务栏隐藏 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-bg-hover/60 bg-bg-tertiary/30 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-text-primary flex items-center gap-1.5">
            <EyeOff className="w-3.5 h-3.5 text-text-secondary flex-shrink-0" />
            <span>托盘隐藏与关闭行为</span>
          </div>
          <p className="text-[10px] text-text-muted">
            Windows 下已跳过任务栏；隐藏到托盘后任务栏与 Alt+Tab 均不可见，按 {hideShortcut} 或点击托盘恢复
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={windowCloseToTray}
            aria-label="关闭按钮隐藏到托盘"
            onClick={() => setWindowCloseToTray(!windowCloseToTray)}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
              windowCloseToTray
                ? 'border-accent-blue/45 bg-accent-blue/15 text-accent-blue'
                : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
            }`}
          >
            {windowCloseToTray ? '关闭进托盘' : '关闭即退出'}
          </button>
          <button
            type="button"
            onClick={() => void window.electronAPI?.hideWindow?.()}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-bg-hover bg-bg-secondary text-text-primary hover:bg-bg-hover/70 transition-colors"
          >
            立即隐藏 ({hideShortcut})
          </button>
        </div>
      </div>

      {/* 置顶 + 穿透开关 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-bg-hover/60 bg-bg-tertiary/30 px-3 py-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-text-primary flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5 text-accent-blue flex-shrink-0" />
              <span>窗口默认置顶</span>
            </div>
            <p className="text-[10px] text-text-muted truncate">快捷键 {topShortcut}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={windowAlwaysOnTop}
            aria-label="切换窗口置顶"
            onClick={() => void handleToggleTop()}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex-shrink-0 ${
              windowAlwaysOnTop
                ? 'border-accent-blue/45 bg-accent-blue/15 text-accent-blue'
                : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
            }`}
          >
            {windowAlwaysOnTop ? '已置顶' : '未置顶'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-bg-hover/60 bg-bg-tertiary/30 px-3 py-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-text-primary flex items-center gap-1.5">
              <MousePointerClick className="w-3.5 h-3.5 text-accent-amber flex-shrink-0" />
              <span>鼠标穿透模式</span>
            </div>
            <p className="text-[10px] text-text-muted">
              切换 {clickShortcut} · 穿透时用 {scrollUpShortcut} / {scrollDownShortcut} 滚动答案
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={windowClickThrough}
            aria-label="切换鼠标穿透模式"
            onClick={() => void handleToggleClickThrough()}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex-shrink-0 ${
              windowClickThrough
                ? 'border-accent-amber/45 bg-accent-amber/15 text-accent-amber'
                : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
            }`}
          >
            {windowClickThrough ? '穿透中' : '已关闭'}
          </button>
        </div>
      </div>

      {/* 界面半透明开关与透明度滑块 */}
      <div className="rounded-lg border border-bg-hover/60 bg-bg-tertiary/30 px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-text-primary flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-accent-blue flex-shrink-0" />
              <span>界面半透明模式</span>
              {windowTransparencyEnabled && (
                <span className="text-[10px] font-mono text-accent-blue">{opacityPct}%</span>
              )}
            </div>
            <p className="text-[10px] text-text-muted">
              开启后可透视底层会议软件或代码编辑器（建议搭配下方高对比字体颜色）
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={windowTransparencyEnabled}
            aria-label="切换界面半透明模式"
            onClick={() => void handleToggleTransparency()}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex-shrink-0 ${
              windowTransparencyEnabled
                ? 'border-accent-blue/45 bg-accent-blue/15 text-accent-blue'
                : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
            }`}
          >
            {windowTransparencyEnabled ? '已开启' : '已关闭'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[10px] text-text-muted w-14 flex-shrink-0">不透明度</span>
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.02}
            aria-label="界面不透明度"
            value={windowOpacity}
            onChange={(e) => void handleOpacityChange(Number(e.target.value))}
            className="flex-1 accent-accent-blue cursor-pointer"
          />
          <span className="text-[11px] font-mono text-text-primary w-10 text-right tabular-nums">
            {opacityPct}%
          </span>
        </div>
      </div>

      {/* 回答字体颜色与描边阴影开关 */}
      <div className="rounded-lg border border-bg-hover/60 bg-bg-tertiary/30 px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-text-primary flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-accent-green flex-shrink-0" />
              <span>回答高对比文字颜色</span>
            </div>
            <p className="text-[10px] text-text-muted">
              半透明时主题灰字易发虚；开启后强制使用高对比纯色（可选预设或自定义取色）
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={answerCustomColorEnabled}
            aria-label="切换回答自定义文字颜色"
            onClick={() => setAnswerCustomColorEnabled(!answerCustomColorEnabled)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex-shrink-0 ${
              answerCustomColorEnabled
                ? 'border-accent-green/45 bg-accent-green/15 text-accent-green'
                : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
            }`}
          >
            {answerCustomColorEnabled ? '高对比' : '跟随主题'}
          </button>
        </div>

        {answerCustomColorEnabled && (
          <div className="space-y-2 pt-1 border-t border-bg-hover/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {ANSWER_COLOR_PRESETS.map((preset) => {
                  const selected = answerFontColor.toLowerCase() === preset.color.toLowerCase()
                  return (
                    <button
                      key={preset.color}
                      type="button"
                      title={preset.label}
                      aria-label={`选择${preset.label}`}
                      onClick={() => setAnswerFontColor(preset.color)}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        selected ? 'border-accent-blue scale-110 ring-2 ring-accent-blue/30' : 'border-bg-hover hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.color }}
                    />
                  )
                })}
                <label
                  className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md border border-bg-hover bg-bg-secondary text-[10px] text-text-secondary cursor-pointer hover:text-text-primary"
                  title="自定义颜色"
                >
                  <input
                    type="color"
                    aria-label="自定义回答文字颜色"
                    value={answerFontColor}
                    onChange={(e) => setAnswerFontColor(e.target.value)}
                    className="w-3.5 h-3.5 bg-transparent border-0 p-0 cursor-pointer"
                  />
                  <span className="font-mono">{answerFontColor}</span>
                </label>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={answerTextShadowEnabled}
                aria-label="切换文字描边阴影"
                onClick={() => setAnswerTextShadowEnabled(!answerTextShadowEnabled)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] border transition-colors ${
                  answerTextShadowEnabled
                    ? 'border-accent-blue/40 bg-accent-blue/10 text-accent-blue'
                    : 'border-bg-hover bg-bg-secondary text-text-muted'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>文字阴影{answerTextShadowEnabled ? '开' : '关'}</span>
              </button>
            </div>

            <div
              className="rounded-md px-2.5 py-1.5 text-xs border border-bg-hover/40 bg-slate-900/60"
              style={{
                color: answerFontColor,
                textShadow: answerTextShadowEnabled ? '0 1px 2px rgba(0, 0, 0, 0.48)' : 'none',
              }}
            >
              预览效果：Redis 持久化主要包含 RDB 快照与 AOF 追加日志两种方式。
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
