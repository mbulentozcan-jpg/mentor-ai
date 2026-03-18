'use client'

import { MENTORS } from '@/lib/mentors'
import { Mentor } from '@/types'

interface Props {
  currentMentor: Mentor
  onAnalyze: (mentor: Mentor) => void
  onClose: () => void
}

export default function CrossAnalyzeModal({ currentMentor, onAnalyze, onClose }: Props) {
  const others = Object.values(MENTORS).filter(m => m.id !== currentMentor.id)

  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem'
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        background: '#111118',
        border: '1px solid #2a2a3a',
        borderRadius: '16px',
        width: '100%',
        maxWidth: '640px',
        maxHeight: '80vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #1e1e2e', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ fontSize: '1.05rem', fontWeight: '400', color: '#e8e6e3', marginBottom: '0.25rem' }}>
              🔀 Başka Gözden Değerlendir
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', lineHeight: '1.5' }}>
              Bu konuşmayı seçtiğin mentörün perspektifinden analiz ettirir.<br />
              Mevcut mentörün değişmez — sadece bir değerlendirme alırsın.
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#555568', cursor: 'pointer', fontSize: '1.2rem', marginLeft: '1rem' }}>×</button>
        </div>

        <div style={{ overflowY: 'auto', padding: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '0.625rem' }}>
            {others.map(mentor => (
              <button
                key={mentor.id}
                onClick={() => onAnalyze(mentor)}
                style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid #1e1e2e',
                  borderRadius: '10px',
                  padding: '0.875rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'rgba(160,80,224,0.4)'
                  e.currentTarget.style.background = 'rgba(160,80,224,0.08)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = '#1e1e2e'
                  e.currentTarget.style.background = 'rgba(255,255,255,0.02)'
                }}
              >
                <div style={{ fontSize: '1.25rem', marginBottom: '0.4rem' }}>{mentor.avatar}</div>
                <div style={{ fontSize: '0.82rem', color: '#e8e6e3', fontFamily: 'sans-serif', fontWeight: '500', marginBottom: '0.2rem' }}>{mentor.name}</div>
                <div style={{ fontSize: '0.72rem', color: '#555568', fontFamily: 'sans-serif' }}>{mentor.title}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
