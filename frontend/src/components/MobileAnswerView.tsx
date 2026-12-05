import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, LayoutGrid, MonitorSmartphone, RotateCcw, Sparkles } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { api } from '@/lib/api'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'
import AnswerMarkdownContent from '@/components/AnswerMarkdownContent'
import { StatusDot } from '@/components/ui'

interface MobileAnswerViewProps {
  onSwitchToFull: () => void
  onServerScreenAsk: () => void
  serverScreenLoading: boolean
}

export function MobileAnswerView({
  onSwitchToFull,
  onServerScreenAsk,
  serverScreenLoading,
}: MobileAnswerViewProps) {
  const {
    qaPairs,
    streamingIds,
    isRecording,
    isPaused,
    partialTranscription,
    setToastMessage,
  } = useInterviewStore(
    useShallow((s) => ({
      qaPairs: s.qaPairs,
      streamingIds: s.streamingIds,
      isRecording: s.isRecording,
      isPaused: s.isPaused,
      partialTranscription: s.partialTranscription,
      setToastMessage: s.setToastMessage,
    })),
  )

  const colorScheme = useUiPrefsStore((s) => s.colorScheme)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [regenerating, setRegenerating] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-follow latest Q&A unless user manually navigated to an older one
  const activeIndex = selectedIndex !== null && selectedIndex < qaPairs.length
    ? selectedIndex
    : Math.max(0, qaPairs.length - 1)

  useEffect(() => {
    setSelectedIndex(null)
  }, [qaPairs.length])

  const activeQa = qaPairs[activeIndex] ?? null
  const isStreaming = activeQa ? streamingIds.includes(activeQa.id) : false

  useEffect(() => {
    if (!isStreaming || !scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [isStreaming, activeQa?.answer])

  const handleRegenerate = async () => {
    if (!activeQa || regenerating) return
    setRegenerating(true)
    try {
      await api.regenerateAsk(activeQa.id)
    } catch {
      setToastMessage('重新生成失败')
    } finally {
      setRegenerating(false)
    }
  }

  return (
    <div className="h-screen flex flex-col bg-bg-primary overflow-hidden">
      {/* Slim Top Bar */}
      <header className="apple-glass apple-separator-b flex items-center justify-between gap-2 px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <StatusDot
            tone={isRecording ? (isPaused ? 'warn' : 'error') : 'ok'}
            pulse={isRecording && !isPaused}
            label={isRecording ? (isPaused ? '已暂停' : '聆听中') : '已连接'}
          />
          {qaPairs.length > 0 && (
            <div className="inline-flex items-center gap-1 rounded-full bg-apple-fill px-2 py-0.5 text-[12px] font-medium text-text-primary">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={() => setSelectedIndex(Math.max(0, activeIndex - 1))}
                aria-label="上一题"
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="tabular-nums px-0.5">
                {activeIndex + 1}/{qaPairs.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= qaPairs.length - 1}
                onClick={() => setSelectedIndex(Math.min(qaPairs.length - 1, activeIndex + 1))}
                aria-label="下一题"
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {activeQa && (
            <button
              type="button"
              disabled={regenerating}
              onClick={() => void handleRegenerate()}
              className="inline-flex items-center gap-1 rounded-full bg-apple-fill px-2.5 py-1 text-[12px] font-medium text-text-primary active:scale-95 transition"
            >
              <RotateCcw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
              <span>重答</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSwitchToFull}
            className="inline-flex items-center gap-1 rounded-full bg-apple-fill px-2.5 py-1 text-[12px] font-medium text-text-secondary hover:text-text-primary active:scale-95 transition"
          >
            <LayoutGrid className="w-3 h-3" />
            <span>完整版</span>
          </button>
        </div>
      </header>

      {/* Live partial question banner */}
      {partialTranscription && (
        <div className="px-4 py-1.5 bg-accent-blue/8 apple-separator-b text-[12px] text-accent-blue truncate flex-shrink-0">
          正在听：{partialTranscription}
        </div>
      )}

      {/* Main Answer Area */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        {!activeQa ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-accent-blue/10 flex items-center justify-center text-accent-blue">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-xs">
              <h2 className="text-[18px] font-semibold text-text-primary tracking-tight">
                AI 实时回答已就绪
              </h2>
              <p className="text-[13px] text-text-secondary leading-relaxed">
                电脑端听到提问或按下 <kbd className="px-1.5 py-0.5 rounded bg-apple-fill font-mono text-[11px]">Ctrl + /</kbd> 截图后，答案会直接显示在这里。
              </p>
            </div>
            <button
              type="button"
              disabled={serverScreenLoading}
              onClick={onServerScreenAsk}
              className="inline-flex items-center gap-2 rounded-full bg-accent-blue text-white px-5 py-2.5 text-[14px] font-semibold shadow-sm active:scale-[0.98] disabled:opacity-60"
            >
              <MonitorSmartphone className="w-4 h-4" />
              {serverScreenLoading ? '正在截图审题…' : '触发电脑截图审题'}
            </button>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-3 pb-6">
            {activeQa.question && (
              <div className="text-[15px] font-semibold text-text-primary leading-snug pb-2 apple-separator-b">
                {activeQa.question}
              </div>
            )}
            <div className="text-[16px] leading-[1.7] text-text-primary">
              {activeQa.answer?.trim() ? (
                <AnswerMarkdownContent answer={activeQa.answer} colorScheme={colorScheme} stream={true} fontSize={16} />
              ) : (
                <span className="text-text-muted text-[14px]">
                  {activeQa.isThinking ? '思考中…' : '正在生成回答…'}
                </span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
