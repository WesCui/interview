import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Clipboard, Loader2, RotateCcw } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { Button, ProgressRing } from '@/components/ui'
import type { PracticeSessionSnapshot, PracticeStatus } from '@/stores/configStore'

interface PracticeDebriefViewProps {
  averageScore: number | null
  completedTurns: PracticeSessionSnapshot['turn_history']
  handleReset: () => Promise<void>
  practiceSession: PracticeSessionSnapshot | null
  practiceStatus: PracticeStatus
}

function extractMarkdownSection(markdown: string, heading: string): string {
  const text = String(markdown || '').trim()
  if (!text) return ''
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = text.match(new RegExp(`^#{2,3}\\s*${escaped}\\s*$`, 'm'))
  if (!match || match.index == null) return ''
  const rest = text.slice(match.index).trim()
  const nextHeading = rest.slice(match[0].length).search(/\n#{2,3}\s+/)
  if (nextHeading < 0) return rest
  return rest.slice(0, match[0].length + nextHeading).trim()
}

export function PracticeDebriefView(props: PracticeDebriefViewProps) {
  const [expandedTurnId, setExpandedTurnId] = useState<string | null>(null)
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null)

  const reportMarkdown = props.practiceSession?.report_markdown || ''
  const resumeReadySection = extractMarkdownSection(reportMarkdown, '可回填简历表达')

  const dimensionAverages = useMemo(() => {
    const totals: Record<string, { sum: number; count: number }> = {}
    for (const turn of props.completedTurns) {
      for (const [key, val] of Object.entries(turn.scorecard ?? {})) {
        if (typeof val !== 'number') continue
        if (!totals[key]) totals[key] = { sum: 0, count: 0 }
        totals[key].sum += val
        totals[key].count += 1
      }
    }
    return Object.entries(totals).map(([key, item]) => ({
      label: key,
      score: Math.round((item.sum / item.count) * 10) / 10,
    }))
  }, [props.completedTurns])

  const copyText = async (text: string, label: string) => {
    if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedLabel(label)
      setTimeout(() => setCopiedLabel(null), 1800)
    } catch {
      /* ignore */
    }
  }

  const scorePct = props.averageScore != null ? Math.round((props.averageScore / 10) * 100) : 0

  return (
    <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-6 md:px-6">
      <div className="mx-auto max-w-[820px] space-y-5">
        {/* Summary Header Card */}
        <div className="apple-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <ProgressRing
              value={scorePct}
              size={84}
              strokeWidth={7}
              label={props.averageScore == null ? '—' : `${props.averageScore}`}
              sublabel="满分 10"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-[20px] font-semibold text-text-primary tracking-tight">
                  本场练习复盘
                </h2>
                {props.practiceStatus === 'debriefing' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-blue/12 text-accent-blue text-[11px] font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    生成中
                  </span>
                )}
              </div>
              <p className="text-[13px] text-text-secondary">
                共完成 {props.completedTurns.length} 轮问答
                {props.practiceSession?.context?.position ? ` · ${props.practiceSession.context.position}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="tinted"
              size="sm"
              disabled={!reportMarkdown}
              onClick={() => void copyText(reportMarkdown, 'full')}
            >
              <Clipboard className="w-3.5 h-3.5" />
              {copiedLabel === 'full' ? '已复制' : '复制完整复盘'}
            </Button>
            {resumeReadySection && (
              <Button
                variant="tinted"
                size="sm"
                onClick={() => void copyText(resumeReadySection, 'resume')}
              >
                <Clipboard className="w-3.5 h-3.5" />
                {copiedLabel === 'resume' ? '已复制' : '复制简历表达'}
              </Button>
            )}
            <Button variant="filled" size="sm" onClick={() => void props.handleReset()}>
              <RotateCcw className="w-3.5 h-3.5" />
              再来一场
            </Button>
          </div>
        </div>

        {/* Dimension Breakdown */}
        {dimensionAverages.length > 0 && (
          <div className="apple-card p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-text-primary">维度表现</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {dimensionAverages.map((dim) => (
                <div key={dim.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-text-secondary">{dim.label}</span>
                    <span className="font-semibold text-text-primary">{dim.score} / 10</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-apple-fill overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent-blue"
                      style={{ width: `${Math.min(100, dim.score * 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Per-turn collapsible review */}
        {props.completedTurns.length > 0 && (
          <div className="apple-card divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            <div className="px-5 py-3.5">
              <h3 className="text-[14px] font-semibold text-text-primary">逐题回顾</h3>
            </div>
            {props.completedTurns.map((turn, idx) => {
              const expanded = expandedTurnId === turn.turn_id
              const scores = Object.values(turn.scorecard ?? {}).filter((v): v is number => typeof v === 'number')
              const avg = scores.length
                ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
                : null
              return (
                <div key={turn.turn_id} className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedTurnId(expanded ? null : turn.turn_id)}
                    className="w-full flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
                      )}
                      <span className="text-[13px] font-medium text-text-primary truncate">
                        Q{idx + 1} · {turn.phase_label} — {turn.question}
                      </span>
                    </div>
                    <span className="text-[12px] font-semibold text-accent-blue flex-shrink-0">
                      {avg != null ? `${avg} 分` : '已作答'}
                    </span>
                  </button>
                  {expanded && (
                    <div className="mt-3 pl-6 space-y-2 text-[13px]">
                      <div className="rounded-xl bg-apple-fill p-3">
                        <div className="text-[11px] font-medium text-text-secondary mb-1">你的回答</div>
                        <p className="text-text-primary whitespace-pre-wrap leading-relaxed">
                          {turn.transcript || '（无文字记录）'}
                        </p>
                      </div>
                      {turn.transition_line && (
                        <p className="text-[12px] text-text-secondary leading-relaxed">
                          点评：{turn.transition_line}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Full Markdown Report */}
        <div className="apple-card p-6">
          <div className="prose prose-sm max-w-none text-text-primary prose-headings:text-text-primary prose-strong:text-text-primary">
            <ReactMarkdown>{reportMarkdown || '正在整理本场表现与改进建议…'}</ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  )
}
