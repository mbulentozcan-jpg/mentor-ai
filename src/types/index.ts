export type MentorId =
  | 'council'
  | 'marcus'
  | 'naval'
  | 'munger'
  | 'dalio'
  | 'jung'
  | 'epictetus'
  | 'seneca'
  | 'musashi'
  | 'socrates'
  | 'frankl'

export interface Mentor {
  id: MentorId
  name: string
  title: string
  era: string
  description: string
  style: string
  avatar: string
  color: string
  systemPrompt: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  sessionId: string
}

export interface Session {
  id: string
  userId: string
  mentorId: MentorId
  title: string
  summary?: string
  mood?: number
  createdAt: string
  updatedAt: string
}

export interface Pattern {
  id: string
  userId: string
  type: 'sabotage' | 'growth' | 'blindspot' | 'strength' | 'recurring_theme'
  title: string
  description: string
  evidence: string[]
  frequency: number
  firstSeen: string
  lastSeen: string
  createdAt: string
}

export interface LifeArchitecture {
  userId: string
  antiVision: string
  vision: string
  oneYearGoal: string
  monthlyFocus: string
  dailyRules: string[]
  constraints: string[]
  updatedAt: string
}

export interface UserProfile {
  id: string
  email: string
  name: string
  activeMentorId: MentorId
  calibrationDone: boolean
  calibrationAnswers?: Record<string, string>
  totalSessions: number
  totalMessages: number
  joinedAt: string
}

export interface CalibrationQuestion {
  id: string
  question: string
  placeholder: string
}
