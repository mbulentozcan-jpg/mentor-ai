'use client'

import { MENTORS } from '@/lib/mentors'
import { Mentor } from '@/types'

interface Props {
  currentMentor: Mentor
  onSelect: (mentor: Mentor) => void
  onClose: () => void
  showContextNote?: boolean
}

export default function MentorSelector({ currentMentor, onSelect, onClose, showContextNote }: Props) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.7)',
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
        maxWidth: '680px',
        maxHeight: '85vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #1e1e2e', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: '400', color: '#e8e6e3' }}>Mentörünü Seç</h2>
            <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', marginTop: '0.2rem' }}>
              {showContextNote
                ? 'Seçtiğin mentör mevcut konuşmayı okuyarak devralacak'
                : 'Her biri farklı bir perspektif ve felsefe getirir'}
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#555568', cursor: 'pointer', fontSize: '1.2rem' }}>×</button>
        </div>

        <div style={{ overflowY: 'auto', padding: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
            {(Object.values(MENTORS) as Mentor[]).map(mentor => {
              const isActive = mentor.id === currentMentor.id
              return (
                <button
                  key={mentor.id}
                  onClick={() => onSelect(mentor)}
                  style={{
                    background: isActive ? 'rgba(201,168,76,0.1)' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${isActive ? 'rgba(201,168,76,0.4)' : '#1e1e2e'}`,
                    borderRadius: '12px',
                    padding: '1rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={e => { if (!isActive) { e.currentTarget.style.borderColor = '#2a2a4a'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)' } }}
                  onMouseLeave={e => { if (!isActive) { e.currentTarget.style.borderColor = '#1e1e2e'; e.currentTarget.style.background = 'rgba(255,255,255,0.02)' } }}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{mentor.avatar}</div>
                  <div style={{ fontSize: '0.85rem', color: isActive ? '#c9a84c' : '#e8e6e3', fontFamily: 'sans-serif', fontWeight: '500', marginBottom: '0.2rem' }}>
                    {mentor.name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#888899', fontFamily: 'sans-serif', marginBottom: '0.5rem' }}>
                    {mentor.title} · {mentor.era}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#555568', fontFamily: 'sans-serif', lineHeight: '1.4' }}>
                    {mentor.style}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
