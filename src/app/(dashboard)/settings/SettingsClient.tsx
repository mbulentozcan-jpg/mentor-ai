'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface CalibrationQuestion {
  id: string
  question: string
  placeholder: string
}

interface Props {
  userId: string
  profile: Record<string, unknown> | null
  calibrationQuestions: CalibrationQuestion[]
}

export default function SettingsClient({ userId, profile, calibrationQuestions }: Props) {
  const supabase = createClient()
  const router = useRouter()

  const existingAnswers = (profile?.calibration_answers as Record<string, string>) || {}
  const [name, setName] = useState((profile?.name as string) || '')
  const [answers, setAnswers] = useState<Record<string, string>>(existingAnswers)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSave() {
    setSaving(true)
    const hasAnswers = Object.values(answers).some(v => v.trim())
    await supabase.from('profiles').update({
      name,
      calibration_answers: answers,
      calibration_done: hasAnswers
    }).eq('id', userId)
    setSaving(false)
    setSaved(true)
    setTimeout(() => { setSaved(false); router.refresh() }, 2000)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0f', color: '#e8e6e3' }}>
      <div style={{ borderBottom: '1px solid #1a1a2a', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', background: '#0d0d14' }}>
        <Link href="/chat" style={{ color: '#555568', textDecoration: 'none', fontSize: '0.85rem', fontFamily: 'sans-serif' }}>
          ← Geri
        </Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: '400' }}>Ayarlar & Kalibrasyon</h1>
          <p style={{ fontSize: '0.75rem', color: '#555568', fontFamily: 'sans-serif' }}>Mentörünün seni tanıması için</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            background: saved ? 'rgba(50,200,100,0.15)' : 'linear-gradient(135deg, #c9a84c, #d4b563)',
            border: saved ? '1px solid rgba(50,200,100,0.3)' : 'none',
            borderRadius: '8px',
            padding: '0.5rem 1.25rem',
            color: saved ? '#50c864' : '#0a0a0f',
            fontSize: '0.85rem',
            fontWeight: '600',
            fontFamily: 'sans-serif',
            cursor: saving ? 'not-allowed' : 'pointer'
          }}
        >
          {saving ? 'Kaydediliyor...' : saved ? '✓ Kaydedildi' : 'Kaydet'}
        </button>
      </div>

      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {/* Name */}
        <div style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '0.95rem', color: '#e8e6e3', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            👤 Profil
          </h2>
          <label style={{ display: 'block', fontSize: '0.8rem', color: '#555568', marginBottom: '0.5rem', fontFamily: 'sans-serif', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Adın
          </label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Adın"
            style={{
              width: '100%',
              background: '#111118',
              border: '1px solid #2a2a3a',
              borderRadius: '10px',
              padding: '0.75rem 1rem',
              color: '#e8e6e3',
              fontSize: '0.9rem',
              fontFamily: 'sans-serif',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
            onBlur={e => e.target.style.borderColor = '#2a2a3a'}
          />
        </div>

        {/* Calibration */}
        <div>
          <h2 style={{ fontSize: '0.95rem', color: '#e8e6e3', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🧠 Derin Kalibrasyon
          </h2>
          <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', marginBottom: '1.5rem', lineHeight: '1.6' }}>
            Bu soruları ne kadar dürüstçe cevaplarsan, mentörün seni o kadar iyi tanır.
            Hiç doldurmasan da çalışır — ama fark büyük.
          </p>

          {calibrationQuestions.map((q, i) => (
            <div key={q.id} style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', color: '#e8e6e3', marginBottom: '0.5rem', lineHeight: '1.5' }}>
                <span style={{ color: '#555568', marginRight: '0.5rem', fontFamily: 'sans-serif', fontSize: '0.8rem' }}>{i + 1}.</span>
                {q.question}
              </label>
              <textarea
                value={answers[q.id] || ''}
                onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                placeholder={q.placeholder}
                rows={3}
                style={{
                  width: '100%',
                  background: '#111118',
                  border: '1px solid #2a2a3a',
                  borderRadius: '10px',
                  padding: '0.75rem 1rem',
                  color: '#e8e6e3',
                  fontSize: '0.875rem',
                  fontFamily: 'Georgia, serif',
                  lineHeight: '1.6',
                  resize: 'vertical',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
                onBlur={e => e.target.style.borderColor = '#2a2a3a'}
              />
            </div>
          ))}
        </div>

        {/* Logout */}
        <div style={{ borderTop: '1px solid #1a1a2a', paddingTop: '1.5rem', marginTop: '1rem' }}>
          <button
            onClick={handleLogout}
            style={{
              background: 'none',
              border: '1px solid #3a2a2a',
              borderRadius: '8px',
              padding: '0.5rem 1rem',
              color: '#e05555',
              fontSize: '0.85rem',
              fontFamily: 'sans-serif',
              cursor: 'pointer'
            }}
          >
            Çıkış Yap
          </button>
        </div>
      </div>
    </div>
  )
}
