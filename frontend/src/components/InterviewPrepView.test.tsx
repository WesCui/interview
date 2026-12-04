import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InterviewPrepView from './InterviewPrepView'
import { useInterviewStore } from '@/stores/configStore'

const apiMock = vi.hoisted(() => ({
  getModelsFull: vi.fn(),
  probeModelCapabilities: vi.fn(),
  checkSingleModelHealth: vi.fn(),
  sttTest: vi.fn(),
}))

const updateConfigMock = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api', () => ({
  api: apiMock,
  getErrorMessage: (err: unknown, fallback = '操作失败') =>
    err instanceof Error ? err.message : fallback,
}))

vi.mock('@/lib/configSync', () => ({
  updateConfigAndRefresh: updateConfigMock,
}))

describe('InterviewPrepView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    updateConfigMock.mockResolvedValue({ ok: true })
    apiMock.getModelsFull.mockResolvedValue({
      models: [
        {
          name: 'DeepSeek-Flash',
          api_base_url: 'https://api.deepseek.com',
          api_key: '',
          model: 'deepseek-flash',
          supports_think: true,
          supports_vision: true,
          enabled: true,
          has_key: true,
        },
      ],
    })
    apiMock.probeModelCapabilities.mockResolvedValue({
      ok: true,
      latency_ms: 420,
      supports_vision: true,
      supports_think: true,
      think_style: 'generic',
      think_params: {},
      think_disabled_params: {},
    })
    apiMock.checkSingleModelHealth.mockResolvedValue({ ok: true })
    apiMock.sttTest.mockResolvedValue({ ok: true, detail: '豆包 ASR 连接成功' })

    useInterviewStore.setState({
      config: {
        models: [{ name: 'DeepSeek-Flash', supports_think: true, supports_vision: true, enabled: true }],
        active_model: 0,
        model_name: 'DeepSeek-Flash',
        api_key_set: true,
        stt_provider: 'doubao',
        doubao_stt_api_key: 'fe3bb517-5130-45be-b9ef-64d515d732ac',
        doubao_stt_resource_id: 'volc.seedasr.sauc.duration',
        whisper_model: 'base',
        whisper_language: 'auto',
        candidate_asr_enabled: false,
        custom_system_prompt: '',
        default_system_prompt: '默认面试系统提示词内容（含专业深挖与ACM代码规则）',
      },
      options: {
        stt_providers: ['whisper', 'doubao', 'generic'],
        whisper_models: ['tiny', 'base', 'small'],
      },
      devices: [
        { id: 20000, name: '★ 扬声器 (Senary Audio) (系统音频)', channels: 2, is_loopback: true, host_api: 'WASAPI (soundcard)' },
      ],
      modelHealth: { 0: 'ok' },
      modelHealthLatency: { 0: 450 },
      modelHealthDetail: {},
      sttLoaded: true,
      sttLoading: false,
      sttActiveProvider: 'doubao',
      toastMessage: null,
    } as any)
  })

  it('shows loopback headset info and toggles optional candidate microphone', async () => {
    render(<InterviewPrepView />)

    expect(screen.getByText(/面试准备阶段/)).toBeInTheDocument()
    expect(screen.getByText(/支持戴耳机内录会议声音/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: '切换识别我的麦克风' })).toHaveAttribute('aria-checked', 'false')

    fireEvent.click(screen.getByRole('switch', { name: '切换识别我的麦克风' }))

    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith({ candidate_asr_enabled: true })
    })
  })

  it('allows inline model API editing and capability probing', async () => {
    render(<InterviewPrepView />)

    fireEvent.click(screen.getByRole('button', { name: /配置 API/ }))
    await waitFor(() => {
      expect(apiMock.getModelsFull).toHaveBeenCalled()
    })

    fireEvent.change(screen.getByPlaceholderText('如 deepseek-flash / gpt-4o'), {
      target: { value: 'deepseek-v4-pro' },
    })
    fireEvent.click(screen.getByRole('button', { name: '保存并测试连接' }))

    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith(expect.objectContaining({
        active_model: 0,
        models: [expect.objectContaining({ model: 'deepseek-v4-pro' })],
      }))
      expect(apiMock.probeModelCapabilities).toHaveBeenCalledWith(0)
    })
    expect(await screen.findByText(/连接成功 \(420ms\)/)).toBeInTheDocument()
  })

  it('allows inline STT configuration and testing', async () => {
    render(<InterviewPrepView />)

    fireEvent.click(screen.getByRole('button', { name: /配置语音 API/ }))
    fireEvent.click(screen.getByRole('button', { name: '保存并测试语音' }))

    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith(expect.objectContaining({
        stt_provider: 'doubao',
        doubao_stt_resource_id: 'volc.seedasr.sauc.duration',
      }))
      expect(apiMock.sttTest).toHaveBeenCalledTimes(1)
    })
    expect(await screen.findByText('豆包 ASR 连接成功')).toBeInTheDocument()
  })

  it('allows customizing LLM prompt initialized from default and resetting back', async () => {
    render(<InterviewPrepView />)

    fireEvent.click(screen.getByRole('button', { name: /自定义大模型提示词/ }))
    const textarea = await screen.findByPlaceholderText(/输入发送给大模型的系统提示词/)
    expect(textarea).toHaveValue('默认面试系统提示词内容（含专业深挖与ACM代码规则）')

    fireEvent.change(textarea, { target: { value: '重点结合具身智能强化学习论文作答' } })
    fireEvent.click(screen.getByRole('button', { name: '保存 Prompt' }))

    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith({
        custom_system_prompt: '重点结合具身智能强化学习论文作答',
      })
    })

    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }))
    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith({ custom_system_prompt: '' })
    })
  })
})
