import { useCallback, useEffect, useState } from 'react'
import { Bookmark, BookmarkCheck, ChevronDown, ChevronRight, Sparkles, Target, Trash2, TrendingUp } from 'lucide-react'
import { api } from '@/lib/api'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'
import {
  Button,
  EmptyState,
  ProgressRing,
  SegmentedControl,
} from '@/components/ui'

type GrowthTab = 'overview' | 'history' | 'mistakes'

interface OverviewData {
  overall_avg: number | null
  delta_7d: number | null
  total_count: number
  practice_count: number
  assist_count: number
  weak_tags: Array<{ tag: string; avg_score: number; count: number }>
  trend_series: Array<{ date: string; avg_score: number; count: number }>
  recommendation: string | null
}

interface HistoryRecord {
  id: number
  session_type: string
  question: string
  answer: string
  candidate_answer?: string
  score: number | null
  tags: string[]
  bookmarked?: boolean
  created_at: number
}

function TrendLineSvg({ series }: { series: Array<{ date: string; avg_score: number }> }) {
  if (series.length < 2) {
    return (
      <div className="h-[120px] flex items-center justify-center text-[12px] text-text-muted">
        再完成几场练习后即可生成能力变化趋势
      </div>
    )
  }

  const w = 520
  const h = 120
  const padX = 16
  const padY = 14
  const points = series.map((pt, idx) => {
    const x = padX + (idx / (series.length - 1)) * (w - padX * 2)
    const y = h - padY - (Math.max(0, Math.min(10, pt.avg_score)) / 10) * (h - padY * 2)
    return { x, y, ...pt }
  })
  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[120px] overflow-visible">
        <line x1={padX} y1={h - padY} x2={w - padX} y2={h - padY} stroke="currentColor" className="text-apple-fill" strokeWidth="1" />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-accent-blue"
          points={polyline}
        />
        {points.map((p) => (
          <circle
            key={p.date}
            cx={p.x}
            cy={p.y}
            r="3.5"
            className="fill-bg-secondary stroke-accent-blue"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-text-muted px-1">
        <span>{series[0]?.date}</span>
        <span>{series[series.length - 1]?.date}</span>
      </div>
    </div>
  )
}

export default function KnowledgeMap() {
  const setAppMode = useUiPrefsStore((s) => s.setAppMode)
  const setToastMessage = useInterviewStore((s) => s.setToastMessage)

  const [tab, setTab] = useState<GrowthTab>('overview')
  const [loading, setLoading] = useState(true)
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [records, setRecords] = useState<HistoryRecord[]>([])
  const [mistakes, setMistakes] = useState<HistoryRecord[]>([])
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [ov, hist, mis] = await Promise.all([
        api.growthOverview(),
        api.knowledgeHistory(1, 30),
        api.growthMistakes(50),
      ])
      setOverview(ov)
      setRecords(hist?.records ?? [])
      setMistakes(mis?.items ?? [])
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const startFocusedPractice = (tags: string[]) => {
    try {
      sessionStorage.setItem('ia_practice_focus_tags', JSON.stringify(tags))
    } catch {
      /* ignore */
    }
    setAppMode('practice')
  }

  const handleToggleMistake = async (record: HistoryRecord, nextVal: boolean) => {
    try {
      await api.growthToggleMistake(record.id, nextVal)
      setToastMessage(nextVal ? '已加入错题本' : '已移出错题本')
      void loadAll()
    } catch {
      setToastMessage('操作失败')
    }
  }

  const handleReset = async () => {
    if (!window.confirm('确定清空全部成长记录吗？清空后无法恢复。')) return
    try {
      await api.knowledgeReset()
      setToastMessage('已清空记录')
      void loadAll()
    } catch {
      setToastMessage('清空失败')
    }
  }

  const overallPct = overview?.overall_avg != null ? Math.round((overview.overall_avg / 10) * 100) : 0

  return (
    <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-6 md:px-6">
      <div className="mx-auto max-w-[880px] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-text-primary">成长</h1>
            <p className="text-[13px] text-text-secondary">
              聚焦薄弱环节与能力趋势，直接指导下一轮练习
            </p>
          </div>
          <div className="flex items-center gap-2">
            <SegmentedControl
              value={tab}
              onChange={setTab}
              ariaLabel="成长视图"
              options={[
                { value: 'overview', label: '概览' },
                { value: 'history', label: '记录', badge: records.length || undefined },
                { value: 'mistakes', label: '错题本', badge: mistakes.length || undefined },
              ]}
            />
            {records.length > 0 && (
              <Button variant="plain" size="sm" onClick={() => void handleReset()} title="清空记录">
                <Trash2 className="w-3.5 h-3.5 text-text-muted" />
              </Button>
            )}
          </div>
        </div>

        {loading && !overview ? (
          <div className="apple-card p-10 text-center text-[13px] text-text-secondary">
            正在整理你的成长数据…
          </div>
        ) : tab === 'overview' ? (
          overview && overview.total_count === 0 ? (
            <div className="apple-card">
              <EmptyState
                icon={<TrendingUp className="w-6 h-6 text-accent-blue" />}
                title="还没有练习或实战记录"
                description="完成一场模拟练习或实时面试后，这里会自动汇总你的薄弱知识点和进步趋势。"
                action={
                  <Button variant="filled" pill onClick={() => setAppMode('practice')}>
                    开始第一场练习
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Top summary */}
              <div className="apple-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-5">
                  <ProgressRing
                    value={overallPct}
                    size={84}
                    strokeWidth={7}
                    label={overview?.overall_avg != null ? `${overview.overall_avg}` : '—'}
                    sublabel="综合均分"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[18px] font-semibold text-text-primary">
                        累计完成 {overview?.total_count ?? 0} 道题目
                      </span>
                      {overview?.delta_7d != null && (
                        <span
                          className={`text-[12px] font-semibold px-2 py-0.5 rounded-full ${
                            overview.delta_7d >= 0
                              ? 'bg-accent-green/12 text-accent-green'
                              : 'bg-accent-amber/12 text-accent-amber'
                          }`}
                        >
                          {overview.delta_7d >= 0 ? `↑ +${overview.delta_7d}` : `↓ ${overview.delta_7d}`}（近 7 天）
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-text-secondary">
                      模拟练习 {overview?.practice_count ?? 0} 题 · 实时辅助 {overview?.assist_count ?? 0} 题
                    </p>
                  </div>
                </div>

                {overview?.recommendation && (
                  <div className="rounded-2xl bg-accent-blue/8 px-4 py-3 flex items-center gap-3 max-w-sm">
                    <Sparkles className="w-4 h-4 text-accent-blue flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-accent-blue">今日建议</div>
                      <div className="text-[12px] text-text-primary truncate">{overview.recommendation}</div>
                    </div>
                    {overview.weak_tags[0] && (
                      <Button
                        variant="filled"
                        size="sm"
                        onClick={() => startFocusedPractice([overview.weak_tags[0].tag])}
                      >
                        去练习
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {/* Weak tags */}
                <div className="apple-card p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-accent-blue" />
                    <h2 className="text-[15px] font-semibold text-text-primary">薄弱知识点 Top 5</h2>
                  </div>
                  {overview?.weak_tags.length ? (
                    <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                      {overview.weak_tags.map((item) => (
                        <div key={item.tag} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-text-primary truncate">
                              {item.tag}
                            </div>
                            <div className="text-[11px] text-text-secondary">
                              均分 {item.avg_score} / 10 · 练习 {item.count} 次
                            </div>
                          </div>
                          <Button
                            variant="tinted"
                            size="sm"
                            onClick={() => startFocusedPractice([item.tag])}
                          >
                            专项练习
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-text-muted py-6 text-center">
                      暂无评分薄弱点样本
                    </p>
                  )}
                </div>

                {/* Trend chart */}
                <div className="apple-card p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-accent-blue" />
                    <h2 className="text-[15px] font-semibold text-text-primary">近期得分趋势</h2>
                  </div>
                  <TrendLineSvg series={overview?.trend_series ?? []} />
                </div>
              </div>
            </div>
          )
        ) : tab === 'history' ? (
          records.length === 0 ? (
            <div className="apple-card">
              <EmptyState title="暂无问答记录" description="在实时辅助或模拟练习中作答后会自动沉淀到这里。" />
            </div>
          ) : (
            <div className="apple-card divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
              {records.map((rec) => {
                const expanded = expandedId === rec.id
                return (
                  <div key={rec.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : rec.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        {expanded ? (
                          <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
                        )}
                        <span className="text-[13px] font-medium text-text-primary truncate">
                          {rec.question}
                        </span>
                      </button>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {rec.score != null && (
                          <span className="text-[12px] font-semibold text-accent-blue">
                            {rec.score}/10
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleToggleMistake(rec, !rec.bookmarked)}
                          aria-label={rec.bookmarked ? '移出错题本' : '加入错题本'}
                          className="p-1.5 rounded-lg hover:bg-apple-fill text-text-muted hover:text-accent-blue"
                        >
                          {rec.bookmarked ? (
                            <BookmarkCheck className="w-4 h-4 text-accent-blue" />
                          ) : (
                            <Bookmark className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    {expanded && (
                      <div className="mt-3 pl-6 space-y-2 text-[12px]">
                        {rec.candidate_answer && (
                          <div className="rounded-xl bg-apple-fill p-3">
                            <div className="font-medium text-text-secondary mb-1">你的回答</div>
                            <p className="text-text-primary whitespace-pre-wrap">{rec.candidate_answer}</p>
                          </div>
                        )}
                        <div className="rounded-xl bg-apple-fill/60 p-3">
                          <div className="font-medium text-text-secondary mb-1">参考答案</div>
                          <p className="text-text-primary whitespace-pre-wrap">{rec.answer}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        ) : mistakes.length === 0 ? (
          <div className="apple-card">
            <EmptyState
              icon={<Bookmark className="w-6 h-6 text-accent-blue" />}
              title="错题本是空的"
              description="练习中低于 6 分的题目会自动收录，你也可以在「记录」中手动收藏。"
            />
          </div>
        ) : (
          <div className="apple-card divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            {mistakes.map((item) => (
              <div key={item.id} className="px-5 py-4 flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="text-[14px] font-medium text-text-primary">{item.question}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
                    {item.score != null && <span>得分 {item.score}/10</span>}
                    {item.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-full bg-apple-fill">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {item.tags[0] && (
                    <Button
                      variant="tinted"
                      size="sm"
                      onClick={() => startFocusedPractice(item.tags.slice(0, 2))}
                    >
                      重练专项
                    </Button>
                  )}
                  <Button
                    variant="plain"
                    size="sm"
                    onClick={() => void handleToggleMistake(item, false)}
                  >
                    移除
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
