import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KnowledgeMap from './KnowledgeMap'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'

const apiMock = vi.hoisted(() => ({
  growthOverview: vi.fn(),
  knowledgeHistory: vi.fn(),
  growthMistakes: vi.fn(),
  growthToggleMistake: vi.fn(),
  knowledgeReset: vi.fn(),
}))

vi.mock('@/lib/api', () => ({ api: apiMock }))

describe('KnowledgeMap (Growth)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    useUiPrefsStore.setState({ appMode: 'knowledge' })
    useInterviewStore.setState({ setToastMessage: vi.fn() } as any)

    apiMock.growthOverview.mockResolvedValue({
      overall_avg: 7.4,
      delta_7d: 0.6,
      total_count: 12,
      practice_count: 8,
      assist_count: 4,
      weak_tags: [
        { tag: 'Redis 持久化', avg_score: 4.2, count: 3 },
        { tag: '分布式事务', avg_score: 5.1, count: 2 },
      ],
      trend_series: [
        { date: '12-01', avg_score: 6.5, count: 4 },
        { date: '12-05', avg_score: 7.4, count: 8 },
      ],
      recommendation: '建议优先练 3 道「Redis 持久化」，预计 10 分钟',
    })
    apiMock.knowledgeHistory.mockResolvedValue({
      total: 1,
      records: [
        {
          id: 1,
          session_type: 'practice',
          question: 'Redis RDB 和 AOF 区别？',
          answer: 'RDB 是快照，AOF 是追加日志。',
          candidate_answer: 'RDB 快照恢复快。',
          score: 5,
          tags: ['Redis 持久化'],
          bookmarked: false,
          created_at: 100,
        },
      ],
    })
    apiMock.growthMistakes.mockResolvedValue({
      items: [
        {
          id: 1,
          session_type: 'practice',
          question: 'Redis RDB 和 AOF 区别？',
          answer: 'RDB 是快照，AOF 是追加日志。',
          score: 5,
          tags: ['Redis 持久化'],
          bookmarked: true,
          created_at: 100,
        },
      ],
    })
  })

  it('renders growth overview with weak tags and recommendation', async () => {
    render(<KnowledgeMap />)

    await waitFor(() => expect(screen.getByText('7.4')).toBeInTheDocument())
    expect(screen.getByText(/累计完成 12 道题目/)).toBeInTheDocument()
    expect(screen.getByText('Redis 持久化')).toBeInTheDocument()
    expect(screen.getByText(/今日建议/)).toBeInTheDocument()
  })

  it('launches focused practice from a weak tag', async () => {
    render(<KnowledgeMap />)

    const btns = await screen.findAllByRole('button', { name: '专项练习' })
    fireEvent.click(btns[0])

    expect(JSON.parse(sessionStorage.getItem('ia_practice_focus_tags') || '[]')).toEqual(['Redis 持久化'])
    expect(useUiPrefsStore.getState().appMode).toBe('practice')
  })

  it('switches to history and mistakes tabs', async () => {
    render(<KnowledgeMap />)

    fireEvent.click(await screen.findByRole('tab', { name: /记录/ }))
    expect(screen.getByText('Redis RDB 和 AOF 区别？')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /错题本/ }))
    expect(screen.getByRole('button', { name: '重练专项' })).toBeInTheDocument()
  })
})
