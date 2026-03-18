'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { formatRelativeDate } from '@/lib/utils'

interface Pattern {
  id: string
  type: string
  title: string
  description: string
  evidence: string[]
  frequency: number
  last_seen: string
}

interface Props {
  patterns: Pattern[]
  sessionCount: number
}

const TYPE_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  sabotage: { label: 'Sabotaj', color: '#e05555', icon: '⚠️' },
  growth: { label: 'Büyüme', color: '#50c864', icon: '📈' },
  blindspot: { label: 'Kör Nokta', color: '#f0a050', icon: '👁️' },
  strength: { label: 'Güçlü Yön', color: '#5090e0', icon: '💪' },
  recurring_theme: { label: 'Tekrar Eden Tema', color: '#a050e0', icon: '🔄' }
}

export default function PatternsClient({ patterns, sessionCount }: Props) {
  const [analyzing, setAnalyzing] = useState(false)
  const [message, setMessage] = useState('')
  const [activeFilter, setActiveFilter] = useState<string | null>(null)
  const router = useRouter()

  async function runAnalysis() {
    if (sessionCount < 3) {
      setMessage('En az 3 konuşma gerekli. Daha fazla konuş!')
      return
    }
    setAnalyzing(true)
    setMessage('')

    try {
      const res = await fetch('/api/analyze-patterns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true })
      })
      const data = await res.json()
      if (data.error) {
        setMessage('Analiz başarısız: ' + data.error)
      } else {
        setMessage(`${data.count} kalıp tespit edildi.`)
        router.refresh()
      }
    } catch {
      setMessage('Bağlantı hatası.')
    } finally {
      setAnalyzing(false)
    }
  }

  const filtered = activeFilter ? patterns.filter(p => p.type === activeFilter) : patterns

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0f', color: '#e8e6e3' }}>
      {/* Header */}
      <div style={{ borderBottom: '1px solid #1a1a2a', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', background: '#0d0d14' }}>
        <Link href="/chat" style={{ color: '#555568', textDecoration: 'none', fontSize: '0.85rem', fontFamily: 'sans-serif' }}>
          ← Geri
        </Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: '400' }}>Kalıplarım</h1>
          <p style={{ fontSize: '0.75rem', color: '#555568', fontFamily: 'sans-serif' }}>
            AI'ın konuşmalarından tespit ettiği örüntüler
          </p>
        </div>
        <button
          onClick={runAnalysis}
          disabled={analyzing}
          style={{
            background: analyzing ? '#2a2a3a' : 'linear-gradient(135deg, #c9a84c, #d4b563)',
            border: 'none',
            borderRadius: '8px',
            padding: '0.5rem 1.25rem',
            color: analyzing ? '#888899' : '#0a0a0f',
            fontSize: '0.85rem',
            fontWeight: '600',
            fontFamily: 'sans-serif',
            cursor: analyzing ? 'not-allowed' : 'pointer'
          }}
        >
          {analyzing ? 'Analiz ediliyor...' : '🔍 Analiz Et'}
        </button>
      </div>

      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {message && (
          <div style={{
            background: 'rgba(201,168,76,0.08)',
            border: '1px solid rgba(201,168,76,0.2)',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            marginBottom: '1.5rem',
            color: '#c9a84c',
            fontSize: '0.85rem',
            fontFamily: 'sans-serif'
          }}>
            {message}
          </div>
        )}

        {patterns.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '400', marginBottom: '0.5rem' }}>Henüz kalıp yok</h2>
            <p style={{ color: '#555568', fontSize: '0.85rem', fontFamily: 'sans-serif', marginBottom: '1.5rem', lineHeight: '1.6' }}>
              En az 3 konuşma yaptıktan sonra &quot;Analiz Et&quot; butonuna tıkla.<br />
              AI konuşmalarını tarayarak tekrar eden davranışlarını tespit eder.
            </p>
            <p style={{ color: '#333344', fontSize: '0.8rem', fontFamily: 'sans-serif' }}>
              Şu an {sessionCount} konuşman var.
            </p>
          </div>
        ) : (
          <>
            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
              {Object.entries(TYPE_CONFIG).map(([type, config]) => {
                const count = patterns.filter(p => p.type === type).length
                if (count === 0) return null
                return (
                  <button
                    key={type}
                    onClick={() => setActiveFilter(activeFilter === type ? null : type)}
                    style={{
                      background: activeFilter === type ? `rgba(${hexToRgb(config.color)}, 0.15)` : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${activeFilter === type ? config.color + '50' : '#1e1e2e'}`,
                      borderRadius: '10px',
                      padding: '0.875rem',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>{config.icon}</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: '500', color: config.color }}>{count}</div>
                    <div style={{ fontSize: '0.75rem', color: '#888899', fontFamily: 'sans-serif' }}>{config.label}</div>
                  </button>
                )
              })}
            </div>

            {/* Pattern Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              {filtered.map(pattern => {
                const config = TYPE_CONFIG[pattern.type] || TYPE_CONFIG.recurring_theme
                return (
                  <div
                    key={pattern.id}
                    style={{
                      background: '#111118',
                      border: '1px solid #1e1e2e',
                      borderLeft: `3px solid ${config.color}`,
                      borderRadius: '10px',
                      padding: '1.25rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <div>
                        <span style={{ fontSize: '0.7rem', color: config.color, fontFamily: 'sans-serif', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          {config.icon} {config.label}
                        </span>
                        <h3 style={{ fontSize: '0.95rem', color: '#e8e6e3', marginTop: '0.25rem' }}>{pattern.title}</h3>
                      </div>
                      <span style={{ fontSize: '0.7rem', color: '#555568', fontFamily: 'sans-serif', whiteSpace: 'nowrap', marginLeft: '1rem' }}>
                        {formatRelativeDate(pattern.last_seen)}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: '#888899', fontFamily: 'sans-serif', lineHeight: '1.6', marginBottom: '0.75rem' }}>
                      {pattern.description}
                    </p>
                    {pattern.evidence?.length > 0 && (
                      <div>
                        <p style={{ fontSize: '0.75rem', color: '#555568', fontFamily: 'sans-serif', marginBottom: '0.375rem' }}>Kanıtlar:</p>
                        {pattern.evidence.map((e, i) => (
                          <div key={i} style={{ fontSize: '0.8rem', color: '#666677', fontFamily: 'sans-serif', paddingLeft: '0.75rem', borderLeft: '2px solid #2a2a3a', marginBottom: '0.25rem', lineHeight: '1.5' }}>
                            {e}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '255, 255, 255'
}
