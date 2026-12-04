import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  Loader2,
  Mic,
  RotateCcw,
  Settings2,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react'
import { api, getErrorMessage } from '@/lib/api'
import { updateConfigAndRefresh } from '@/lib/configSync'
import { useInterviewStore, type ModelFullInfo } from '@/stores/configStore'
import { WindowAppearanceControls } from './WindowAppearanceControls'

const SoundTest = lazy(() => import('./SoundTest'))

const KEEP_EXISTING_API_KEY = '__IA_KEEP_EXISTING_API_KEY__'

const DOUBAO_RESOURCE_PRESETS = [
  { id: 'volc.seedasr.sauc.duration', label: '2.0 小时版 (推荐)' },
  { id: 'volc.bigasr.sauc.duration', label: '1.0 小时版' },
] as const

export default function InterviewPrepView() {
  const config = useInterviewStore((s) => s.config)
  const options = useInterviewStore((s) => s.options)
  const devices = useInterviewStore((s) => s.devices)
  const modelHealth = useInterviewStore((s) => s.modelHealth)
  const modelHealthLatency = useInterviewStore((s) => s.modelHealthLatency)
  const modelHealthDetail = useInterviewStore((s) => s.modelHealthDetail)
  const sttLoaded = useInterviewStore((s) => s.sttLoaded)
  const sttLoading = useInterviewStore((s) => s.sttLoading)
  const sttActiveProvider = useInterviewStore((s) => s.sttActiveProvider)
  const openModelsDrawer = useInterviewStore((s) => s.openModelsDrawer)
  const openConfigDrawer = useInterviewStore((s) => s.openConfigDrawer)
  const setToastMessage = useInterviewStore((s) => s.setToastMessage)

  const activeIdx = config?.active_model ?? 0
  const activeSummary = config?.models?.[activeIdx]
  const activeHealth = modelHealth[activeIdx]
  const activeLatency = modelHealthLatency[activeIdx]
  const activeHealthDetail = modelHealthDetail[activeIdx]

  const [modelsFull, setModelsFull] = useState<ModelFullInfo[] | null>(null)
  const [modelEditing, setModelEditing] = useState(() => !(config?.api_key_set))
  const [modelForm, setModelForm] = useState({
    name: activeSummary?.name || 'deepseek-flash',
    api_base_url: 'https://api.deepseek.com',
    api_key: '',
    model: 'deepseek-flash',
    supports_vision: activeSummary?.supports_vision ?? true,
    supports_think: activeSummary?.supports_think ?? true,
  })
  const [savingModel, setSavingModel] = useState(false)
  const [modelFeedback, setModelFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const [sttEditing, setSttEditing] = useState(
    () => (config?.stt_provider ?? 'doubao') === 'doubao' && !(config?.doubao_stt_api_key),
  )
  const [sttForm, setSttForm] = useState({
    stt_provider: config?.stt_provider ?? 'doubao',
    doubao_stt_api_key: config?.doubao_stt_api_key ?? '',
    doubao_stt_resource_id: config?.doubao_stt_resource_id || 'volc.seedasr.sauc.duration',
    whisper_model: config?.whisper_model || 'base',
    whisper_language: config?.whisper_language || 'auto',
    generic_stt_api_base_url: config?.generic_stt_api_base_url ?? '',
    generic_stt_api_key: config?.generic_stt_api_key ?? '',
    generic_stt_model: config?.generic_stt_model ?? '',
  })
  const [savingStt, setSavingStt] = useState(false)
  const [sttFeedback, setSttFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [togglingCandidateMic, setTogglingCandidateMic] = useState(false)
  const [showSelfTest, setShowSelfTest] = useState(false)
  const [showAppearance, setShowAppearance] = useState(false)
  const [showPromptEditor, setShowPromptEditor] = useState(false)
  const [promptDraft, setPromptDraft] = useState('')
  const [promptDirty, setPromptDirty] = useState(false)
  const [savingPrompt, setSavingPrompt] = useState(false)
  const [promptFeedback, setPromptFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    if (!config) return
    if (!config.api_key_set) setModelEditing(true)
    if ((config.stt_provider ?? 'doubao') === 'doubao' && !config.doubao_stt_api_key) {
      setSttEditing(true)
    }
    setSttForm((prev) => ({
      ...prev,
      stt_provider: config.stt_provider ?? prev.stt_provider,
      doubao_stt_api_key: config.doubao_stt_api_key ?? prev.doubao_stt_api_key,
      doubao_stt_resource_id: config.doubao_stt_resource_id || prev.doubao_stt_resource_id,
      whisper_model: config.whisper_model || prev.whisper_model,
      whisper_language: config.whisper_language || prev.whisper_language,
      generic_stt_api_base_url: config.generic_stt_api_base_url ?? prev.generic_stt_api_base_url,
      generic_stt_api_key: config.generic_stt_api_key ?? prev.generic_stt_api_key,
      generic_stt_model: config.generic_stt_model ?? prev.generic_stt_model,
    }))
    if (!promptDirty) {
      const initialPrompt =
        (config.custom_system_prompt || '').trim() ||
        (config.default_system_prompt || '').trim()
      setPromptDraft(initialPrompt)
    }
  }, [config, promptDirty])

  const loadFullModel = useCallback(async () => {
    try {
      const res = await api.getModelsFull()
      const list = res.models ?? []
      setModelsFull(list)
      const current = list[activeIdx] ?? list[0]
      if (current) {
        setModelForm({
          name: current.name || 'deepseek-flash',
          api_base_url: current.api_base_url || 'https://api.deepseek.com',
          api_key: '',
          model: current.model || 'deepseek-flash',
          supports_vision: Boolean(current.supports_vision),
          supports_think: Boolean(current.supports_think),
        })
      }
    } catch {
      /* ignore */
    }
  }, [activeIdx])

  useEffect(() => {
    if (modelEditing) {
      void loadFullModel()
    }
  }, [modelEditing, loadFullModel])

  const handleSaveAndTestModel = async () => {
    setSavingModel(true)
    setModelFeedback(null)
    try {
      let baseList = modelsFull
      if (!baseList) {
        const res = await api.getModelsFull()
        baseList = res.models ?? []
      }
      const targetIdx = activeIdx >= 0 && activeIdx < baseList.length ? activeIdx : 0
      const updatedList = (baseList.length > 0 ? baseList : [{
        name: modelForm.name || 'deepseek-flash',
        api_base_url: modelForm.api_base_url || 'https://api.deepseek.com',
        api_key: modelForm.api_key,
        model: modelForm.model || 'deepseek-flash',
        supports_think: modelForm.supports_think,
        supports_vision: modelForm.supports_vision,
        enabled: true,
        think_enabled_params: {},
        think_disabled_params: {},
        has_key: false,
      }]).map((item, idx) => {
        const isTarget = idx === targetIdx
        const nextKey = isTarget
          ? (modelForm.api_key.trim() ? modelForm.api_key.trim() : item.has_key ? KEEP_EXISTING_API_KEY : '')
          : (item.has_key ? KEEP_EXISTING_API_KEY : item.api_key || '')
        return {
          name: (isTarget ? modelForm.name : item.name).trim() || (isTarget ? modelForm.model : item.model).trim() || 'deepseek-flash',
          api_base_url: (isTarget ? modelForm.api_base_url : item.api_base_url).trim() || 'https://api.deepseek.com',
          api_key: nextKey,
          model_original_index: idx,
          model: (isTarget ? modelForm.model : item.model).trim() || 'deepseek-flash',
          supports_think: isTarget ? modelForm.supports_think : item.supports_think,
          supports_vision: isTarget ? modelForm.supports_vision : item.supports_vision,
          enabled: isTarget ? true : item.enabled !== false,
          think_enabled_params: item.think_enabled_params ?? {},
          think_disabled_params: item.think_disabled_params ?? {},
        }
      })

      useInterviewStore.getState().resetModelHealth?.()
      await updateConfigAndRefresh({ models: updatedList, active_model: targetIdx })
      await loadFullModel()
      const probe = await api.probeModelCapabilities(targetIdx)
      if (probe.ok) {
        useInterviewStore.getState().setModelHealth(targetIdx, 'ok', '', probe.latency_ms ?? 0)
        const caps = [
          probe.supports_vision ? '支持识图' : null,
          probe.supports_think ? '支持思考' : null,
        ].filter(Boolean).join(' · ')
        setModelFeedback({
          ok: true,
          text: `连接成功 (${probe.latency_ms ?? 0}ms)${caps ? ` · ${caps}` : ''}`,
        })
        setToastMessage('大模型配置已保存并验证通过')
      } else {
        useInterviewStore.getState().setModelHealth(targetIdx, 'error', probe.detail || '连接测试未通过')
        setModelFeedback({ ok: false, text: probe.detail || '连接测试未通过，请检查 Key 或地址' })
      }
    } catch (e: unknown) {
      setModelFeedback({ ok: false, text: getErrorMessage(e, '保存失败') })
    } finally {
      setSavingModel(false)
    }
  }

  const handleSaveAndTestStt = async () => {
    setSavingStt(true)
    setSttFeedback(null)
    try {
      await updateConfigAndRefresh({
        stt_provider: sttForm.stt_provider,
        doubao_stt_api_key: sttForm.doubao_stt_api_key.trim(),
        doubao_stt_resource_id: sttForm.doubao_stt_resource_id.trim() || 'volc.seedasr.sauc.duration',
        whisper_model: sttForm.whisper_model,
        whisper_language: sttForm.whisper_language,
        generic_stt_api_base_url: sttForm.generic_stt_api_base_url.trim(),
        generic_stt_api_key: sttForm.generic_stt_api_key.trim(),
        generic_stt_model: sttForm.generic_stt_model.trim(),
      })
      if (sttForm.stt_provider === 'whisper') {
        setSttFeedback({ ok: true, text: `已切换为本地 Whisper (${sttForm.whisper_model})` })
      } else {
        const res = await api.sttTest()
        setSttFeedback({ ok: Boolean(res.ok), text: res.detail || (res.ok ? '语音服务连接成功' : '语音服务连接失败') })
      }
      setToastMessage('语音识别配置已保存')
    } catch (e: unknown) {
      setSttFeedback({ ok: false, text: getErrorMessage(e, '保存或测试失败') })
    } finally {
      setSavingStt(false)
    }
  }

  const handleToggleCandidateMic = async () => {
    if (togglingCandidateMic) return
    setTogglingCandidateMic(true)
    try {
      const next = !(config?.candidate_asr_enabled ?? false)
      await updateConfigAndRefresh({ candidate_asr_enabled: next })
      setToastMessage(next ? '已开启“我的麦克风”识别（下方可选择麦克风设备）' : '已关闭“我的麦克风”识别，仅内录会议音频')
    } catch (e: unknown) {
      setToastMessage(getErrorMessage(e, '切换失败'))
    } finally {
      setTogglingCandidateMic(false)
    }
  }

  const defaultSystemPrompt = (config?.default_system_prompt || '').trim()
  const hasCustomPrompt = Boolean(
    (config?.custom_system_prompt || '').trim() &&
    (config?.custom_system_prompt || '').trim() !== defaultSystemPrompt,
  )

  const handleSaveCustomPrompt = async () => {
    setSavingPrompt(true)
    setPromptFeedback(null)
    try {
      const trimmed = promptDraft.trim()
      const payloadValue = trimmed === defaultSystemPrompt ? '' : trimmed
      await updateConfigAndRefresh({ custom_system_prompt: payloadValue })
      setPromptDirty(false)
      setPromptFeedback({
        ok: true,
        text: payloadValue ? '已保存自定义大模型 Prompt，将在后续提问生效' : '已恢复并保存默认大模型 Prompt',
      })
      setToastMessage(payloadValue ? '自定义 Prompt 已保存' : '已使用系统默认 Prompt')
    } catch (e: unknown) {
      setPromptFeedback({ ok: false, text: getErrorMessage(e, '保存 Prompt 失败') })
    } finally {
      setSavingPrompt(false)
    }
  }

  const handleResetDefaultPrompt = async () => {
    setSavingPrompt(true)
    setPromptFeedback(null)
    try {
      await updateConfigAndRefresh({ custom_system_prompt: '' })
      setPromptDirty(false)
      setPromptDraft(defaultSystemPrompt)
      setPromptFeedback({ ok: true, text: '已恢复系统默认 Prompt' })
      setToastMessage('已恢复默认 Prompt')
    } catch (e: unknown) {
      setPromptFeedback({ ok: false, text: getErrorMessage(e, '重置失败') })
    } finally {
      setSavingPrompt(false)
    }
  }

  const loopbackDevices = devices.filter((d) => d.is_loopback)
  const defaultLoopback = loopbackDevices[0]
  const candidateMicEnabled = config?.candidate_asr_enabled ?? false
  const sttProviders = options?.stt_providers ?? ['whisper', 'doubao', 'generic']
  const currentSttLabel =
    sttForm.stt_provider === 'doubao'
      ? '豆包流式 ASR'
      : sttForm.stt_provider === 'generic'
        ? '通用 ASR'
        : `Whisper (${sttForm.whisper_model})`

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
      <div className="max-w-2xl mx-auto space-y-3.5">
        {/* 准备阶段标题 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div>
            <h2 className="text-sm font-semibold text-text-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-accent-blue" />
              面试准备阶段
            </h2>
            <p className="text-[11px] text-text-muted mt-0.5">
              可在此直接配置模型 API、语音识别与系统内录；点击下方「开始面试」即自动进入专注答题视图。
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                config?.api_key_set && activeHealth !== 'error'
                  ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                  : 'border-accent-amber/35 bg-accent-amber/10 text-accent-amber'
              }`}
            >
              {config?.api_key_set && activeHealth !== 'error' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <XCircle className="w-3 h-3" />
              )}
              {config?.api_key_set ? (activeSummary?.name || '模型就绪') : '待配模型'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                sttLoaded
                  ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                  : 'border-bg-hover bg-bg-tertiary/50 text-text-muted'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              {sttLoading ? 'STT 加载中' : currentSttLabel}
            </span>
          </div>
        </div>

        {/* 1. 大模型 API 快捷配置 */}
        <div className="rounded-xl border border-bg-hover/70 bg-bg-secondary/55 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-accent-blue/12 text-accent-blue flex items-center justify-center flex-shrink-0">
                <Brain className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
                  <span>1. 大模型 API 配置</span>
                  {activeLatency != null && activeHealth === 'ok' && (
                    <span className="text-[10px] font-mono text-accent-green font-normal">
                      {activeLatency}ms
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-text-muted truncate">
                  {config?.api_key_set
                    ? `当前优先：${activeSummary?.name || '已配置'}${activeSummary?.supports_vision ? ' · 支持识图' : ''}`
                    : '尚未配置 API Key，请展开填写 Base URL / Key / 模型名'}
                  {activeHealth === 'error' && activeHealthDetail ? ` · 异常: ${activeHealthDetail}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setModelEditing((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-bg-hover bg-bg-tertiary/60 hover:bg-bg-hover text-[11px] font-medium text-text-primary transition-colors"
              >
                {modelEditing ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                {modelEditing ? '收起' : '配置 API'}
              </button>
              <button
                type="button"
                onClick={openModelsDrawer}
                title="管理多模型并行队列"
                className="px-2 py-1 rounded-lg text-[11px] text-text-muted hover:text-accent-blue hover:bg-bg-tertiary/60 transition-colors"
              >
                多模型
              </button>
            </div>
          </div>

          {modelEditing && (
            <div className="pt-2 border-t border-bg-hover/50 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-text-muted">显示名称</span>
                  <input
                    type="text"
                    value={modelForm.name}
                    onChange={(e) => setModelForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="如 DeepSeek-Flash"
                    className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-text-muted">模型 ID</span>
                  <input
                    type="text"
                    value={modelForm.model}
                    onChange={(e) => setModelForm((f) => ({ ...f, model: e.target.value }))}
                    placeholder="如 deepseek-flash / gpt-4o"
                    className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-text-muted">API Base URL</span>
                  <input
                    type="text"
                    value={modelForm.api_base_url}
                    onChange={(e) => setModelForm((f) => ({ ...f, api_base_url: e.target.value }))}
                    placeholder="https://api.deepseek.com"
                    className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-text-muted">
                    API Key {config?.api_key_set ? '（留空保留现有密钥）' : ''}
                  </span>
                  <input
                    type="password"
                    value={modelForm.api_key}
                    onChange={(e) => setModelForm((f) => ({ ...f, api_key: e.target.value }))}
                    placeholder={config?.api_key_set ? '••••••••（已配置，如需更换请填写）' : 'sk-...'}
                    className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={modelForm.supports_vision}
                      onChange={(e) => setModelForm((f) => ({ ...f, supports_vision: e.target.checked }))}
                      className="rounded border-bg-hover bg-bg-tertiary text-accent-blue"
                    />
                    支持识图
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={modelForm.supports_think}
                      onChange={(e) => setModelForm((f) => ({ ...f, supports_think: e.target.checked }))}
                      className="rounded border-bg-hover bg-bg-tertiary text-accent-blue"
                    />
                    支持深度思考
                  </label>
                </div>
                <button
                  type="button"
                  disabled={savingModel}
                  onClick={() => void handleSaveAndTestModel()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-primary text-xs font-medium disabled:opacity-50"
                >
                  {savingModel && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  保存并测试连接
                </button>
              </div>
              {modelFeedback && (
                <div
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                    modelFeedback.ok
                      ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                      : 'border-accent-red/35 bg-accent-red/10 text-accent-red'
                  }`}
                >
                  {modelFeedback.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. 系统内录与语音识别配置 */}
        <div className="rounded-xl border border-bg-hover/70 bg-bg-secondary/55 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-accent-green/12 text-accent-green flex items-center justify-center flex-shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text-primary">2. 系统内录与语音识别</div>
                <p className="text-[11px] text-text-muted truncate">
                  {defaultLoopback
                    ? `支持戴耳机内录会议声音 · 当前系统音频：${defaultLoopback.name}`
                    : '请在下方「会议音频」中选择系统音频设备以抓取会议/耳机声音'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setSttEditing((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-bg-hover bg-bg-tertiary/60 hover:bg-bg-hover text-[11px] font-medium text-text-primary transition-colors"
              >
                {sttEditing ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                {sttEditing ? '收起' : '配置语音 API'}
              </button>
              <button
                type="button"
                onClick={openConfigDrawer}
                title="打开完整语音设置"
                className="px-2 py-1 rounded-lg text-[11px] text-text-muted hover:text-accent-blue hover:bg-bg-tertiary/60 transition-colors"
              >
                高级
              </button>
            </div>
          </div>

          {/* 我的麦克风（可选项，默认关闭） */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-bg-hover/50 bg-bg-tertiary/30 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Mic className={`w-3.5 h-3.5 flex-shrink-0 ${candidateMicEnabled ? 'text-accent-green' : 'text-text-muted'}`} />
              <div className="min-w-0">
                <div className="text-xs font-medium text-text-primary">
                  识别我的麦克风（可选 · 默认关闭）
                </div>
                <p className="text-[10px] text-text-muted">
                  默认仅内录系统/耳机声音听面试官提问；开启后才会额外记录你的口述用于追问上下文。
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={candidateMicEnabled}
              aria-label="切换识别我的麦克风"
              disabled={togglingCandidateMic}
              onClick={() => void handleToggleCandidateMic()}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex-shrink-0 ${
                candidateMicEnabled
                  ? 'border-accent-green/45 bg-accent-green/15 text-accent-green'
                  : 'border-bg-hover bg-bg-secondary text-text-muted hover:text-text-primary'
              }`}
            >
              {candidateMicEnabled ? '已开启' : '已关闭'}
            </button>
          </div>

          {sttEditing && (
            <div className="pt-2 border-t border-bg-hover/50 space-y-2.5">
              <div className="flex items-center gap-1.5">
                {sttProviders.map((provider) => {
                  const label = provider === 'doubao' ? '豆包云端 ASR' : provider === 'generic' ? '通用 ASR' : '本地 Whisper'
                  const active = sttForm.stt_provider === provider
                  return (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => {
                        setSttForm((f) => ({ ...f, stt_provider: provider }))
                        setSttFeedback(null)
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'border-accent-blue bg-accent-blue/10 text-accent-blue'
                          : 'border-bg-hover bg-bg-tertiary/40 text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              {sttForm.stt_provider === 'doubao' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-text-muted">豆包 API Key (UUID)</span>
                    <input
                      type="password"
                      value={sttForm.doubao_stt_api_key}
                      onChange={(e) => setSttForm((f) => ({ ...f, doubao_stt_api_key: e.target.value }))}
                      placeholder="填入火山引擎控制台 API Key"
                      className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-text-muted">Resource ID</span>
                    <select
                      value={
                        DOUBAO_RESOURCE_PRESETS.some((p) => p.id === sttForm.doubao_stt_resource_id)
                          ? sttForm.doubao_stt_resource_id
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setSttForm((f) => ({ ...f, doubao_stt_resource_id: e.target.value }))
                        }
                      }}
                      className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                    >
                      {DOUBAO_RESOURCE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} ({p.id})
                        </option>
                      ))}
                      {!DOUBAO_RESOURCE_PRESETS.some((p) => p.id === sttForm.doubao_stt_resource_id) && (
                        <option value="__custom__">{sttForm.doubao_stt_resource_id}</option>
                      )}
                    </select>
                  </label>
                </div>
              )}

              {sttForm.stt_provider === 'whisper' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-text-muted">Whisper 模型</span>
                    <select
                      value={sttForm.whisper_model}
                      onChange={(e) => setSttForm((f) => ({ ...f, whisper_model: e.target.value }))}
                      className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                    >
                      {(options?.whisper_models ?? ['tiny', 'base', 'small', 'medium', 'large-v3']).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-text-muted">识别语言</span>
                    <select
                      value={sttForm.whisper_language}
                      onChange={(e) => setSttForm((f) => ({ ...f, whisper_language: e.target.value }))}
                      className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent-blue"
                    >
                      <option value="auto">自动检测 (auto)</option>
                      <option value="zh">中文 (zh)</option>
                      <option value="en">English (en)</option>
                    </select>
                  </label>
                </div>
              )}

              {sttForm.stt_provider === 'generic' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={sttForm.generic_stt_api_base_url}
                    onChange={(e) => setSttForm((f) => ({ ...f, generic_stt_api_base_url: e.target.value }))}
                    placeholder="Base URL (https://.../v1)"
                    className="rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary"
                  />
                  <input
                    type="password"
                    value={sttForm.generic_stt_api_key}
                    onChange={(e) => setSttForm((f) => ({ ...f, generic_stt_api_key: e.target.value }))}
                    placeholder="API Key"
                    className="rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary"
                  />
                  <input
                    type="text"
                    value={sttForm.generic_stt_model}
                    onChange={(e) => setSttForm((f) => ({ ...f, generic_stt_model: e.target.value }))}
                    placeholder="Model (如 whisper-1)"
                    className="rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-1.5 text-xs text-text-primary"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingStt}
                  onClick={() => void handleSaveAndTestStt()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-primary text-xs font-medium disabled:opacity-50"
                >
                  {savingStt && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  保存并测试语音
                </button>
              </div>

              {sttFeedback && (
                <div
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                    sttFeedback.ok
                      ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                      : 'border-accent-red/35 bg-accent-red/10 text-accent-red'
                  }`}
                >
                  {sttFeedback.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. 自定义大模型 Prompt（折叠，默认展示系统默认提示词） */}
        <div className="rounded-xl border border-bg-hover/70 bg-bg-secondary/55 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPromptEditor((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-bg-tertiary/40 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-3.5 h-3.5 text-accent-blue flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text-primary flex items-center gap-2">
                  <span>3. 自定义大模型提示词 / Prompt（可选）</span>
                  <span
                    className={`text-[10px] font-normal px-1.5 py-0.5 rounded-full border ${
                      hasCustomPrompt
                        ? 'border-accent-blue/40 bg-accent-blue/10 text-accent-blue'
                        : 'border-bg-hover bg-bg-tertiary/60 text-text-muted'
                    }`}
                  >
                    {hasCustomPrompt ? '已自定义' : '系统默认'}
                  </span>
                </div>
                <p className="text-[11px] text-text-muted truncate">
                  初始内容与系统默认专业 Prompt 一致；可按个人需求修改角色设定、技术侧重或回答风格。
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-text-muted flex-shrink-0">
              <span>{showPromptEditor ? '收起' : '编辑 Prompt'}</span>
              {showPromptEditor ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </div>
          </button>
          {showPromptEditor && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-bg-hover/50 space-y-2.5">
              <p className="text-[11px] text-text-muted leading-relaxed">
                可直接在此修改或补充给大模型的系统指令（如特定岗位背景、回答语言偏好、重点突出经历等）。保留默认内容或点击「恢复默认」即使用内置标准 Prompt；已上传的简历内容会在提问时自动注入。
              </p>
              <textarea
                rows={9}
                aria-label="自定义大模型提示词输入框"
                value={promptDraft}
                onChange={(e) => {
                  setPromptDraft(e.target.value)
                  setPromptDirty(true)
                }}
                placeholder="输入发送给大模型的系统提示词（留空则使用系统默认 Prompt）"
                className="w-full rounded-lg border border-bg-hover bg-bg-tertiary/60 px-2.5 py-2 text-xs text-text-primary leading-relaxed font-mono focus:outline-none focus:border-accent-blue resize-y min-h-[160px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-text-muted">
                  当前字数：{promptDraft.length} 字{promptDirty ? ' · 未保存修改' : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingPrompt}
                    onClick={() => void handleResetDefaultPrompt()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-bg-hover bg-bg-tertiary/60 hover:bg-bg-hover text-xs text-text-secondary hover:text-text-primary disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    恢复默认
                  </button>
                  <button
                    type="button"
                    disabled={savingPrompt}
                    onClick={() => void handleSaveCustomPrompt()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-primary text-xs font-medium disabled:opacity-50"
                  >
                    {savingPrompt && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    保存 Prompt
                  </button>
                </div>
              </div>
              {promptFeedback && (
                <div
                  className={`text-[11px] px-2.5 py-1.5 rounded-lg border ${
                    promptFeedback.ok
                      ? 'border-accent-green/35 bg-accent-green/10 text-accent-green'
                      : 'border-accent-red/35 bg-accent-red/10 text-accent-red'
                  }`}
                >
                  {promptFeedback.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. 全链路自检（折叠） */}
        <div className="rounded-xl border border-bg-hover/70 bg-bg-secondary/45 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSelfTest((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-bg-tertiary/40 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-accent-amber" />
              <span className="text-xs font-semibold text-text-primary">4. 一键全链路自检（音频内录 → 语音识别 → 大模型）</span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-text-muted">
              <span>{showSelfTest ? '收起' : '展开检测'}</span>
              {showSelfTest ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </div>
          </button>
          {showSelfTest && (
            <div className="px-3.5 pb-3.5 pt-1 border-t border-bg-hover/40 flex justify-center">
              <Suspense fallback={<div className="text-xs text-text-muted py-4">加载链路检测中…</div>}>
                <SoundTest />
              </Suspense>
            </div>
          )}
        </div>

        {/* 5. 窗口置顶、穿透与半透明外观（折叠，保持准备页面简洁） */}
        <div className="rounded-xl border border-bg-hover/70 bg-bg-secondary/50 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowAppearance((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-bg-tertiary/40 transition-colors"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-text-primary">
                5. 窗口置顶、穿透与半透明外观（可选）
              </div>
              <p className="text-[11px] text-text-muted truncate">
                默认置顶 · Ctrl+Shift+T 切换置顶 · Ctrl+Shift+P 穿透 · Ctrl+Alt+↑/↓ 滚动答案 · Ctrl+Shift+R 重新生成
              </p>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-text-muted flex-shrink-0">
              <span>{showAppearance ? '收起' : '展开设置'}</span>
              {showAppearance ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </div>
          </button>
          {showAppearance && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-bg-hover/40">
              <WindowAppearanceControls compact />
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-text-muted pt-1">
          <Settings2 className="w-3.5 h-3.5" />
          <span>确认下方「会议音频」已选中你的耳机/系统音频后，点击「开始面试」即可开始。</span>
        </div>
      </div>
    </div>
  )
}
