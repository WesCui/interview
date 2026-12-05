import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Code2, Mic, MicOff, Send, SkipForward } from 'lucide-react'
import { Button, Kbd, TextArea } from '@/components/ui'
import type { PracticeSessionSnapshot } from '@/stores/configStore'

interface PracticeActiveSessionViewProps {
  completedTurns: PracticeSessionSnapshot['turn_history']
  currentPhaseLabel: string
  currentTurn: NonNullable<PracticeSessionSnapshot['current_turn']>
  error: string | null
  handleFinish: () => Promise<void>
  handleRecordToggle: () => Promise<void>
  handleReset: () => Promise<void>
  handleSubmit: () => Promise<void>
  instantFeedback: boolean
  loading: boolean
  mics: Array<{ id: number; name: string }>
  phaseGuidance: { title: string; body: string }
  phases: Array<{ phase_id: string; label: string }>
  practiceAnswerDraft: string
  practiceCodeDraft: string
  practiceElapsedMs: number
  practiceRecording: boolean
  selectedMic: number | null
  setPracticeAnswerDraft: (v: string) => void
  setPracticeCodeDraft: (v: string) => void
  setSelectedMic: (id: number) => void
  sttLoaded: boolean
}

function formatTimer(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000))
  const m = String(Math.floor(sec / 60)).padStart(2, '0')
  const s = String(sec % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function PracticeActiveSessionView(props: PracticeActiveSessionViewProps) {
  const [hintOpen, setHintOpen] = useState(false)
  const [showCode, setShowCode] = useState(
    props.currentTurn.answer_mode === 'code' || props.currentTurn.answer_mode === 'voice+code',
  )

  useEffect(() => {
    if (props.currentTurn.answer_mode === 'code' || props.currentTurn.answer_mode === 'voice+code') {
      setShowCode(true)
    }
    setHintOpen(false)
  }, [props.currentTurn.turn_id, props.currentTurn.answer_mode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        void props.handleSubmit()
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault()
        void props.handleRecordToggle()
      } else if (e.key === 'Escape' && hintOpen) {
        setHintOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [props, hintOpen])

  const totalSteps = Math.max(props.phases.length, props.completedTurns.length + 1)
  const currentStep = Math.min(totalSteps, props.completedTurns.length + 1)
  const progressPct = Math.round((currentStep / totalSteps) * 100)
  const lastTurn = props.completedTurns[props.completedTurns.length - 1]
  const canSubmit = Boolean(props.practiceAnswerDraft.trim() || props.practiceCodeDraft.trim())

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-bg-primary">
      {/* Top progress bar */}
      <div className="flex-shrink-0 px-4 md:px-6 pt-3 pb-2 bg-bg-primary">
        <div className="mx-auto max-w-[780px] space-y-2">
          <div className="flex items-center justify-between text-[12px] text-text-secondary">
            <div className="flex items-center gap-2 font-medium text-text-primary">
              <span>{props.currentPhaseLabel}</span>
              <span className="text-text-muted">·</span>
              <span className="text-text-secondary">
                第 {currentStep} / {totalSteps} 题
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[12px] text-text-secondary">
                {formatTimer(props.practiceElapsedMs)}
              </span>
              <Button variant="plain" size="sm" onClick={() => void props.handleFinish()} disabled={props.loading}>
                结束练习
              </Button>
            </div>
          </div>
          <div className="h-1 w-full rounded-full bg-apple-fill overflow-hidden">
            <div
              className="h-full rounded-full bg-accent-blue transition-[width] duration-300 ease-apple"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6">
        <div className="mx-auto max-w-[780px] space-y-4">
          {props.instantFeedback && lastTurn && (
            <div className="apple-card px-4 py-3 bg-accent-blue/6 border-accent-blue/20 space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-accent-blue">上一题即时反馈 · {lastTurn.phase_label}</span>
                {lastTurn.scorecard && (
                  <span className="font-medium text-text-primary">
                    {Object.entries(lastTurn.scorecard).map(([k, v]) => `${k} ${v}`).join(' · ')}
                  </span>
                )}
              </div>
              {lastTurn.transition_line && (
                <p className="text-[12px] text-text-secondary">{lastTurn.transition_line}</p>
              )}
            </div>
          )}

          {/* Question Card */}
          <div className="apple-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-accent-blue" aria-hidden />
                <span className="text-[12px] font-semibold text-text-secondary">面试官</span>
                {props.currentTurn.follow_up_of && (
                  <span className="px-2 py-0.5 rounded-full bg-accent-amber/12 text-accent-amber text-[11px] font-medium">
                    追问
                  </span>
                )}
              </div>
              <span className="text-[11px] text-text-muted">{props.currentPhaseLabel}</span>
            </div>

            <p className="text-[18px] font-semibold leading-relaxed text-text-primary tracking-tight">
              {props.currentTurn.question}
            </p>

            {props.currentTurn.written_prompt &&
              props.currentTurn.written_prompt !== props.currentTurn.question && (
                <div className="rounded-xl bg-apple-fill px-3.5 py-2.5 text-[13px] leading-relaxed text-text-primary whitespace-pre-wrap">
                  {props.currentTurn.written_prompt}
                </div>
              )}

            {props.currentTurn.artifact_notes && props.currentTurn.artifact_notes.length > 0 && (
              <ul className="space-y-1 pl-4 text-[12px] text-text-secondary list-disc">
                {props.currentTurn.artifact_notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            )}

            <div>
              <button
                type="button"
                onClick={() => setHintOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[12px] text-text-secondary hover:text-text-primary transition-colors"
              >
                {hintOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                <span>答题提示：{props.phaseGuidance.title}</span>
              </button>
              {hintOpen && (
                <p className="mt-1.5 text-[12px] leading-relaxed text-text-secondary pl-4">
                  {props.phaseGuidance.body}
                </p>
              )}
            </div>
          </div>

          {/* Answer Card */}
          <div className="apple-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-text-primary">你的回答</span>
              <span className="text-[11px] text-text-muted">
                字数 {props.practiceAnswerDraft.trim().length}
              </span>
            </div>

            <TextArea
              rows={6}
              value={props.practiceAnswerDraft}
              onChange={(e) => props.setPracticeAnswerDraft(e.target.value)}
              placeholder="直接输入你的回答思路，建议按「结论 → 过程 → 验证 → 结果」组织…"
              className="text-[14px] leading-relaxed"
            />

            {showCode && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-text-secondary">
                  代码 / SQL / 伪代码
                </label>
                <TextArea
                  rows={7}
                  value={props.practiceCodeDraft}
                  onChange={(e) => props.setPracticeCodeDraft(e.target.value)}
                  placeholder="// 在此编写核心代码实现或 SQL…"
                  className="font-mono text-[13px] leading-relaxed"
                />
              </div>
            )}

            {props.error && (
              <div className="rounded-xl bg-accent-red/10 px-3 py-2 text-[12px] text-accent-red">
                {props.error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {props.sttLoaded && props.mics.length > 0 && (
                  <Button
                    variant={props.practiceRecording ? 'destructive' : 'tinted'}
                    size="sm"
                    onClick={() => void props.handleRecordToggle()}
                    title="口述转文字 (Ctrl+M)"
                  >
                    {props.practiceRecording ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        停止口述
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        口述转文字
                      </>
                    )}
                  </Button>
                )}

                <Button
                  variant={showCode ? 'tinted' : 'plain'}
                  size="sm"
                  onClick={() => setShowCode((v) => !v)}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {showCode ? '隐藏代码区' : '代码'}
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="plain"
                  size="sm"
                  disabled={props.loading}
                  onClick={() => {
                    props.setPracticeAnswerDraft('（本题跳过）')
                    void props.handleSubmit()
                  }}
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  跳过
                </Button>
                <Button
                  variant="filled"
                  size="md"
                  loading={props.loading}
                  disabled={!canSubmit}
                  onClick={() => void props.handleSubmit()}
                >
                  <Send className="w-3.5 h-3.5" />
                  提交回答
                  <Kbd className="ml-1 bg-white/20 text-white border-white/20">⌘⏎</Kbd>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
