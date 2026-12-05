import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InterviewPrepView from './InterviewPrepView'
import { useInterviewStore } from '@/stores/configStore'

const apiMock = vi.hoisted(() => ({
  start: vi.fn(),
  uploadResume: vi.fn(),
  preflightScenarios: vi.fn(),
  preflightRun: vi.fn(),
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
    apiMock.start.mockResolvedValue({ ok: true })
    apiMock.preflightScenarios.mockResolvedValue({
      scenarios: [{ id: 'demo', label: '标准问答题', question: '什么是 Redis？', recommended: true }],
    })
    apiMock.preflightRun.mockResolvedValue({ ok: true })

    useInterviewStore.setState({
      config: {
        models: [{ name: 'DeepSeek-Flash', supports_think: true, supports_vision: true, enabled: true }],
        active_model: 0,
        model_name: 'DeepSeek-Flash',
        api_key_set: true,
        position: '后端开发',
        stt_provider: 'doubao',
        assist_high_churn_short_answer: true,
        has_resume: false,
      } as any,
      devices: [
        { id: 20000, name: '扬声器 (系统音频)', channels: 2, is_loopback: true, host_api: 'WASAPI' },
      ],
      modelHealth: { 0: 'ok' },
      modelHealthLatency: { 0: 450 },
      sttLoaded: true,
      sttLoading: false,
      sttActiveProvider: 'doubao',
      toastMessage: null,
    })
  })

  it('renders ready checklist and starts interview with default loopback device', async () => {
    render(<InterviewPrepView />)

    expect(screen.getByText('准备好了')).toBeInTheDocument()
    expect(screen.getByText(/DeepSeek-Flash · 已连通/)).toBeInTheDocument()
    expect(screen.getByText(/扬声器 \(系统音频\)/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '开始面试' }))

    await waitFor(() => {
      expect(apiMock.start).toHaveBeenCalledWith(20000, null)
    })
  })

  it('switches answer style and persists config', async () => {
    render(<InterviewPrepView />)

    fireEvent.click(screen.getByRole('radio', { name: '详细展开' }))

    await waitFor(() => {
      expect(updateConfigMock).toHaveBeenCalledWith({ assist_high_churn_short_answer: false })
    })
  })

  it('runs sample preflight check when clicking self-test link', async () => {
    render(<InterviewPrepView />)

    fireEvent.click(screen.getByRole('button', { name: /先试一下：全链路自检/ }))

    await waitFor(() => {
      expect(apiMock.preflightScenarios).toHaveBeenCalled()
      expect(apiMock.preflightRun).toHaveBeenCalledWith('demo', 20000)
    })
  })
})
