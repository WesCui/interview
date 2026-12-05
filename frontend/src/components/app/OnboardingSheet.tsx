import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Cpu, FileText, Headphones, Mic, Upload } from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { updateConfigAndRefresh } from '@/lib/configSync'
import { useInterviewStore } from '@/stores/configStore'
import { Button, ListGroup, ListRow, Sheet, TextField } from '@/components/ui'

interface OnboardingSheetProps {
  open: boolean
  onClose: () => void
}

const PROVIDER_PRESETS = [
  {
    id: 'deepseek',
    name: 'DeepSeek（推荐）',
    desc: '性价比高、中文面试理解强',
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    keyUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'qwen',
    name: '通义千问',
    desc: '阿里云百炼 OpenAI 兼容接口',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    keyUrl: 'https://bailian.console.aliyun.com/',
  },
  {
    id: 'openai',
    name: 'OpenAI 兼容',
    desc: 'GPT-4o / 中转站接口',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'custom',
    name: '自定义',
    desc: '手动填写 Base URL 与模型 ID',
    baseUrl: '',
    model: '',
    keyUrl: '',
  },
] as const

export function OnboardingSheet({ open, onClose }: OnboardingSheetProps) {
  const config = useInterviewStore((s) => s.config)
  const devices = useInterviewStore((s) => s.devices)
  const setToastMessage = useInterviewStore((s) => s.setToastMessage)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [presetId, setPresetId] = useState<string>('deepseek')
  const [baseUrl, setBaseUrl] = useState<string>(PROVIDER_PRESETS[0].baseUrl)
  const [modelId, setModelId] = useState<string>(PROVIDER_PRESETS[0].model)
  const [apiKey, setApiKey] = useState<string>('')
  const [testingModel, setTestingModel] = useState(false)
  const [modelOk, setModelOk] = useState(false)
  const [modelMsg, setModelMsg] = useState<string | null>(null)

  const [audioSource, setAudioSource] = useState<'loopback' | 'mic'>('loopback')
  const [levelPct, setLevelPct] = useState(0)
  const [monitoring, setMonitoring] = useState(false)

  const [position, setPosition] = useState(config?.position || '后端开发')
  const [uploadingResume, setUploadingResume] = useState(false)
  const [resumeDone, setResumeDone] = useState(Boolean(config?.has_resume))
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loopbackDevices = useMemo(() => devices.filter((d) => d.is_loopback), [devices])
  const micDevices = useMemo(() => devices.filter((d) => !d.is_loopback), [devices])

  const activePreset = PROVIDER_PRESETS.find((p) => p.id === presetId) ?? PROVIDER_PRESETS[0]

  useEffect(() => {
    if (!open || step !== 2) {
      if (monitoring) {
        setMonitoring(false)
        void api.audioInputMonitorStop().catch(() => {})
      }
      return
    }
    const targetDevice = audioSource === 'loopback' ? loopbackDevices[0] : micDevices[0]
    if (!targetDevice) return

    let active = true
    setMonitoring(true)
    void api.audioInputMonitorStart(targetDevice.id).catch(() => {})
    const timer = window.setInterval(async () => {
      if (!active) return
      try {
        const res = await api.audioInputMonitorStatus()
        if (active) setLevelPct(Math.round(res.level_pct ?? 0))
      } catch {
        /* ignore */
      }
    }, 200)

    return () => {
      active = false
      window.clearInterval(timer)
      setMonitoring(false)
      void api.audioInputMonitorStop().catch(() => {})
    }
  }, [open, step, audioSource, loopbackDevices, micDevices, monitoring])

  const handleSelectPreset = (id: string) => {
    setPresetId(id)
    const p = PROVIDER_PRESETS.find((item) => item.id === id)
    if (p && p.id !== 'custom') {
      setBaseUrl(p.baseUrl)
      setModelId(p.model)
    }
    setModelOk(false)
    setModelMsg(null)
  }

  const handleTestAndSaveModel = async () => {
    if (!apiKey.trim() && !config?.api_key_set) {
      setModelMsg('请先粘贴 API Key')
      return
    }
    setTestingModel(true)
    setModelMsg(null)
    try {
      const full = await api.getModelsFull()
      const existing = full.models?.[0]
      const updated = {
        name: activePreset.id === 'custom' ? modelId || '自定义模型' : activePreset.name.replace('（推荐）', ''),
        api_base_url: baseUrl.trim(),
        api_key: apiKey.trim() || existing?.api_key || '',
        model: modelId.trim(),
        supports_think: existing?.supports_think ?? false,
        supports_vision: existing?.supports_vision ?? false,
        enabled: true,
      }
      const nextModels = full.models?.length ? [updated, ...full.models.slice(1)] : [updated]
      await updateConfigAndRefresh({ active_model: 0, models: nextModels })
      const probe = await api.probeModelCapabilities(0)
      if (probe.ok) {
        setModelOk(true)
        setModelMsg(`连接成功${probe.latency_ms ? ` · 延迟 ${probe.latency_ms}ms` : ''}`)
      } else {
        setModelOk(false)
        setModelMsg(probe.detail || '连接失败，请检查 API Key 或网络/代理')
      }
    } catch (err) {
      setModelOk(false)
      setModelMsg(getErrorMessage(err, '连接失败，请检查 API Key 与网络'))
    } finally {
      setTestingModel(false)
    }
  }

  const handleFinish = async () => {
    if (position.trim() && position.trim() !== config?.position) {
      await updateConfigAndRefresh({ position: position.trim() }).catch(() => {})
    }
    try {
      localStorage.setItem('ia_onboarding_dismissed', '1')
    } catch {
      /* ignore */
    }
    setToastMessage('配置完成，随时可以开始面试')
    onClose()
  }

  const handleSkipAll = () => {
    try {
      localStorage.setItem('ia_onboarding_dismissed', '1')
    } catch {
      /* ignore */
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={handleSkipAll}
      title={`欢迎使用 EchoNote（${step} / 3）`}
      subtitle="3 步完成基础配置，随时可以跳过并在设置中修改"
      widthClass="w-full max-w-[560px]"
      footer={
        <div className="flex items-center justify-between">
          <Button variant="plain" size="sm" onClick={handleSkipAll}>
            暂不配置
          </Button>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button variant="plain" size="sm" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                上一步
              </Button>
            )}
            {step < 3 ? (
              <Button variant="filled" size="sm" onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}>
                下一步
              </Button>
            ) : (
              <Button variant="filled" size="sm" onClick={() => void handleFinish()}>
                开始使用
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="p-6 space-y-5">
        {/* Stepper */}
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1 flex-1 rounded-full transition-colors ${
                idx <= step ? 'bg-accent-blue' : 'bg-apple-fill'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
              <Cpu className="w-4 h-4 text-accent-blue" />
              <span>第一步：连接 AI 模型</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {PROVIDER_PRESETS.map((p) => {
                const selected = p.id === presetId
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p.id)}
                    className={`rounded-2xl p-3 text-left border transition-all ${
                      selected
                        ? 'border-accent-blue bg-accent-blue/8'
                        : 'border-black/[0.06] dark:border-white/[0.08] bg-bg-secondary hover:bg-apple-fill/50'
                    }`}
                  >
                    <div className="text-[13px] font-semibold text-text-primary">{p.name}</div>
                    <div className="text-[11px] text-text-secondary mt-0.5">{p.desc}</div>
                  </button>
                )
              })}
            </div>

            {presetId === 'custom' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] text-text-secondary mb-1">Base URL</label>
                  <TextField
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-text-secondary mb-1">模型 ID</label>
                  <TextField
                    value={modelId}
                    onChange={(e) => setModelId(e.target.value)}
                    placeholder="例如 deepseek-chat"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-text-secondary">粘贴 API Key</label>
                {activePreset.keyUrl && (
                  <a
                    href={activePreset.keyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-accent-blue hover:underline"
                  >
                    去获取 Key →
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <TextField
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={config?.api_key_set ? '已保存（留空沿用当前 Key）' : 'sk-...'}
                />
                <Button variant="tinted" loading={testingModel} onClick={() => void handleTestAndSaveModel()}>
                  测试连接
                </Button>
              </div>
              {modelMsg && (
                <p className={`text-[12px] flex items-center gap-1.5 ${modelOk ? 'text-accent-green' : 'text-accent-red'}`}>
                  {modelOk && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {modelMsg}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
              <Headphones className="w-4 h-4 text-accent-blue" />
              <span>第二步：选择声音来源</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAudioSource('loopback')}
                className={`rounded-2xl p-4 text-left border transition-all ${
                  audioSource === 'loopback'
                    ? 'border-accent-blue bg-accent-blue/8'
                    : 'border-black/[0.06] dark:border-white/[0.08] bg-bg-secondary'
                }`}
              >
                <Headphones className="w-5 h-5 text-accent-blue mb-2" />
                <div className="text-[13px] font-semibold text-text-primary">线上面试</div>
                <div className="text-[11px] text-text-secondary mt-0.5">
                  直接采集电脑播放的会议声音（支持戴耳机）
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAudioSource('mic')}
                className={`rounded-2xl p-4 text-left border transition-all ${
                  audioSource === 'mic'
                    ? 'border-accent-blue bg-accent-blue/8'
                    : 'border-black/[0.06] dark:border-white/[0.08] bg-bg-secondary'
                }`}
              >
                <Mic className="w-5 h-5 text-accent-blue mb-2" />
                <div className="text-[13px] font-semibold text-text-primary">线下 / 手机外放</div>
                <div className="text-[11px] text-text-secondary mt-0.5">
                  通过本机麦克风收音识别
                </div>
              </button>
            </div>

            <div className="apple-card p-4 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-text-secondary">实时音量检测</span>
                <span className="font-mono text-text-primary">{levelPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-apple-fill overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent-green transition-[width] duration-150"
                  style={{ width: `${Math.max(4, Math.min(100, levelPct))}%` }}
                />
              </div>
              <p className="text-[11px] text-text-muted">
                当前设备：
                {audioSource === 'loopback'
                  ? loopbackDevices[0]?.name || '未检测到系统内录设备'
                  : micDevices[0]?.name || '未检测到麦克风'}
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
              <FileText className="w-4 h-4 text-accent-blue" />
              <span>第三步：上传简历与目标岗位（可选）</span>
            </div>

            <ListGroup>
              <ListRow
                title={resumeDone ? '简历已上传' : '上传个人简历'}
                subtitle="支持 PDF / DOCX / Markdown，回答与模拟练习会结合你的项目经历"
                trailing={
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.md"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        setUploadingResume(true)
                        try {
                          await api.uploadResume(file)
                          await updateConfigAndRefresh({})
                          setResumeDone(true)
                        } catch {
                          /* ignore */
                        } finally {
                          setUploadingResume(false)
                          e.target.value = ''
                        }
                      }}
                    />
                    <Button
                      variant="tinted"
                      size="sm"
                      loading={uploadingResume}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {resumeDone ? '更换' : '选择文件'}
                    </Button>
                  </>
                }
              />
            </ListGroup>

            <div>
              <label className="block text-[12px] font-medium text-text-secondary mb-1.5">
                目标岗位
              </label>
              <TextField
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="例如：后端开发 / 算法工程师 / 产品经理"
              />
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
