import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase-server'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Giriş gerekli' }), { status: 401 })

  const { force } = await req.json().catch(() => ({ force: false }))

  // Son 30 konuşmadaki mesajları al
  const { data: recentSessions } = await supabase
    .from('sessions')
    .select('id')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(30)

  if (!recentSessions || recentSessions.length < 3) {
    return new Response(JSON.stringify({ message: 'Analiz için daha fazla konuşma gerekli (en az 3).' }), { status: 200 })
  }

  const sessionIds = recentSessions.map(s => s.id)
  const { data: messages } = await supabase
    .from('messages')
    .select('role, content, created_at')
    .in('session_id', sessionIds)
    .eq('role', 'user')
    .order('created_at', { ascending: true })

  if (!messages || messages.length < 5) {
    return new Response(JSON.stringify({ message: 'Daha fazla konuşma gerekli.' }), { status: 200 })
  }

  const userMessages = messages.map(m => m.content).join('\n\n---\n\n')

  const analysisPrompt = `Aşağıda bir kullanıcının son konuşmalarından çıkarılmış kendi yazdığı mesajlar var.
Bunları analiz ederek tekrar eden kalıpları, kör noktaları, sabotaj davranışlarını ve güçlü yönleri tespit et.

KULLANICI MESAJLARI:
${userMessages.slice(0, 8000)}

Aşağıdaki JSON formatında cevap ver (başka hiçbir şey yazma):
{
  "patterns": [
    {
      "type": "sabotage|growth|blindspot|strength|recurring_theme",
      "title": "Kısa başlık (max 50 karakter)",
      "description": "Açıklama (2-3 cümle, Türkçe)",
      "evidence": ["Kanıt 1", "Kanıt 2"]
    }
  ]
}

Kalıp tipleri:
- sabotage: Kendini engelleyen davranışlar
- growth: Büyüme ve gelişme alanları
- blindspot: Göremediği şeyler
- strength: Güçlü yönler
- recurring_theme: Tekrar eden konular/temalar

En az 3, en fazla 8 kalıp tespit et.`

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    messages: [{ role: 'user', content: analysisPrompt }]
  })

  const content = response.content[0].type === 'text' ? response.content[0].text : ''

  let patterns: Array<{ type: string; title: string; description: string; evidence: string[] }> = []
  try {
    const parsed = JSON.parse(content)
    patterns = parsed.patterns || []
  } catch {
    return new Response(JSON.stringify({ error: 'Analiz ayrıştırılamadı' }), { status: 500 })
  }

  // Mevcut kalıpları sil (force=true) veya güncelle
  if (force) {
    await supabase.from('patterns').delete().eq('user_id', user.id)
  }

  const now = new Date().toISOString()
  const patternRows = patterns.map(p => ({
    user_id: user.id,
    type: p.type,
    title: p.title,
    description: p.description,
    evidence: p.evidence,
    frequency: 1,
    first_seen: now,
    last_seen: now
  }))

  const { data: saved } = await supabase.from('patterns').upsert(patternRows, {
    onConflict: 'user_id,title'
  }).select()

  return new Response(JSON.stringify({ patterns: saved, count: patterns.length }), {
    headers: { 'Content-Type': 'application/json' }
  })
}
