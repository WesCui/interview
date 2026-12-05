import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'

import { PracticeActiveSessionView } from '@/components/practice/PracticeActiveSessionView'
import { PracticeDebriefView } from '@/components/practice/PracticeDebriefView'
import {
  PracticeSetupScreen,
  type PracticeDifficulty,
  type PracticeQuestionCount,
} from '@/components/practice/PracticeSetupScreen'
import { api } from '@/lib/api'
import { usePracticePersistentState } from '@/hooks/usePracticePersistentState'
import { usePracticeSessionActions } from '@/hooks/usePracticeSessionActions'
import { useInterviewStore } from '@/stores/configStore'
import { useUiPrefsStore } from '@/stores/uiPrefsStore'

function averageTurnScore(turns: Array<{ scorecard?: Record<string, number> }>) {
  const values = turns.flatMap((turn) => Object.values(turn.scorecard ?? {}))
  if (!values.length) return null
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
}

function getPhaseGuidance(category?: string) {
  switch (category) {
    case 'behavioral':
    case 'opening':
      return {
        title: '开场别铺太满',
        body: '先给身份定位，再给岗位动机，最后补 1 个代表项目。控制在 60-90 秒。',
      }
    case 'project':
      return {
        title: '项目题先讲 why',
        body: '先交代业务背景和目标，再讲你的决策、验证方式，以及重做时会怎么改。',
      }
    case 'fundamentals':
      return {
        title: '八股要带边界',
        body: '答原理时尽量加一条线上边界或排障经验，避免听起来只是背定义。',
      }
    case 'design':
      return {
        title: '设计题先主流程',
        body: '先把核心链路讲清，再补容量、稳定性和取舍，不要一上来铺大而全架构。',
      }
    case 'coding':
      return {
        title: '边写边解释',
        body: '先给主干实现，再补边界条件和复杂度思路。',
      }
    default:
      return {
        title: '结构化作答',
        body: '用「结论 → 过程 → 验证 → 结果」的节奏组织回答。',
      }
  }
}

function mergePracticeAnswerDraft(current: string, incoming?: string) {
  const next = incoming?.trim()
  if (!next) return current
  const existing = current.trim()
  if (!existing) return next
  if (existing.includes(next)) return current
  if (next.includes(existing)) return next
  return `${current} ${next}`
}

export default function PracticeMode() {
  const {
    config,
    devices,
    practiceStatus,
    practiceSession,
    practiceRecording,
    practiceAnswerDraft,
    practiceCodeDraft,
    practiceElapsedMs,
    sttLoaded,
    setPracticeAnswerDraft,
    setPracticeCodeDraft,
    setPracticeElapsedMs,
    setPracticeSession,
    resetPractice,
  } = useInterviewStore(
    useShallow((state) => ({
      config: state.config,
      devices: state.devices,
      practiceStatus: state.practiceStatus,
      practiceSession: state.practiceSession,
      practiceRecording: state.practiceRecording,
      practiceAnswerDraft: state.practiceAnswerDraft,
      practiceCodeDraft: state.practiceCodeDraft,
      practiceElapsedMs: state.practiceElapsedMs,
      sttLoaded: state.sttLoaded,
      setPracticeAnswerDraft: state.setPracticeAnswerDraft,
      setPracticeCodeDraft: state.setPracticeCodeDraft,
      setPracticeElapsedMs: state.setPracticeElapsedMs,
      setPracticeSession: state.setPracticeSession,
      resetPractice: state.resetPractice,
    })),
  )

  const setAppMode = useUiPrefsStore((s) => s.setAppMode)
  const [selectedMic, setSelectedMic] = useState<number | null>(null)
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>('standard')
  const [questionCount, setQuestionCount] = useState<PracticeQuestionCount>(10)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'project',
    'fundamentals',
    'design',
    'coding',
  ])
  const [instantFeedback, setInstantFeedback] = useState(false)
  const [focusTags, setFocusTags] = useState<string[]>(() => {
    try {
      const raw = sessionStorage.getItem('ia_practice_focus_tags')
      return raw ? (JSON.parse(raw) as string[]) : []
    } catch {
      return []
    }
  })

  const persistentState = usePracticePersistentState()
  const mics = useMemo(() => devices.filter((device) => !device.is_loopback), [devices])
  const currentTurn = practiceSession?.current_turn ?? null
  const phases = practiceSession?.blueprint?.phases ?? []
  const completedTurns = practiceSession?.turn_history ?? []
  const currentPhaseLabel = currentTurn?.phase_label ?? '模拟面试'
  const isReportStage = practiceStatus === 'debriefing' || practiceStatus === 'finished'
  const isIdle = practiceStatus === 'idle'
  const phaseGuidance = getPhaseGuidance(currentTurn?.category)

  const sessionActions = usePracticeSessionActions({
    api,
    currentTurn,
    interviewerStyle:
      difficulty === 'gentle'
        ? 'warm_supportive'
        : difficulty === 'pressure'
          ? 'bar_raiser'
          : 'calm_pressing',
    difficulty,
    questionCount,
    focusTags,
    jdDraft: persistentState.jdDraft,
    practiceAnswerDraft,
    practiceCodeDraft,
    practiceElapsedMs,
    setPracticeSession,
  })

  useEffect(() => {
    if (!sessionActions.startingPractice) return
    if (practiceSession?.current_turn || practiceStatus !== 'idle') {
      sessionActions.setStartingPractice(false)
    }
  }, [practiceSession?.current_turn, practiceStatus, sessionActions])

  useEffect(() => {
    if (mics.length === 0) {
      setSelectedMic(null)
      return
    }
    if (selectedMic != null && mics.some((device) => device.id === selectedMic)) return
    setSelectedMic(mics[0].id)
  }, [mics, selectedMic])

  // Elapsed timer while awaiting answer
  useEffect(() => {
    if (isIdle || isReportStage || !currentTurn) return
    const timer = window.setInterval(() => {
      setPracticeElapsedMs(useInterviewStore.getState().practiceElapsedMs + 1000)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isIdle, isReportStage, currentTurn, setPracticeElapsedMs])

  const startRecording = async () => {
    if (!sttLoaded) return
    if (selectedMic == null) {
      sessionActions.setError('请选择麦克风设备')
      return
    }
    try {
      await api.practiceRecord('start', selectedMic)
    } catch (err) {
      sessionActions.setError(err instanceof Error ? err.message : '启动录音失败')
    }
  }

  const handleReset = async () => {
    sessionActions.setError(null)
    resetPractice()
    try {
      await api.practiceReset()
    } catch {
      /* ignore */
    }
  }

  const handleRecordToggle = async () => {
    if (practiceRecording) {
      try {
        const result = await api.practiceRecord('stop')
        setPracticeAnswerDraft(
          mergePracticeAnswerDraft(useInterviewStore.getState().practiceAnswerDraft, result?.text),
        )
      } catch {
        /* ignore */
      }
      return
    }
    await startRecording()
  }

  const isPreparingView = sessionActions.startingPractice || practiceStatus === 'preparing'
  const averageScore = averageTurnScore(completedTurns)

  if (isIdle || isPreparingView) {
    return (
      <PracticeSetupScreen
        config={config}
        error={sessionActions.error}
        handleGenerate={sessionActions.handleGenerate}
        isPreparingView={isPreparingView}
        jdDraft={persistentState.jdDraft}
        setJdDraft={persistentState.setJdDraft}
        loading={sessionActions.loading}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        questionCount={questionCount}
        setQuestionCount={setQuestionCount}
        selectedCategories={selectedCategories}
        setSelectedCategories={setSelectedCategories}
        instantFeedback={instantFeedback}
        setInstantFeedback={setInstantFeedback}
        focusTags={focusTags}
        onClearFocusTags={() => {
          setFocusTags([])
          try {
            sessionStorage.removeItem('ia_practice_focus_tags')
          } catch {
            /* ignore */
          }
        }}
        onGoGrowth={() => setAppMode('knowledge')}
      />
    )
  }

  if (isReportStage) {
    return (
      <PracticeDebriefView
        averageScore={averageScore}
        completedTurns={completedTurns}
        handleReset={handleReset}
        practiceSession={practiceSession}
        practiceStatus={practiceStatus}
      />
    )
  }

  return (
    <PracticeActiveSessionView
      completedTurns={completedTurns}
      currentPhaseLabel={currentPhaseLabel}
      currentTurn={currentTurn!}
      error={sessionActions.error}
      handleFinish={sessionActions.handleFinish}
      handleRecordToggle={handleRecordToggle}
      handleReset={handleReset}
      handleSubmit={sessionActions.handleSubmit}
      instantFeedback={instantFeedback}
      loading={sessionActions.loading}
      mics={mics}
      phaseGuidance={phaseGuidance}
      phases={phases}
      practiceAnswerDraft={practiceAnswerDraft}
      practiceCodeDraft={practiceCodeDraft}
      practiceElapsedMs={practiceElapsedMs}
      practiceRecording={practiceRecording}
      selectedMic={selectedMic}
      setPracticeAnswerDraft={setPracticeAnswerDraft}
      setPracticeCodeDraft={setPracticeCodeDraft}
      setSelectedMic={setSelectedMic}
      sttLoaded={sttLoaded}
    />
  )
}
