import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Cpu, FileText, Mic, Play, Smartphone, Sparkles, Upload } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { api, getErrorMessage } from '@/lib/api'
import { updateConfigAndRefresh } from '@/lib/configSync'
import { useInterviewStore } from '@/stores/configStore'
import { useKbStore } from '@/stores/kbStore'
import { Button, ListGroup, ListRow, SegmentedControl, StatusDot, type StatusTone } from '@/components/ui'

export default function InterviewPrepView() {
  const {
    config,
    devices,
    modelHealth,
    modelHealthLatency,
    sttLoaded,
    sttLoading,
    sttActiveProvider,
    openModelsDrawer,
    openConfigDrawer,
    setToastMessage,
  } = useInterviewStore(
    useShallow((s) => ({
      config: s.config,
      devices: s.devices,
      modelHealth: s.modelHealth,
      modelHealthLatency: s.modelHealthLatency,
      sttLoaded: s.sttLoaded,
      sttLoading: s.sttLoading,
      sttActiveProvider: s.sttActiveProvider,
      openModelsDrawer: s.openModelsDrawer,
      openConfigDrawer: s.openConfigDrawer,
      setToastMessage: s.setToastMessage,
    })),
  )

  const kbStatus = useKbStore((s) => s.status)
  const setKbDrawerOpen = useKbStore((s) => s.setDrawerOpen)

  const [starting, setStarting] = useState(false)
  const [testingSample, setTestingSample] = useState(false)
  const [uploadingResume, setUploadingResume] = useState(false)
  const [answerStyle, setAnswerStyle] = useState<'concise' | 'detailed'>('concise')
  const [sampleResult, setSampleResult] = useState<string | null>(null)
  const resumeInputRef = useRef<HTMLInputElement>(null)

  const activeIdx = config?.active_model ?? 0
  const activeModel = config?.models?.[activeIdx]
  const activeHealth = modelHealth[activeIdx]
  const activeLatency = modelHealthLatency[activeIdx]

  const modelReady = Boolean(config?.models?.length && config?.api_key_set)
  const modelTone: StatusTone = !modelReady
    ? 'error'
    : activeHealth === 'error'
      ? 'error'
      : activeHealth === 'ok'
        ? 'ok'
        : 'warn'

  const modelSubtitle = !modelReady
    ? '未配置 API Key，点击前往填写'
    : activeHealth === 'ok'
      ? `${activeModel?.name ?? '模型'} · 已连通${activeLatency ? ` (${activeLatency}ms)` : ''}`
      : activeHealth === 'error'
        ? `${activeModel?.name ?? '模型'} · 连接失败，点击检查`
        : `${activeModel?.name ?? '模型'} · 待检测`

  const loopbackDevices = useMemo(() => devices.filter((d) => d.is_loopback), [devices])
  const defaultDevice = loopbackDevices[0] ?? devices[0] ?? null
  const audioTone: StatusTone = !defaultDevice ? 'warn' : sttLoaded ? 'ok' : sttLoading ? 'warn' : 'idle'
  const audioSubtitle = !defaultDevice
    ? '未检测到音频设备，点击选择'
    : `${defaultDevice.name} · ${
        sttLoaded
          ? sttActiveProvider === 'whisper'
            ? '本地 Whisper 就绪'
            : '语音识别就绪'
          : sttLoading
            ? '语音加载中…'
            : '首次开始时自动加载'
      }`

  const resumeTone: StatusTone = config?.has_resume ? 'ok' : 'idle'
  const resumeSubtitle = config?.has_resume
    ? config.resume_active_filename || '已上传简历，回答将结合简历内容'
    : '未上传（可选，上传后可针对项目举例子）'

  const kbDocsCount = kbStatus?.total_docs ?? 0
  const kbTone: StatusTone = kbDocsCount > 0 ? 'ok' : 'idle'
  const kbSubtitle = kbDocsCount > 0 ? `已索引 ${kbDocsCount} 份参考资料` : '未添加（可选，支持 PDF / DOCX / Markdown）'

  useEffect(() => {
    setAnswerStyle(config?.assist_high_churn_short_answer ? 'concise' : 'detailed')
  }, [config?.assist_high_churn_short_answer])

  const handleStyleChange = async (style: 'concise' | 'detailed') => {
    setAnswerStyle(style)
    try {
      await updateConfigAndRefresh({ assist_high_churn_short_answer: style === 'concise' })
    } catch {
      /* ignore */
    }
  }

  const handleStartInterview = async () => {
    if (!modelReady) {
      openModelsDrawer()
      return
    }
    setStarting(true)
    try {
      await api.start(defaultDevice?.id ?? null, null)
    } catch (err) {
      setToastMessage(getErrorMessage(err, '开始面试失败'))
    } finally {
      setStarting(false)
    }
  }

  const handleResumeUpload = async (file: File) => {
    setUploadingResume(true)
    try {
      await api.uploadResume(file)
      await updateConfigAndRefresh({})
      setToastMessage('简历已上传并解析')
    } catch (err) {
      setToastMessage(getErrorMessage(err, '简历上传失败'))
    } finally {
      setUploadingResume(false)
    }
  }

  const handleRunSample = async () => {
    setTestingSample(true)
    setSampleResult(null)
    try {
      const { scenarios } = await api.preflightScenarios()
      const picked = scenarios.find((s) => s.recommended) ?? scenarios[0]
      if (!picked) {
        setSampleResult('暂无可用自检场景')
        return
      }
      await api.preflightRun(picked.id, defaultDevice?.id ?? null)
      setSampleResult(`已触发「${picked.label}」全链路测试，请稍候查看结果`)
    } catch (err) {
      setSampleResult(getErrorMessage(err, '试跑失败'))
    } finally {
      setTestingSample(false)
    }
  }

  const allReady = modelReady && Boolean(defaultDevice)

  return (
    <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-8 md:px-6">
      <div className="mx-auto max-w-[560px] space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-[28px] font-bold tracking-tight text-text-primary">
            {allReady ? '准备好了' : '完成准备即可开始'}
          </h1>
          <p className="text-[13px] text-text-secondary">
            {allReady
              ? '系统会自动聆听面试官提问，并在右侧实时生成回答'
              : '请先确认模型与声音来源已就绪'}
          </p>
        </div>

        <ListGroup>
          <ListRow
            leading={<Cpu className="w-4 h-4 text-accent-blue" />}
            title="AI 模型"
            subtitle={modelSubtitle}
            trailing={<StatusDot tone={modelTone} />}
            chevron
            onClick={() => openModelsDrawer()}
          />
          <ListRow
            leading={<Mic className="w-4 h-4 text-accent-blue" />}
            title="声音来源"
            subtitle={audioSubtitle}
            trailing={<StatusDot tone={audioTone} />}
            chevron
            onClick={() => openConfigDrawer()}
          />
          <ListRow
            leading={<FileText className="w-4 h-4 text-accent-blue" />}
            title="个人简历"
            subtitle={resumeSubtitle}
            trailing={
              <div className="flex items-center gap-2">
                <StatusDot tone={resumeTone} />
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void handleResumeUpload(file)
                    e.target.value = ''
                  }}
                />
                <Button
                  variant="tinted"
                  size="sm"
                  loading={uploadingResume}
                  onClick={() => resumeInputRef.current?.click()}
                >
                  <Upload className="w-3 h-3" />
                  {config?.has_resume ? '更换' : '上传'}
                </Button>
              </div>
            }
          />
          <ListRow
            leading={<BookOpen className="w-4 h-4 text-accent-blue" />}
            title="参考资料"
            subtitle={kbSubtitle}
            trailing={<StatusDot tone={kbTone} />}
            chevron
            onClick={() => setKbDrawerOpen(true)}
          />
        </ListGroup>

        <ListGroup>
          <ListRow
            title="目标岗位"
            trailing={
              <span className="text-[13px] font-medium text-text-secondary">
                {config?.position || '通用技术岗位'}
              </span>
            }
          />
          <ListRow
            title="回答风格"
            trailing={
              <SegmentedControl
                role="radiogroup"
                ariaLabel="选择回答风格"
                value={answerStyle}
                onChange={(v) => void handleStyleChange(v)}
                options={[
                  { value: 'concise', label: '简洁要点' },
                  { value: 'detailed', label: '详细展开' },
                ]}
              />
            }
          />
        </ListGroup>

        {sampleResult && (
          <div className="rounded-xl bg-apple-fill px-4 py-2.5 text-[12px] text-text-secondary text-center">
            {sampleResult}
          </div>
        )}

        <div className="flex flex-col items-center gap-3 pt-1">
          <Button
            size="lg"
            pill
            loading={starting}
            onClick={() => void handleStartInterview()}
            className="w-full sm:w-[240px]"
          >
            <Play className="w-4 h-4" />
            开始面试
          </Button>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              disabled={testingSample}
              onClick={() => void handleRunSample()}
              className="inline-flex items-center gap-1.5 text-[12px] text-accent-blue hover:underline disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {testingSample ? '正在运行链路测试…' : '先试一下：全链路自检 →'}
            </button>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('open-dual-device-modal'))}
              className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary hover:text-accent-blue hover:underline"
            >
              <Smartphone className="w-3.5 h-3.5" />
              手机 / 双端隐身模式 →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
