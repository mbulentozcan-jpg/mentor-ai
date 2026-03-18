'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { formatDate } from '@/lib/utils'

interface User {
  id: string
  email: string
  name: string | null
  is_admin: boolean
  is_blocked: boolean
  session_limit: number
  total_sessions: number
  total_messages: number
  joined_at: string
  active_mentor_id: string
}

interface Props {
  users: User[]
  sessionCounts: Record<string, number>
  currentUserId: string
}

export default function AdminClient({ users: initialUsers, sessionCounts, currentUserId }: Props) {
  const supabase = createClient()
  const router = useRouter()
  const [users, setUsers] = useState(initialUsers)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLimit, setEditLimit] = useState<number>(30)
  const [saving, setSaving] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const filtered = users.filter(u =>
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    (u.name || '').toLowerCase().includes(search.toLowerCase())
  )

  async function updateUser(userId: string, updates: Partial<User>) {
    setSaving(userId)
    await supabase.from('profiles').update(updates).eq('id', userId)
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...updates } : u))
    setSaving(null)
    setEditingId(null)
    router.refresh()
  }

  const totalUsers = users.length
  const activeUsers = users.filter(u => (sessionCounts[u.id] || 0) > 0).length
  const blockedUsers = users.filter(u => u.is_blocked).length
  const totalSessions = Object.values(sessionCounts).reduce((a, b) => a + b, 0)

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)' }}>
      {/* Header */}
      <div style={{
        padding: '1rem 1.5rem',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-secondary)',
        display: 'flex', alignItems: 'center', gap: '1rem'
      }}>
        <div style={{
          width: '28px', height: '28px',
          background: 'rgba(201,168,76,0.15)',
          border: '1px solid rgba(201,168,76,0.3)',
          borderRadius: '8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '0.8rem'
        }}>◈</div>
        <h1 style={{ fontSize: '1rem', fontWeight: '400', letterSpacing: '0.05em', fontFamily: 'sans-serif' }}>
          Admin Paneli
        </h1>
        <Link href="/chat" style={{
          marginLeft: 'auto', color: 'var(--text-muted)', textDecoration: 'none',
          fontSize: '0.8rem', fontFamily: 'sans-serif'
        }}>
          ← Uygulamaya Dön
        </Link>
      </div>

      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '2rem 1.5rem' }}>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
          {[
            { label: 'Toplam Kullanıcı', value: totalUsers, color: 'var(--accent)' },
            { label: 'Aktif Kullanıcı', value: activeUsers, color: '#50c864' },
            { label: 'Toplam Konuşma', value: totalSessions, color: '#5090e0' },
            { label: 'Engellenen', value: blockedUsers, color: '#e05555' },
          ].map(stat => (
            <div key={stat.label} style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '1.25rem',
            }}>
              <div style={{ fontSize: '1.75rem', fontWeight: '400', color: stat.color, marginBottom: '0.25rem' }}>{stat.value}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div style={{ marginBottom: '1rem' }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Kullanıcı ara (email veya isim)..."
            style={{
              width: '100%', maxWidth: '360px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '0.625rem 1rem',
              color: 'var(--text)',
              fontSize: '0.875rem',
              fontFamily: 'sans-serif',
              outline: 'none'
            }}
            onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
            onBlur={e => e.target.style.borderColor = 'var(--border)'}
          />
        </div>

        {/* Users Table */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Kullanıcı', 'Kayıt Tarihi', 'Konuşmalar', 'Limit', 'Durum', 'İşlemler'].map(h => (
                  <th key={h} style={{
                    padding: '0.875rem 1rem', textAlign: 'left',
                    fontSize: '0.72rem', color: 'var(--text-muted)',
                    fontFamily: 'sans-serif', fontWeight: '500',
                    textTransform: 'uppercase', letterSpacing: '0.06em'
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((user, i) => {
                const sessionCount = sessionCounts[user.id] || 0
                const limitPct = Math.min((sessionCount / (user.session_limit || 30)) * 100, 100)
                const isMe = user.id === currentUserId
                const isEditing = editingId === user.id

                return (
                  <tr key={user.id} style={{
                    borderBottom: i < filtered.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                    background: isMe ? 'rgba(201,168,76,0.03)' : 'transparent'
                  }}>
                    {/* User info */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                        <div style={{
                          width: '32px', height: '32px', borderRadius: '50%',
                          background: user.is_admin ? 'rgba(201,168,76,0.15)' : 'rgba(255,255,255,0.05)',
                          border: `1px solid ${user.is_admin ? 'rgba(201,168,76,0.3)' : 'var(--border)'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.7rem', color: user.is_admin ? 'var(--accent)' : 'var(--text-muted)',
                          fontFamily: 'sans-serif'
                        }}>
                          {user.is_admin ? '★' : (user.name?.[0] || user.email[0]).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontSize: '0.85rem', color: 'var(--text)', fontFamily: 'sans-serif' }}>
                            {user.name || '—'} {isMe && <span style={{ color: 'var(--accent)', fontSize: '0.7rem' }}>(sen)</span>}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>{user.email}</div>
                        </div>
                      </div>
                    </td>

                    {/* Joined */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>
                        {formatDate(user.joined_at).split(' ').slice(0, 3).join(' ')}
                      </span>
                    </td>

                    {/* Sessions */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text)', fontFamily: 'sans-serif', marginBottom: '0.25rem' }}>
                          {sessionCount} / {user.session_limit}
                        </div>
                        <div style={{ width: '80px', height: '3px', background: 'var(--border)', borderRadius: '2px' }}>
                          <div style={{
                            width: `${limitPct}%`, height: '100%', borderRadius: '2px',
                            background: limitPct >= 100 ? '#e05555' : limitPct >= 80 ? '#f0a050' : '#50c864',
                            transition: 'width 0.3s'
                          }} />
                        </div>
                      </div>
                    </td>

                    {/* Limit — editable */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      {isEditing ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <input
                            type="number"
                            value={editLimit}
                            onChange={e => setEditLimit(Number(e.target.value))}
                            min={1} max={9999}
                            style={{
                              width: '64px', background: 'var(--bg)',
                              border: '1px solid var(--accent-border)',
                              borderRadius: '6px', padding: '0.25rem 0.5rem',
                              color: 'var(--text)', fontSize: '0.8rem',
                              fontFamily: 'sans-serif', outline: 'none'
                            }}
                          />
                          <button onClick={() => updateUser(user.id, { session_limit: editLimit })} style={{
                            background: 'linear-gradient(135deg, #c9a84c, #d4b563)',
                            border: 'none', borderRadius: '5px',
                            padding: '0.25rem 0.5rem',
                            color: '#0a0a0f', fontSize: '0.72rem', fontFamily: 'sans-serif',
                            cursor: 'pointer', fontWeight: '600'
                          }}>
                            {saving === user.id ? '...' : '✓'}
                          </button>
                          <button onClick={() => setEditingId(null)} style={{
                            background: 'none', border: 'none', color: 'var(--text-muted)',
                            cursor: 'pointer', fontSize: '0.85rem'
                          }}>✕</button>
                        </div>
                      ) : (
                        <button onClick={() => { setEditingId(user.id); setEditLimit(user.session_limit) }} style={{
                          background: 'none', border: '1px solid var(--border)',
                          borderRadius: '6px', padding: '0.2rem 0.625rem',
                          color: 'var(--text-secondary)', fontSize: '0.78rem',
                          fontFamily: 'sans-serif', cursor: 'pointer', transition: 'all 0.15s'
                        }}
                          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent-border)'}
                          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                        >
                          {user.session_limit} ✎
                        </button>
                      )}
                    </td>

                    {/* Status */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                        {user.is_admin && (
                          <span style={{
                            fontSize: '0.67rem', fontFamily: 'sans-serif',
                            background: 'rgba(201,168,76,0.12)',
                            border: '1px solid rgba(201,168,76,0.25)',
                            color: 'var(--accent)',
                            borderRadius: '4px', padding: '0.15rem 0.5rem'
                          }}>admin</span>
                        )}
                        {user.is_blocked && (
                          <span style={{
                            fontSize: '0.67rem', fontFamily: 'sans-serif',
                            background: 'rgba(224,85,85,0.12)',
                            border: '1px solid rgba(224,85,85,0.25)',
                            color: '#e05555',
                            borderRadius: '4px', padding: '0.15rem 0.5rem'
                          }}>engellendi</span>
                        )}
                        {!user.is_admin && !user.is_blocked && (
                          <span style={{
                            fontSize: '0.67rem', fontFamily: 'sans-serif',
                            background: 'rgba(80,200,100,0.08)',
                            border: '1px solid rgba(80,200,100,0.2)',
                            color: '#50c864',
                            borderRadius: '4px', padding: '0.15rem 0.5rem'
                          }}>aktif</span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '0.875rem 1rem' }}>
                      {!isMe && (
                        <div style={{ display: 'flex', gap: '0.375rem' }}>
                          {/* Block/Unblock */}
                          <button
                            onClick={() => updateUser(user.id, { is_blocked: !user.is_blocked })}
                            disabled={saving === user.id}
                            title={user.is_blocked ? 'Engeli kaldır' : 'Engelle'}
                            style={{
                              background: user.is_blocked ? 'rgba(80,200,100,0.08)' : 'rgba(224,85,85,0.08)',
                              border: `1px solid ${user.is_blocked ? 'rgba(80,200,100,0.2)' : 'rgba(224,85,85,0.2)'}`,
                              borderRadius: '6px', padding: '0.3rem 0.6rem',
                              color: user.is_blocked ? '#50c864' : '#e05555',
                              fontSize: '0.72rem', fontFamily: 'sans-serif',
                              cursor: 'pointer', transition: 'all 0.15s'
                            }}
                          >
                            {user.is_blocked ? '✓ Aç' : '⊘ Engelle'}
                          </button>

                          {/* Toggle Admin */}
                          {!user.is_blocked && (
                            <button
                              onClick={() => updateUser(user.id, { is_admin: !user.is_admin })}
                              disabled={saving === user.id}
                              title={user.is_admin ? 'Admin yetkisini al' : 'Admin yap'}
                              style={{
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid var(--border)',
                                borderRadius: '6px', padding: '0.3rem 0.6rem',
                                color: 'var(--text-muted)',
                                fontSize: '0.72rem', fontFamily: 'sans-serif',
                                cursor: 'pointer', transition: 'all 0.15s'
                              }}
                              onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(201,168,76,0.3)'}
                              onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                            >
                              {user.is_admin ? '↓ Admin Al' : '★ Admin'}
                            </button>
                          )}

                          {/* Reset limit */}
                          <button
                            onClick={() => updateUser(user.id, { session_limit: 30 })}
                            disabled={saving === user.id}
                            title="Limiti 30'a sıfırla"
                            style={{
                              background: 'rgba(255,255,255,0.03)',
                              border: '1px solid var(--border)',
                              borderRadius: '6px', padding: '0.3rem 0.6rem',
                              color: 'var(--text-muted)',
                              fontSize: '0.72rem', fontFamily: 'sans-serif',
                              cursor: 'pointer', transition: 'all 0.15s'
                            }}
                            onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(80,200,100,0.3)'}
                            onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                          >
                            ↺ Sıfırla
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', fontFamily: 'sans-serif', fontSize: '0.85rem' }}>
              Kullanıcı bulunamadı
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
