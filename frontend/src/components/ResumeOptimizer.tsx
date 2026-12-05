import { useEffect, useState } from 'react'
import { Check, Clipboard, Play, Sparkles, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { useShallow } from 'zustand/react/shallow'
import { api } from '@/lib/api'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'
import { ResumeMountPanel } from '@/components/resume/ResumeMount'
import { ResumeHistoryPanel } from '@/components/ResumeHistory'
import { Button, ProgressRing, SegmentedControl, TextArea } from '@/components/ui'

const JD_STORAGE_KEY = 'ia-resume-opt-jd-draft'

type ResumeTab = 'optimize' | 'manage'

interface SuggestionItem {
  id: string
  section: string
  original: string
  revised: string
  reason: string
}

interface StructuredResult {
  match_score: number
  hit_keywords: string[]
  missing_keywords: string[]
  suggestions: SuggestionItem[]
}

export default function ResumeOptimizer() {
  const {
    config,
    resumeOptStreaming,
    resumeOptResult,
    resumeOptLoading,
    setToastMessage,
  } = useInterviewStore(
    useShallow((s) => ({
      config: s.config,
      resumeOptStreaming: s.resumeOptStreaming,
      resumeOptResult: s.resumeOptResult,
      resumeOptLoading: s.resumeOptLoading,
      setToastMessage: s.setToastMessage,
    })),
  )

  const setAppMode = useUiPrefsStore((s) => s.setAppMode)
  const [tab, setTab] = useState<ResumeTab>('optimize')
  const [jd, setJd] = useState(() => {
    try {
      return localStorage.getItem(JD_STORAGE_KEY) ?? ''
    } catch {
      return ''
    }
  })
  const [analyzing, setAnalyzing] = useState(false)
  const [structured, setStructured] = useState<StructuredResult | null>(null)
  const [decisions, setDecisions] = useState<Record<string, 'accepted' | 'ignored'>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(JD_STORAGE_KEY, jd)
    } catch {
      /* ignore */
    }
  }, [jd])

  const hasResume = Boolean(config?.has_resume)
  const fallbackContent = resumeOptResult || resumeOptStreaming

  const handleAnalyze = async () => {
    if (!hasResume) {
      setToastMessage('请先在「我的简历」中上传简历')
      setTab('manage')
      return
    }
    if (!jd.trim()) {
      setError('请先粘贴目标岗位 JD')
      return
    }
    setAnalyzing(true)
    setError(null)
    setStructured(null)
    setDecisions({})
    try {
      const res = await api.resumeOptimizeStructured(jd.trim())
      if (res.ok && res.suggestions) {
        setStructured({
          match_score: res.match_score ?? 0,
          hit_keywords: res.hit_keywords ?? [],
          missing_keywords: res.missing_keywords ?? [],
          suggestions: res.suggestions,
        })
      } else {
        // Fallback to streaming markdown endpoint
        await api.resumeOptimize(jd.trim())
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '分析失败')
    } finally {
      setAnalyzing(false)
    }
  }

  const acceptedSuggestions = (structured?.suggestions ?? []).filter(
    (s) => decisions[s.id] === 'accepted',
  )

  const handleCopyAccepted = async () => {
    const text = acceptedSuggestions.length
      ? acceptedSuggestions.map((s) => `【${s.section}】\n${s.revised}`).join('\n\n')
      : (structured?.suggestions ?? []).map((s) => `【${s.section}】\n${s.revised}`).join('\n\n') || fallbackContent
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setToastMessage('已复制到剪贴板')
    } catch {
      setToastMessage('复制失败')
    }
  }

  const handlePracticeWithJd = () => {
    try {
      localStorage.setItem('ia-practice-jd-draft', jd.trim())
    } catch {
      /* ignore */
    }
    setAppMode('practice')
  }

  return (
    <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-6 md:px-6">
      <div className="mx-auto max-w-[880px] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-text-primary">简历</h1>
            <p className="text-[13px] text-text-secondary">
              {config?.resume_active_filename
                ? `当前使用：${config.resume_active_filename}`
                : '上传简历后即可对照目标 JD 逐条给出修改建议'}
            </p>
          </div>
          <SegmentedControl
            value={tab}
            onChange={setTab}
            ariaLabel="简历模块"
            options={[
              { value: 'optimize', label: '按 JD 优化' },
              { value: 'manage', label: '我的简历' },
            ]}
          />
        </div>

        {tab === 'manage' ? (
          <div className="space-y-4">
            <div className="apple-card p-5">
              <ResumeMountPanel
                title="当前简历"
                description="上传或切换个人简历，与实时辅助、模拟练习共用同一份材料。"
              />
            </div>
            <div className="apple-card p-5">
              <ResumeHistoryPanel />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="apple-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-text-primary">目标岗位 JD</span>
                {!hasResume && (
                  <button
                    type="button"
                    onClick={() => setTab('manage')}
                    className="text-[12px] text-accent-blue hover:underline"
                  >
                    尚未上传简历，去上传 →
                  </button>
                )}
              </div>
              <TextArea
                rows={4}
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="将招聘 JD 粘贴到这里..."
              />
              {error && <p className="text-[12px] text-accent-red">{error}</p>}
              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="filled"
                  loading={analyzing || resumeOptLoading}
                  disabled={!hasResume || !jd.trim()}
                  onClick={() => void handleAnalyze()}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  分析匹配度
                </Button>
                {jd.trim() && (
                  <Button variant="plain" size="sm" onClick={handlePracticeWithJd}>
                    <Play className="w-3.5 h-3.5" />
                    用这份 JD 去模拟练习 →
                  </Button>
                )}
              </div>
            </div>

            {structured && (
              <>
                <div className="apple-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-5">
                    <ProgressRing
                      value={structured.match_score}
                      size={80}
                      strokeWidth={7}
                      label={`${structured.match_score}%`}
                      sublabel="匹配度"
                    />
                    <div className="space-y-2">
                      {structured.hit_keywords.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-accent-green">已命中</span>
                          {structured.hit_keywords.map((kw) => (
                            <span
                              key={kw}
                              className="px-2 py-0.5 rounded-full bg-accent-green/12 text-accent-green text-[11px]"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                      {structured.missing_keywords.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-accent-amber">缺失</span>
                          {structured.missing_keywords.map((kw) => (
                            <span
                              key={kw}
                              className="px-2 py-0.5 rounded-full bg-accent-amber/12 text-accent-amber text-[11px]"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button variant="tinted" size="sm" onClick={() => void handleCopyAccepted()}>
                    <Clipboard className="w-3.5 h-3.5" />
                    {acceptedSuggestions.length ? `复制已采纳 (${acceptedSuggestions.length})` : '复制全部建议'}
                  </Button>
                </div>

                <div className="space-y-3">
                  {structured.suggestions.map((sug) => {
                    const state = decisions[sug.id]
                    return (
                      <div
                        key={sug.id}
                        className={`apple-card p-4 space-y-2.5 transition-opacity ${
                          state === 'ignored' ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-accent-blue">{sug.section}</span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant={state === 'ignored' ? 'tinted' : 'plain'}
                              size="sm"
                              onClick={() =>
                                setDecisions((prev) => ({
                                  ...prev,
                                  [sug.id]: prev[sug.id] === 'ignored' ? (undefined as any) : 'ignored',
                                }))
                              }
                            >
                              <X className="w-3.5 h-3.5" />
                              忽略
                            </Button>
                            <Button
                              variant={state === 'accepted' ? 'filled' : 'tinted'}
                              size="sm"
                              onClick={() =>
                                setDecisions((prev) => ({
                                  ...prev,
                                  [sug.id]: prev[sug.id] === 'accepted' ? (undefined as any) : 'accepted',
                                }))
                              }
                            >
                              <Check className="w-3.5 h-3.5" />
                              {state === 'accepted' ? '已采纳' : '采纳'}
                            </Button>
                          </div>
                        </div>

                        {sug.original && (
                          <div className="text-[12px] text-text-secondary">
                            <span className="font-medium">原文：</span>
                            {sug.original}
                          </div>
                        )}
                        <div className="rounded-xl bg-apple-fill p-3 text-[13px] text-text-primary leading-relaxed">
                          {sug.revised}
                        </div>
                        {sug.reason && (
                          <div className="text-[11px] text-text-muted">理由：{sug.reason}</div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}

            {!structured && fallbackContent && (
              <div className="apple-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-text-primary">优化建议</span>
                  <Button variant="tinted" size="sm" onClick={() => void handleCopyAccepted()}>
                    <Clipboard className="w-3.5 h-3.5" />
                    复制
                  </Button>
                </div>
                <div className="prose prose-sm max-w-none text-text-primary">
                  <ReactMarkdown>{fallbackContent}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
