import { useRef, useState } from 'react'
import { FileText, Sparkles, Upload } from 'lucide-react'
import { api } from '@/lib/api'
import { updateConfigAndRefresh } from '@/lib/configSync'
import {
  Button,
  ListGroup,
  ListRow,
  SegmentedControl,
  Switch,
  TextArea,
} from '@/components/ui'
import type { AppConfig } from '@/stores/configStore'

export type PracticeDifficulty = 'gentle' | 'standard' | 'pressure'
export type PracticeQuestionCount = 5 | 10 | 15

const FOCUS_CATEGORY_OPTIONS = [
  { id: 'project', label: '项目深挖' },
  { id: 'fundamentals', label: '基础知识' },
  { id: 'design', label: '系统设计' },
  { id: 'coding', label: '手撕代码' },
  { id: 'behavioral', label: '行为面' },
] as const

interface PracticeSetupScreenProps {
  config: AppConfig | null
  error: string | null
  handleGenerate: () => Promise<void>
  isPreparingView: boolean
  jdDraft: string
  setJdDraft: (v: string) => void
  loading: boolean
  difficulty: PracticeDifficulty
  setDifficulty: (d: PracticeDifficulty) => void
  questionCount: PracticeQuestionCount
  setQuestionCount: (c: PracticeQuestionCount) => void
  selectedCategories: string[]
  setSelectedCategories: (cats: string[]) => void
  instantFeedback: boolean
  setInstantFeedback: (v: boolean) => void
  focusTags: string[]
  onClearFocusTags: () => void
  onGoGrowth?: () => void
}

export function PracticeSetupScreen(props: PracticeSetupScreenProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleResumeUpload = async (file: File) => {
    setUploading(true)
    setUploadError(null)
    try {
      await api.uploadResume(file)
      await updateConfigAndRefresh({})
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : '简历上传失败')
    } finally {
      setUploading(false)
    }
  }

  const toggleCategory = (id: string) => {
    if (props.selectedCategories.includes(id)) {
      if (props.selectedCategories.length <= 1) return
      props.setSelectedCategories(props.selectedCategories.filter((c) => c !== id))
    } else {
      props.setSelectedCategories([...props.selectedCategories, id])
    }
  }

  const position = props.config?.position || '通用技术岗位'
  const resumeName = props.config?.resume_active_filename || (props.config?.has_resume ? '已上传简历' : '未上传简历')

  return (
    <div className="flex-1 overflow-y-auto bg-bg-primary px-4 py-8 md:px-6">
      <div className="mx-auto max-w-[640px] space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="text-[28px] font-bold tracking-tight text-text-primary">
            模拟练习
          </h1>
          <p className="text-[13px] text-text-secondary">
            纯文字提问，专注表达结构与技术深度
          </p>
        </div>

        {props.focusTags.length > 0 && (
          <div className="apple-card px-4 py-3 flex items-center justify-between gap-3 bg-accent-blue/8 border-accent-blue/25">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-accent-blue flex-shrink-0" />
              <span className="text-[13px] text-text-primary truncate">
                专项练习：将重点考察 <strong>{props.focusTags.join('、')}</strong>
              </span>
            </div>
            <Button variant="plain" size="sm" onClick={props.onClearFocusTags}>
              清除
            </Button>
          </div>
        )}

        <ListGroup title="面试设置">
          <ListRow
            title="目标岗位"
            subtitle="默认同步会场设置，可在顶部「会场」修改"
            trailing={
              <span className="text-[13px] font-medium text-text-secondary">
                {position}
              </span>
            }
          />
          <ListRow
            title="题量"
            trailing={
              <SegmentedControl
                role="radiogroup"
                ariaLabel="选择练习题量"
                value={String(props.questionCount) as '5' | '10' | '15'}
                onChange={(v) => props.setQuestionCount(Number(v) as PracticeQuestionCount)}
                options={[
                  { value: '5', label: '快速 5 题' },
                  { value: '10', label: '标准 10 题' },
                  { value: '15', label: '完整 15 题' },
                ]}
              />
            }
          />
          <ListRow
            title="面试官难度"
            trailing={
              <SegmentedControl
                role="radiogroup"
                ariaLabel="选择面试官难度"
                value={props.difficulty}
                onChange={props.setDifficulty}
                options={[
                  { value: 'gentle', label: '温和' },
                  { value: 'standard', label: '标准' },
                  { value: 'pressure', label: '压力' },
                ]}
              />
            }
          />
          <ListRow
            title="每题即时反馈"
            subtitle="关闭时与真实面试一致，结束后统一生成复盘"
            trailing={
              <Switch
                checked={props.instantFeedback}
                onChange={props.setInstantFeedback}
                ariaLabel="每题即时反馈"
              />
            }
          />
        </ListGroup>

        <ListGroup title="考察侧重">
          <div className="px-4 py-3 flex flex-wrap gap-2">
            {FOCUS_CATEGORY_OPTIONS.map((item) => {
              const active = props.selectedCategories.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCategory(item.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-accent-blue text-white'
                      : 'bg-apple-fill text-text-secondary hover:bg-apple-fill-hover hover:text-text-primary'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </ListGroup>

        <ListGroup title="简历与岗位描述（JD）">
          <ListRow
            leading={<FileText className="w-4 h-4 text-accent-blue" />}
            title={resumeName}
            subtitle={props.config?.has_resume ? '已用于个性化出题' : '上传简历后可针对项目深挖'}
            trailing={
              <>
                <input
                  ref={fileInputRef}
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
                  loading={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5" />
                  {props.config?.has_resume ? '更换' : '上传简历'}
                </Button>
              </>
            }
          />
          <div className="p-4">
            <label className="block text-[12px] font-medium text-text-secondary mb-2">
              目标岗位 JD（可选）
            </label>
            <TextArea
              rows={3}
              value={props.jdDraft}
              onChange={(e) => props.setJdDraft(e.target.value)}
              placeholder="粘贴目标岗位的职责和要求，题目会更贴合实战…"
            />
          </div>
        </ListGroup>

        {(props.error || uploadError) && (
          <div className="rounded-xl bg-accent-red/10 px-4 py-2.5 text-[13px] text-accent-red">
            {props.error || uploadError}
          </div>
        )}

        <div className="flex flex-col items-center gap-3 pt-1">
          <Button
            size="lg"
            pill
            loading={props.loading || props.isPreparingView}
            onClick={() => void props.handleGenerate()}
            className="w-full sm:w-[240px]"
          >
            {props.isPreparingView ? '正在生成题目…' : '开始练习'}
          </Button>
          {props.onGoGrowth && (
            <button
              type="button"
              onClick={props.onGoGrowth}
              className="text-[12px] text-accent-blue hover:underline"
            >
              或前往「成长」查看薄弱点，发起专项练习 →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
