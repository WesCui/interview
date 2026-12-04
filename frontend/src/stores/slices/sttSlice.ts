import type { StateCreator } from 'zustand'
import type { RootState } from './rootState'
import type { ModelHealthStatus, TokenUsage } from './types'

export interface SttSliceState {
  sttLoaded: boolean
  sttLoading: boolean
  sttActiveProvider: string
  sttFallbackLoaded: boolean
  candidateSttLoaded: boolean
  candidateSttLoading: boolean
  candidateSttProvider: string
  modelHealth: Record<number, ModelHealthStatus>
  modelHealthDetail: Record<number, string>
  modelHealthLatency: Record<number, number>
  tokenUsage: TokenUsage
}

export interface SttSliceActions {
  setSttStatus: (loaded: boolean, loading: boolean, provider?: string) => void
  setCandidateSttStatus: (loaded: boolean, loading: boolean, provider?: string) => void
  setModelHealth: (index: number, status: ModelHealthStatus, detail?: string, latencyMs?: number) => void
  hydrateModelHealth: (snapshot?: {
    health?: Record<string | number, ModelHealthStatus>
    detail?: Record<string | number, string>
    latency?: Record<string | number, number>
  } | null) => void
  resetModelHealth: () => void
  setTokenUsage: (usage: TokenUsage) => void
}

export type SttSlice = SttSliceState & SttSliceActions

export const createSttSlice: StateCreator<RootState, [], [], SttSlice> = (set) => ({
  sttLoaded: true,
  sttLoading: false,
  sttActiveProvider: '',
  sttFallbackLoaded: false,
  candidateSttLoaded: false,
  candidateSttLoading: false,
  candidateSttProvider: '',
  modelHealth: {},
  modelHealthDetail: {},
  modelHealthLatency: {},
  tokenUsage: { prompt: 0, completion: 0, total: 0, byModel: {} },

  setSttStatus: (loaded, loading, provider) => set((s) => {
    if (provider === 'whisper-preload') {
      return { sttFallbackLoaded: loaded }
    }
    return {
      sttLoaded: loaded,
      sttLoading: loading,
      ...(provider != null ? { sttActiveProvider: provider } : {}),
    }
  }),
  setCandidateSttStatus: (loaded, loading, provider) => set((s) => ({
    candidateSttLoaded: loaded,
    candidateSttLoading: loading,
    ...(provider != null ? { candidateSttProvider: provider } : {}),
  })),
  setModelHealth: (index, status, detail, latencyMs) => set((s) => ({
    modelHealth: { ...s.modelHealth, [index]: status },
    ...(detail != null ? { modelHealthDetail: { ...s.modelHealthDetail, [index]: detail } } : {}),
    ...(latencyMs != null ? { modelHealthLatency: { ...s.modelHealthLatency, [index]: latencyMs } } : {}),
  })),
  hydrateModelHealth: (snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') return
    const nextHealth: Record<number, ModelHealthStatus> = {}
    const nextDetail: Record<number, string> = {}
    const nextLatency: Record<number, number> = {}
    for (const [k, v] of Object.entries(snapshot.health ?? {})) {
      const idx = Number(k)
      if (Number.isInteger(idx) && (v === 'checking' || v === 'ok' || v === 'error')) {
        nextHealth[idx] = v
      }
    }
    for (const [k, v] of Object.entries(snapshot.detail ?? {})) {
      const idx = Number(k)
      if (Number.isInteger(idx) && typeof v === 'string') {
        nextDetail[idx] = v
      }
    }
    for (const [k, v] of Object.entries(snapshot.latency ?? {})) {
      const idx = Number(k)
      if (Number.isInteger(idx) && typeof v === 'number') {
        nextLatency[idx] = v
      }
    }
    set({
      modelHealth: nextHealth,
      modelHealthDetail: nextDetail,
      modelHealthLatency: nextLatency,
    })
  },
  resetModelHealth: () => set({ modelHealth: {}, modelHealthDetail: {}, modelHealthLatency: {} }),
  setTokenUsage: (usage) =>
    set({
      tokenUsage: {
        prompt: usage.prompt,
        completion: usage.completion,
        total: usage.total,
        byModel: usage.byModel ?? {},
      },
    }),
})
