'use client'

export const dynamic = 'force-dynamic'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const supabase = createClient()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('E-posta veya şifre hatalı.')
      setLoading(false)
    } else {
      router.push('/chat')
      router.refresh()
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at center, #0f0f1a 0%, #0a0a0f 100%)',
      padding: '1rem'
    }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>◈</div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '400', color: '#e8e6e3', letterSpacing: '0.1em' }}>
            MENTOR AI
          </h1>
          <p style={{ color: '#888899', fontSize: '0.85rem', marginTop: '0.25rem', fontFamily: 'sans-serif' }}>
            Kişisel rehberine hoş geldin
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} style={{
          background: '#111118',
          border: '1px solid #1e1e2e',
          borderRadius: '12px',
          padding: '2rem'
        }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '400', marginBottom: '1.5rem', color: '#e8e6e3' }}>
            Giriş Yap
          </h2>

          {error && (
            <div style={{
              background: 'rgba(224, 85, 85, 0.1)',
              border: '1px solid rgba(224, 85, 85, 0.3)',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              color: '#e05555',
              fontSize: '0.875rem',
              fontFamily: 'sans-serif'
            }}>
              {error}
            </div>
          )}

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#888899', marginBottom: '0.5rem', fontFamily: 'sans-serif', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              E-posta
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              placeholder="sen@example.com"
              style={{
                width: '100%',
                background: '#0a0a0f',
                border: '1px solid #2a2a3a',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#e8e6e3',
                fontSize: '0.9rem',
                fontFamily: 'sans-serif',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={e => e.target.style.borderColor = '#c9a84c'}
              onBlur={e => e.target.style.borderColor = '#2a2a3a'}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', color: '#888899', marginBottom: '0.5rem', fontFamily: 'sans-serif', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Şifre
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              style={{
                width: '100%',
                background: '#0a0a0f',
                border: '1px solid #2a2a3a',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#e8e6e3',
                fontSize: '0.9rem',
                fontFamily: 'sans-serif',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={e => e.target.style.borderColor = '#c9a84c'}
              onBlur={e => e.target.style.borderColor = '#2a2a3a'}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              background: loading ? '#2a2a3a' : 'linear-gradient(135deg, #c9a84c, #d4b563)',
              border: 'none',
              borderRadius: '8px',
              padding: '0.875rem',
              color: loading ? '#888899' : '#0a0a0f',
              fontSize: '0.95rem',
              fontWeight: '600',
              fontFamily: 'sans-serif',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              letterSpacing: '0.05em'
            }}
          >
            {loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
          </button>

          <p style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.875rem', color: '#888899', fontFamily: 'sans-serif' }}>
            Hesabın yok mu?{' '}
            <Link href="/register" style={{ color: '#c9a84c', textDecoration: 'none' }}>
              Kayıt ol
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
