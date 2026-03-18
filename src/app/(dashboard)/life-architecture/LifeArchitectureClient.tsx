'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import Link from 'next/link'

interface Props {
  userId: string
  initial: Record<string, unknown> | null
}

const SECTIONS = [
  {
    key: 'anti_vision',
    label: 'Anti-Vizyon',
    icon: '🚫',
    description: 'Yaşamak istemediğin hayat. En korktuğun gelecek.',
    placeholder: 'Örn: 60 yaşında baktığımda hayatımda hiçbir şey inşa etmemiş, başkalarının hayallerini yaşamış, her gece pişmanlıkla uyuyan biri olmak...',
    multiline: true
  },
  {
    key: 'vision',
    label: 'Vizyon',
    icon: '🌟',
    description: 'İdeal hayatın. Gerçekten olmak istediğin kişi ve yaşam.',
    placeholder: 'Örn: 5 yıl içinde kendi işimi kurmuş, sağlıklı, anlamlı ilişkiler içinde, her gün öğrenerek büyüyen biri...',
    multiline: true
  },
  {
    key: 'one_year_goal',
    label: '1 Yıllık Hedef',
    icon: '🎯',
    description: 'Önümüzdeki 12 ayda odaklanacağın tek büyük amaç.',
    placeholder: 'Tek ve spesifik olsun. "X yapmak" değil, "X tarihinde Y sonucu elde etmek"...',
    multiline: false
  },
  {
    key: 'monthly_focus',
    label: 'Aylık Odak',
    icon: '📅',
    description: 'Bu ay önünde gelen en önemli iş.',
    placeholder: 'Bu ay tamamlamam gereken en kritik şey...',
    multiline: false
  }
]

export default function LifeArchitectureClient({ userId, initial }: Props) {
  const supabase = createClient()
  const [data, setData] = useState({
    anti_vision: (initial?.anti_vision as string) || '',
    vision: (initial?.vision as string) || '',
    one_year_goal: (initial?.one_year_goal as string) || '',
    monthly_focus: (initial?.monthly_focus as string) || '',
    daily_rules: (initial?.daily_rules as string[]) || ['', '', ''],
    constraints: (initial?.constraints as string[]) || ['', '']
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSave() {
    setSaving(true)
    setSaved(false)

    const cleanData = {
      ...data,
      daily_rules: data.daily_rules.filter(r => r.trim()),
      constraints: data.constraints.filter(c => c.trim()),
      user_id: userId,
      updated_at: new Date().toISOString()
    }

    await supabase.from('life_architecture').upsert(cleanData, { onConflict: 'user_id' })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0f', color: '#e8e6e3' }}>
      {/* Header */}
      <div style={{ borderBottom: '1px solid #1a1a2a', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', background: '#0d0d14' }}>
        <Link href="/chat" style={{ color: '#555568', textDecoration: 'none', fontSize: '0.85rem', fontFamily: 'sans-serif' }}>
          ← Geri
        </Link>
        <div>
          <h1 style={{ fontSize: '1.1rem', fontWeight: '400' }}>Yaşam Mimarisi</h1>
          <p style={{ fontSize: '0.75rem', color: '#555568', fontFamily: 'sans-serif' }}>Mentörün bu yapıyı her konuşmada kullanır</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            marginLeft: 'auto',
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

      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        <div style={{ background: 'rgba(201,168,76,0.06)', border: '1px solid rgba(201,168,76,0.15)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '2rem' }}>
          <p style={{ fontSize: '0.85rem', color: '#c9a84c', lineHeight: '1.6' }}>
            Bu yapı mentörünün seni anlamasını sağlar. Ne kadar dürüst doldurursan, o kadar derin konuşmalar yaparsın.
            Bunu doldurmak <strong>zorunlu değil</strong> — ama fark yaratır.
          </p>
        </div>

        {SECTIONS.map(section => (
          <div key={section.key} style={{ marginBottom: '1.75rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '1.1rem' }}>{section.icon}</span>
              <span style={{ fontSize: '0.95rem', color: '#e8e6e3' }}>{section.label}</span>
            </label>
            <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', marginBottom: '0.625rem' }}>{section.description}</p>
            {section.multiline ? (
              <textarea
                value={data[section.key as keyof typeof data] as string}
                onChange={e => setData(prev => ({ ...prev, [section.key]: e.target.value }))}
                placeholder={section.placeholder}
                rows={4}
                style={{
                  width: '100%',
                  background: '#111118',
                  border: '1px solid #2a2a3a',
                  borderRadius: '10px',
                  padding: '0.875rem 1rem',
                  color: '#e8e6e3',
                  fontSize: '0.9rem',
                  fontFamily: 'Georgia, serif',
                  lineHeight: '1.6',
                  resize: 'vertical',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
                onBlur={e => e.target.style.borderColor = '#2a2a3a'}
              />
            ) : (
              <input
                value={data[section.key as keyof typeof data] as string}
                onChange={e => setData(prev => ({ ...prev, [section.key]: e.target.value }))}
                placeholder={section.placeholder}
                style={{
                  width: '100%',
                  background: '#111118',
                  border: '1px solid #2a2a3a',
                  borderRadius: '10px',
                  padding: '0.875rem 1rem',
                  color: '#e8e6e3',
                  fontSize: '0.9rem',
                  fontFamily: 'Georgia, serif',
                  outline: 'none'
                }}
                onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
                onBlur={e => e.target.style.borderColor = '#2a2a3a'}
              />
            )}
          </div>
        ))}

        {/* Daily Rules */}
        <div style={{ marginBottom: '1.75rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem' }}>⚡</span>
            <span style={{ fontSize: '0.95rem', color: '#e8e6e3' }}>Günlük Kurallar</span>
          </label>
          <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', marginBottom: '0.625rem' }}>
            2-3 temel hareket. Her gün yapman gereken minimum.
          </p>
          {data.daily_rules.map((rule, i) => (
            <input
              key={i}
              value={rule}
              onChange={e => {
                const updated = [...data.daily_rules]
                updated[i] = e.target.value
                setData(prev => ({ ...prev, daily_rules: updated }))
              }}
              placeholder={`Kural ${i + 1}: Örn. 30 dakika okuma`}
              style={{
                width: '100%',
                background: '#111118',
                border: '1px solid #2a2a3a',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                color: '#e8e6e3',
                fontSize: '0.9rem',
                fontFamily: 'Georgia, serif',
                outline: 'none',
                marginBottom: '0.5rem'
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
              onBlur={e => e.target.style.borderColor = '#2a2a3a'}
            />
          ))}
        </div>

        {/* Constraints */}
        <div style={{ marginBottom: '2rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span style={{ fontSize: '1.1rem' }}>🔒</span>
            <span style={{ fontSize: '0.95rem', color: '#e8e6e3' }}>Kısıtlamalar</span>
          </label>
          <p style={{ fontSize: '0.8rem', color: '#555568', fontFamily: 'sans-serif', marginBottom: '0.625rem' }}>
            Asla taviz vermeyeceğin değerler. Hayır diyeceğin şeyler.
          </p>
          {data.constraints.map((c, i) => (
            <input
              key={i}
              value={c}
              onChange={e => {
                const updated = [...data.constraints]
                updated[i] = e.target.value
                setData(prev => ({ ...prev, constraints: updated }))
              }}
              placeholder={`Kısıtlama ${i + 1}: Örn. Aile zamanından taviz vermem`}
              style={{
                width: '100%',
                background: '#111118',
                border: '1px solid #2a2a3a',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                color: '#e8e6e3',
                fontSize: '0.9rem',
                fontFamily: 'Georgia, serif',
                outline: 'none',
                marginBottom: '0.5rem'
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(201,168,76,0.4)'}
              onBlur={e => e.target.style.borderColor = '#2a2a3a'}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
