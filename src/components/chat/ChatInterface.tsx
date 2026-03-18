'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { MENTORS } from '@/lib/mentors'
import { Mentor, Message } from '@/types'
import MentorSelector from '@/components/mentor/MentorSelector'
import CrossAnalyzeModal from '@/components/chat/CrossAnalyzeModal'
import VoiceInput from '@/components/chat/VoiceInput'
import { formatRelativeDate } from '@/lib/utils'
import Link from 'next/link'

interface Props {
  userId: string
  profile: Record<string, unknown> | null
  sessions: Array<{ id: string; mentor_id: string; title: string; updated_at: string }>
  lifeArch: Record<string, unknown> | null
  sessionCount?: number
}

export default function ChatInterface({ userId, profile, sessions: initialSessions, sessionCount = 0 }: Props) {
  const supabase = createClient()
  const activeMentorId = (profile?.active_mentor_id as string) || 'council'
  const [selectedMentor, setSelectedMentor] = useState<Mentor>(MENTORS[activeMentorId as keyof typeof MENTORS] || MENTORS.council)
  const [sessions, setSessions] = useState(initialSessions)
  const [liveSessionCount, setLiveSessionCount] = useState(sessionCount)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showMentorSelector, setShowMentorSelector] = useState(false)
  const [showCrossAnalyze, setShowCrossAnalyze] = useState(false)
  const [showSidebar, setShowSidebar] = useState(true)
  const [loadingSession, setLoadingSession] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 180) + 'px'
    }
  }, [input])

  const loadSession = useCallback(async (sessionId: string) => {
    setLoadingSession(true)
    const { data } = await supabase.from('messages').select('*').eq('session_id', sessionId).order('created_at', { ascending: true })
    if (data) setMessages(data as Message[])
    setCurrentSessionId(sessionId)
    setLoadingSession(false)
  }, [supabase])

  function newChat() {
    setCurrentSessionId(null)
    setMessages([])
    setInput('')
  }

  function speak(messageId: string, text: string) {
    if (speakingId === messageId) {
      window.speechSynthesis.cancel()
      setSpeakingId(null)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'tr-TR'
    utterance.rate = 0.95
    utterance.onend = () => setSpeakingId(null)
    utterance.onerror = () => setSpeakingId(null)
    setSpeakingId(messageId)
    window.speechSynthesis.speak(utterance)
  }

  async function streamResponse(url: string, body: object, placeholderId: string): Promise<{ sessionId?: string }> {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      throw Object.assign(new Error('API hatası'), { apiError: err })
    }
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let result: { sessionId?: string } = {}
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = decoder.decode(value)
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data: ')) continue
        try {
          const data = JSON.parse(line.slice(6))
          if (data.text) {
            setMessages(prev => prev.map(m => m.id === placeholderId ? { ...m, content: m.content + data.text } : m))
          }
          if (data.done && data.sessionId) result.sessionId = data.sessionId
        } catch { /* ignore */ }
      }
    }
    return result
  }

  async function sendMessage(content?: string) {
    const text = content || input.trim()
    if (!text || isLoading) return
    setInput('')
    setIsLoading(true)
    const placeholderId = 'typing-' + Date.now()
    setMessages(prev => [...prev,
      { id: Date.now().toString(), role: 'user', content: text, createdAt: new Date().toISOString(), sessionId: currentSessionId || '' },
      { id: placeholderId, role: 'assistant', content: '', createdAt: new Date().toISOString(), sessionId: currentSessionId || '' }
    ])
    try {
      const result = await streamResponse('/api/chat', { message: text, sessionId: currentSessionId, mentorId: selectedMentor.id }, placeholderId)
      setMessages(prev => prev.map(m => m.id === placeholderId ? { ...m, id: Date.now().toString() } : m))
      if (result.sessionId && result.sessionId !== currentSessionId) {
        setCurrentSessionId(result.sessionId)
        setLiveSessionCount(prev => prev + 1)
        const { data } = await supabase.from('sessions').select('id, mentor_id, title, created_at, updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(20)
        if (data) setSessions(data)
      }
    } catch (err: unknown) {
      const apiErr = (err as { apiError?: { error?: string; message?: string } }).apiError
      const errMsg = apiErr?.message || 'Bir hata oluştu.'
      setMessages(prev => prev.filter(m => m.id !== placeholderId).concat({
        id: Date.now().toString(), role: 'assistant', content: errMsg,
        createdAt: new Date().toISOString(), sessionId: currentSessionId || ''
      }))
    } finally {
      setIsLoading(false)
    }
  }

  async function handleMentorChange(mentor: Mentor) {
    setShowMentorSelector(false)
    await supabase.from('profiles').update({ active_mentor_id: mentor.id }).eq('id', userId)
    if (currentSessionId && messages.length >= 2) {
      setSelectedMentor(mentor)
      setIsLoading(true)
      const placeholderId = 'switch-' + Date.now()
      setMessages(prev => [...prev,
        { id: 'notice-' + Date.now(), role: 'assistant', content: `— ${mentor.avatar} ${mentor.name} devralıyor —`, createdAt: new Date().toISOString(), sessionId: currentSessionId },
        { id: placeholderId, role: 'assistant', content: '', createdAt: new Date().toISOString(), sessionId: currentSessionId }
      ])
      try {
        await streamResponse('/api/cross-analyze', { sessionId: currentSessionId, targetMentorId: mentor.id, mode: 'switch' }, placeholderId)
        setMessages(prev => prev.map(m => m.id === placeholderId ? { ...m, id: Date.now().toString() } : m))
      } catch {
        setMessages(prev => prev.filter(m => m.id !== placeholderId))
      } finally { setIsLoading(false) }
    } else {
      setSelectedMentor(mentor)
      newChat()
    }
  }

  async function handleCrossAnalyze(mentor: Mentor) {
    setShowCrossAnalyze(false)
    if (!currentSessionId || messages.length < 2) return
    setIsLoading(true)
    const placeholderId = 'cross-' + Date.now()
    setMessages(prev => [...prev,
      { id: 'notice-cross-' + Date.now(), role: 'assistant', content: `— ${mentor.avatar} ${mentor.name} perspektifinden —`, createdAt: new Date().toISOString(), sessionId: currentSessionId },
      { id: placeholderId, role: 'assistant', content: '', createdAt: new Date().toISOString(), sessionId: currentSessionId }
    ])
    try {
      await streamResponse('/api/cross-analyze', { sessionId: currentSessionId, targetMentorId: mentor.id, mode: 'analyze' }, placeholderId)
      setMessages(prev => prev.map(m => m.id === placeholderId ? { ...m, id: Date.now().toString() } : m))
    } catch {
      setMessages(prev => prev.filter(m => m.id !== placeholderId))
    } finally { setIsLoading(false) }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const userName = (profile?.name as string) || 'Kullanıcı'
  const hasConversation = !!(currentSessionId && messages.length >= 2)

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg)', overflow: 'hidden', position: 'relative' }}>

      {/* Ambient background glow */}
      <div style={{
        position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
        width: '600px', height: '300px',
        background: 'radial-gradient(ellipse at center, rgba(201,168,76,0.04) 0%, transparent 70%)',
        pointerEvents: 'none', zIndex: 0
      }} />

      {/* ── SIDEBAR ── */}
      <div style={{
        width: showSidebar ? '260px' : '0',
        minWidth: showSidebar ? '260px' : '0',
        overflow: 'hidden',
        transition: 'width 0.3s cubic-bezier(0.4,0,0.2,1), min-width 0.3s cubic-bezier(0.4,0,0.2,1)',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex', flexDirection: 'column',
        position: 'relative', zIndex: 1
      }}>
        {/* Logo */}
        <div style={{ padding: '1.375rem 1.125rem 1rem', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '1.125rem' }}>
            <div style={{
              width: '28px', height: '28px',
              background: 'linear-gradient(135deg, rgba(201,168,76,0.2), rgba(201,168,76,0.05))',
              border: '1px solid rgba(201,168,76,0.3)',
              borderRadius: '8px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.85rem'
            }}>◈</div>
            <span style={{ fontSize: '0.8rem', letterSpacing: '0.12em', color: 'var(--text)', fontFamily: 'sans-serif', fontWeight: '500' }}>MENTOR AI</span>
          </div>
          <button onClick={newChat} style={{
            width: '100%',
            background: 'transparent',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '0.575rem 0.875rem',
            color: 'var(--text-secondary)',
            fontSize: '0.82rem',
            cursor: 'pointer',
            fontFamily: 'sans-serif',
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            transition: 'all 0.2s'
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent-border)'; e.currentTarget.style.color = 'var(--accent)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}
          >
            <span style={{ fontSize: '1rem', lineHeight: 1 }}>+</span> Yeni Konuşma
          </button>
          {/* Session limit bar */}
          {!profile?.is_admin && (() => {
            const limit = (profile?.session_limit as number) || 30
            const pct = Math.min((liveSessionCount / limit) * 100, 100)
            const color = pct >= 100 ? '#e05555' : pct >= 80 ? '#f0a050' : 'var(--text-muted)'
            return (
              <div style={{ marginTop: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>Konuşmalar</span>
                  <span style={{ fontSize: '0.68rem', color, fontFamily: 'sans-serif' }}>{liveSessionCount} / {limit}</span>
                </div>
                <div style={{ height: '2px', background: 'var(--border)', borderRadius: '2px' }}>
                  <div style={{ width: `${pct}%`, height: '100%', borderRadius: '2px', background: pct >= 100 ? '#e05555' : pct >= 80 ? '#f0a050' : 'rgba(201,168,76,0.5)', transition: 'width 0.3s' }} />
                </div>
                {pct >= 100 && (
                  <p style={{ fontSize: '0.67rem', color: '#e05555', fontFamily: 'sans-serif', marginTop: '0.3rem', lineHeight: '1.4' }}>
                    Limit doldu. Yeni konuşma açılamaz.
                  </p>
                )}
              </div>
            )
          })()}
        </div>

        {/* Sessions */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0.625rem 0.625rem' }}>
          {sessions.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textAlign: 'center', padding: '2rem 1rem', fontFamily: 'sans-serif', lineHeight: '1.6' }}>
              Henüz konuşma yok.<br />Yeni bir konuşma başlat.
            </p>
          ) : sessions.map(s => {
            const isActive = currentSessionId === s.id
            return (
              <button key={s.id} onClick={() => loadSession(s.id)} style={{
                width: '100%', textAlign: 'left',
                background: isActive ? 'rgba(201,168,76,0.06)' : 'transparent',
                border: `1px solid ${isActive ? 'rgba(201,168,76,0.18)' : 'transparent'}`,
                borderRadius: '8px',
                padding: '0.6rem 0.75rem',
                marginBottom: '0.2rem',
                cursor: 'pointer',
                transition: 'all 0.15s'
              }}
                onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'var(--border-subtle)' } }}
                onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent' } }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                  <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>{MENTORS[s.mentor_id as keyof typeof MENTORS]?.avatar || '◈'}</span>
                  <span style={{ fontSize: '0.8rem', color: isActive ? 'var(--text)' : 'var(--text-secondary)', fontFamily: 'sans-serif', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{s.title}</span>
                </div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontFamily: 'sans-serif', paddingLeft: '1.25rem' }}>{formatRelativeDate(s.updated_at)}</span>
              </button>
            )
          })}
        </div>

        {/* Footer nav */}
        <div style={{ padding: '0.75rem 0.625rem', borderTop: '1px solid var(--border-subtle)' }}>
          {[
            { href: '/life-architecture', icon: '🏛️', label: 'Yaşam Mimarisi' },
            { href: '/patterns', icon: '◎', label: 'Kalıplarım' },
            { href: '/settings', icon: '⚙', label: 'Ayarlar' },
            ...(profile?.is_admin ? [{ href: '/admin', icon: '◈', label: 'Admin Paneli' }] : []),
          ].map(item => (
            <Link key={item.href} href={item.href} style={{ textDecoration: 'none', display: 'block' }}>
              <div style={{
                padding: '0.5rem 0.75rem', borderRadius: '7px',
                color: 'var(--text-muted)', fontSize: '0.8rem',
                fontFamily: 'sans-serif', cursor: 'pointer',
                marginBottom: '0.15rem', transition: 'all 0.15s',
                display: 'flex', alignItems: 'center', gap: '0.6rem'
              }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.04)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)' }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)' }}
              >
                <span>{item.icon}</span>{item.label}
              </div>
            </Link>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0.75rem', marginTop: '0.25rem' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'sans-serif', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{userName}</span>
            <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.72rem', fontFamily: 'sans-serif', transition: 'color 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.color = '#e05555')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}>
              çıkış
            </button>
          </div>
        </div>
      </div>

      {/* ── MAIN ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative', zIndex: 1 }}>

        {/* Header */}
        <div style={{
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex', alignItems: 'center', gap: '0.875rem',
          background: 'rgba(7, 7, 14, 0.8)',
          backdropFilter: 'blur(12px)',
          position: 'relative', zIndex: 10
        }}>
          <button onClick={() => setShowSidebar(!showSidebar)} style={{
            background: 'none', border: 'none', color: 'var(--text-muted)',
            cursor: 'pointer', padding: '0.375rem', borderRadius: '6px',
            transition: 'color 0.15s', lineHeight: 1
          }}
            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-secondary)'}
            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <rect x="1" y="3" width="14" height="1.5" rx="0.75" /><rect x="1" y="7.25" width="14" height="1.5" rx="0.75" /><rect x="1" y="11.5" width="14" height="1.5" rx="0.75" />
            </svg>
          </button>

          {/* Mentor Badge */}
          <button onClick={() => setShowMentorSelector(true)} style={{
            display: 'flex', alignItems: 'center', gap: '0.625rem',
            background: 'var(--accent-glow)',
            border: '1px solid var(--accent-border)',
            borderRadius: '10px',
            padding: '0.45rem 0.875rem 0.45rem 0.625rem',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(201,168,76,0.2)'; e.currentTarget.style.borderColor = 'rgba(201,168,76,0.4)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--accent-glow)'; e.currentTarget.style.borderColor = 'var(--accent-border)' }}
          >
            <div style={{
              width: '30px', height: '30px', borderRadius: '50%',
              background: 'rgba(201,168,76,0.1)',
              border: '1px solid rgba(201,168,76,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.9rem'
            }}>{selectedMentor.avatar}</div>
            <div>
              <div style={{ fontSize: '0.82rem', color: 'var(--accent)', fontFamily: 'sans-serif', fontWeight: '500', lineHeight: 1.2 }}>{selectedMentor.name}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontFamily: 'sans-serif', lineHeight: 1.2 }}>{selectedMentor.title}</div>
            </div>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="var(--text-muted)" style={{ marginLeft: '0.125rem' }}>
              <path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {/* Cross Analyze */}
          {hasConversation && (
            <button onClick={() => setShowCrossAnalyze(true)} style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'rgba(130, 80, 220, 0.08)',
              border: '1px solid rgba(130, 80, 220, 0.2)',
              borderRadius: '10px',
              padding: '0.45rem 0.75rem',
              cursor: 'pointer',
              color: 'rgba(160, 110, 240, 0.9)',
              fontSize: '0.75rem',
              fontFamily: 'sans-serif',
              transition: 'all 0.2s'
            }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(130,80,220,0.15)'; e.currentTarget.style.borderColor = 'rgba(130,80,220,0.35)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(130,80,220,0.08)'; e.currentTarget.style.borderColor = 'rgba(130,80,220,0.2)' }}
            >
              <span style={{ fontSize: '0.85rem' }}>⇄</span> Başka Gözden
            </button>
          )}
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '2rem 1.25rem 1rem' }}>
          {loadingSession ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontFamily: 'sans-serif', fontSize: '0.85rem', marginTop: '5rem' }}>
              <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginBottom: '0.75rem' }}>
                <div className="thinking-dot" /><div className="thinking-dot" /><div className="thinking-dot" />
              </div>
              Yükleniyor
            </div>
          ) : messages.length === 0 ? (
            <WelcomeScreen mentor={selectedMentor} userName={userName} onSend={sendMessage} />
          ) : (
            <div style={{ maxWidth: '700px', margin: '0 auto' }}>
              {messages.map(msg => <MessageBubble key={msg.id} message={msg} mentor={selectedMentor} speakingId={speakingId} onSpeak={speak} />)}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <div style={{ padding: '0.875rem 1.25rem 1.375rem', background: 'transparent' }}>
          <div style={{ maxWidth: '700px', margin: '0 auto' }}>
            <div style={{
              background: 'var(--surface)',
              border: `1px solid ${inputFocused ? 'rgba(201,168,76,0.35)' : 'var(--border)'}`,
              borderRadius: '14px',
              padding: '0.75rem 0.75rem 0.75rem 1rem',
              display: 'flex', gap: '0.625rem', alignItems: 'flex-end',
              transition: 'border-color 0.2s, box-shadow 0.2s',
              boxShadow: inputFocused ? '0 0 0 3px rgba(201,168,76,0.06), 0 4px 24px rgba(0,0,0,0.3)' : '0 2px 16px rgba(0,0,0,0.2)'
            }}>
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                placeholder={`${selectedMentor.name}'e yaz...`}
                rows={1}
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  color: 'var(--text)', fontSize: '0.9rem',
                  fontFamily: 'Georgia, serif',
                  resize: 'none', lineHeight: '1.6', overflowY: 'hidden',
                  paddingTop: '0.1rem'
                }}
              />
              <div style={{ display: 'flex', gap: '0.375rem', alignItems: 'flex-end', paddingBottom: '0.05rem' }}>
                <VoiceInput onTranscript={text => setInput(prev => prev + (prev ? ' ' : '') + text)} />
                <button
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || isLoading}
                  style={{
                    background: (!input.trim() || isLoading)
                      ? 'var(--surface-raised)'
                      : 'linear-gradient(135deg, #c9a84c 0%, #e0bc6a 100%)',
                    border: 'none', borderRadius: '9px',
                    padding: '0.5rem 1rem',
                    color: (!input.trim() || isLoading) ? 'var(--text-muted)' : '#0a0a0f',
                    cursor: (!input.trim() || isLoading) ? 'not-allowed' : 'pointer',
                    fontSize: '0.82rem', fontFamily: 'sans-serif', fontWeight: '600',
                    transition: 'all 0.2s',
                    letterSpacing: '0.03em',
                    boxShadow: (!input.trim() || isLoading) ? 'none' : '0 2px 12px rgba(201,168,76,0.3)'
                  }}
                >
                  Gönder
                </button>
              </div>
            </div>
            <p style={{ fontSize: '0.67rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: '0.5rem', fontFamily: 'sans-serif', letterSpacing: '0.02em' }}>
              Enter · gönder &nbsp;·&nbsp; Shift+Enter · yeni satır &nbsp;·&nbsp; 🎤 · sesli giriş
            </p>
          </div>
        </div>
      </div>

      {showMentorSelector && (
        <MentorSelector currentMentor={selectedMentor} onSelect={handleMentorChange} onClose={() => setShowMentorSelector(false)} showContextNote={hasConversation} />
      )}
      {showCrossAnalyze && currentSessionId && (
        <CrossAnalyzeModal currentMentor={selectedMentor} onAnalyze={handleCrossAnalyze} onClose={() => setShowCrossAnalyze(false)} />
      )}
    </div>
  )
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
function MessageBubble({ message, mentor, speakingId, onSpeak }: {
  message: Message
  mentor: Mentor
  speakingId: string | null
  onSpeak: (messageId: string, text: string) => void
}) {
  const isUser = message.role === 'user'
  const isNotice = message.content.startsWith('—') && message.content.endsWith('—')
  const isTyping = message.content === '' && message.role === 'assistant'
  const isSpeaking = speakingId === message.id

  if (isNotice) {
    return (
      <div className="animate-fade-in" style={{
        textAlign: 'center', margin: '1.5rem 0 1rem',
        display: 'flex', alignItems: 'center', gap: '0.75rem'
      }}>
        <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontFamily: 'sans-serif', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{message.content}</span>
        <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
      </div>
    )
  }

  return (
    <div className="animate-fade-in" style={{
      marginBottom: '1.5rem',
      display: 'flex',
      flexDirection: isUser ? 'row-reverse' : 'row',
      gap: '0.75rem',
      alignItems: 'flex-start'
    }}>
      {/* Avatar */}
      <div style={{
        width: '34px', height: '34px', borderRadius: '50%', flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '0.9rem',
        background: isUser
          ? 'linear-gradient(135deg, rgba(30,50,100,0.8), rgba(20,35,80,0.6))'
          : `linear-gradient(135deg, rgba(201,168,76,0.12), rgba(201,168,76,0.04))`,
        border: isUser ? '1px solid rgba(60,90,160,0.4)' : '1px solid rgba(201,168,76,0.2)',
        boxShadow: isUser ? 'none' : '0 0 12px rgba(201,168,76,0.08)'
      }}>
        {isUser ? <span style={{ fontSize: '0.75rem', color: 'rgba(180,200,255,0.8)' }}>◉</span> : mentor.avatar}
      </div>

      {/* Bubble */}
      <div style={{ maxWidth: '78%', display: 'flex', flexDirection: 'column', gap: '0.375rem', alignItems: isUser ? 'flex-end' : 'flex-start' }}>
        <div style={{
          background: isUser
            ? 'linear-gradient(135deg, rgba(22, 38, 82, 0.5), rgba(18,30,68,0.4))'
            : 'var(--surface)',
          border: `1px solid ${isUser ? 'rgba(50,80,160,0.3)' : 'var(--border)'}`,
          borderRadius: isUser ? '14px 4px 14px 14px' : '4px 14px 14px 14px',
          padding: '0.9rem 1.1rem',
          boxShadow: isUser ? 'none' : '0 2px 16px rgba(0,0,0,0.15)'
        }}>
          {isTyping ? (
            <div style={{ display: 'flex', gap: '5px', alignItems: 'center', padding: '0.2rem 0' }}>
              <div className="thinking-dot" /><div className="thinking-dot" /><div className="thinking-dot" />
            </div>
          ) : (
            <div style={{
              color: 'var(--text)', fontSize: '0.9rem',
              lineHeight: '1.75', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              fontFamily: isUser ? 'sans-serif' : 'Georgia, serif'
            }}>
              {message.content}
            </div>
          )}
        </div>
        {/* TTS button — only for non-empty assistant messages */}
        {!isUser && !isTyping && message.content && (
          <button
            onClick={() => onSpeak(message.id, message.content)}
            title={isSpeaking ? 'Durdur' : 'Sesli dinle'}
            style={{
              background: isSpeaking ? 'rgba(201,168,76,0.12)' : 'none',
              border: `1px solid ${isSpeaking ? 'rgba(201,168,76,0.3)' : 'transparent'}`,
              borderRadius: '6px',
              padding: '0.2rem 0.5rem',
              color: isSpeaking ? 'var(--accent)' : 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: '0.72rem',
              fontFamily: 'sans-serif',
              display: 'flex', alignItems: 'center', gap: '0.3rem',
              transition: 'all 0.15s'
            }}
            onMouseEnter={e => { if (!isSpeaking) { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' } }}
            onMouseLeave={e => { if (!isSpeaking) { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' } }}
          >
            {isSpeaking ? '◼ Durdur' : '▶ Dinle'}
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Welcome Screen ───────────────────────────────────────────────────────────
function WelcomeScreen({ mentor, userName, onSend }: { mentor: Mentor; userName: string; onSend: (msg: string) => void }) {
  const isCouncil = mentor.id === 'council'
  const starters = [
    'Bugün kendimi iyi hissetmiyorum ve nedenini bilmiyorum.',
    'Hedeflerime ulaşamıyorum, bir şeyleri sürekli erteliyorum.',
    'Hayatımda büyük bir karar vermem gerekiyor.',
    'Son zamanlarda motivasyonum sıfır, ne yapacağımı bilmiyorum.'
  ]

  return (
    <div style={{
      maxWidth: '580px', margin: '2rem auto', padding: '0 1rem',
      display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
      animation: 'fadeIn 0.5s ease forwards'
    }}>
      {/* Avatar with glow */}
      <div style={{ position: 'relative', marginBottom: '1.5rem' }}>
        <div style={{
          position: 'absolute', inset: '-16px',
          background: 'radial-gradient(ellipse, rgba(201,168,76,0.12) 0%, transparent 70%)',
          borderRadius: '50%',
          animation: 'glow-pulse 3s ease infinite'
        }} />
        <div style={{
          width: '72px', height: '72px', borderRadius: '50%',
          background: 'linear-gradient(135deg, rgba(201,168,76,0.15), rgba(201,168,76,0.04))',
          border: '1px solid rgba(201,168,76,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '2rem', position: 'relative',
          boxShadow: '0 0 32px rgba(201,168,76,0.1), 0 8px 32px rgba(0,0,0,0.3)'
        }}>
          {mentor.avatar}
        </div>
      </div>

      <h1 style={{ fontSize: '1.5rem', fontWeight: '400', color: 'var(--text)', marginBottom: '0.375rem', letterSpacing: '0.02em' }}>
        {mentor.name}
      </h1>
      <p style={{ color: 'var(--accent)', fontSize: '0.8rem', fontFamily: 'sans-serif', marginBottom: '0.5rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        {mentor.title}
      </p>

      {isCouncil && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap', margin: '0.75rem 0 0.5rem' }}>
          {['⚔️','🧠','🎯','📊','🌑','🏛️','📜','⚡','🦉','💙'].map((a, i) => (
            <span key={i} style={{ fontSize: '1rem', opacity: 0.45 }}>{a}</span>
          ))}
        </div>
      )}

      <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', fontFamily: 'sans-serif', marginBottom: '2.25rem', lineHeight: '1.6', maxWidth: '420px' }}>
        {mentor.style}
      </p>

      {/* Divider */}
      <div style={{ width: '40px', height: '1px', background: 'var(--border)', marginBottom: '1.75rem' }} />

      <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.25rem', lineHeight: '1.6' }}>
        Merhaba {userName}.<br />
        <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem', fontFamily: 'sans-serif' }}>
          {isCouncil ? 'Konsey seni dinliyor — gerçeği söyle.' : 'Gerçeği söyle, süslemenin gereği yok.'}
        </span>
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
        {starters.map(s => (
          <button key={s} onClick={() => onSend(s)} style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '10px',
            padding: '0.75rem 1rem',
            color: 'var(--text-muted)',
            fontSize: '0.85rem',
            fontFamily: 'Georgia, serif',
            cursor: 'pointer', textAlign: 'left',
            transition: 'all 0.2s',
            lineHeight: '1.5'
          }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'var(--accent-border)'
              e.currentTarget.style.color = 'var(--accent)'
              e.currentTarget.style.background = 'var(--accent-glow)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'var(--border-subtle)'
              e.currentTarget.style.color = 'var(--text-muted)'
              e.currentTarget.style.background = 'rgba(255,255,255,0.02)'
            }}>
            <span style={{ color: 'var(--text-muted)', opacity: 0.5, marginRight: '0.5rem', fontFamily: 'sans-serif' }}>"</span>
            {s}
            <span style={{ color: 'var(--text-muted)', opacity: 0.5, fontFamily: 'sans-serif' }}>"</span>
          </button>
        ))}
      </div>
    </div>
  )
}
