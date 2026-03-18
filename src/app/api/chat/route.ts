import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase-server'
import { MENTORS } from '@/lib/mentors'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!
})

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return new Response(JSON.stringify({ error: 'Giriş gerekli' }), { status: 401 })
  }

  const { message, sessionId, mentorId } = await req.json()

  if (!message || !mentorId) {
    return new Response(JSON.stringify({ error: 'Eksik parametre' }), { status: 400 })
  }

  const mentor = MENTORS[mentorId as keyof typeof MENTORS]
  if (!mentor) {
    return new Response(JSON.stringify({ error: 'Geçersiz mentör' }), { status: 400 })
  }

  // Kullanıcı profilini ve yaşam mimarisini al
  const [profileResult, lifeArchResult, patternsResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('life_architecture').select('*').eq('user_id', user.id).single(),
    supabase.from('patterns').select('*').eq('user_id', user.id).order('last_seen', { ascending: false }).limit(5)
  ])

  const profile = profileResult.data
  const lifeArch = lifeArchResult.data
  const patterns = patternsResult.data || []

  // Kullanım limiti kontrolü (admin hariç)
  if (!profile?.is_admin) {
    const sessionLimit = (profile?.session_limit as number) ?? 30

    // Yeni session açılacaksa (mevcut session yoksa) limit kontrol et
    if (!sessionId) {
      const { count } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)

      if ((count || 0) >= sessionLimit) {
        return new Response(JSON.stringify({
          error: 'limit_reached',
          message: `${sessionLimit} konuşma limitine ulaştınız. Devam etmek için mevcut bir konuşmayı açın veya yöneticinizle iletişime geçin.`
        }), { status: 403 })
      }
    }

    // Bloklanmış kullanıcı kontrolü
    if (profile?.is_blocked) {
      return new Response(JSON.stringify({
        error: 'blocked',
        message: 'Hesabınız askıya alınmıştır.'
      }), { status: 403 })
    }
  }

  // Mevcut session'ın son mesajlarını getir (bellek için)
  let recentMessages: { role: 'user' | 'assistant'; content: string }[] = []
  if (sessionId) {
    const { data: msgs } = await supabase
      .from('messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
      .limit(20)

    if (msgs) {
      recentMessages = msgs as { role: 'user' | 'assistant'; content: string }[]
    }
  }

  // Kullanıcı hakkında bağlam oluştur
  const userContext = buildUserContext(profile, lifeArch, patterns)

  // Sistem promptunu hazırla
  const systemPrompt = `${mentor.systemPrompt}

---
KULLANICI BAĞLAMI (bunu konuşmanda kullan, doğal biçimde referans ver):

${userContext}
---

Önemli kurallar:
1. Her zaman Türkçe cevap ver.
2. Kullanıcının geçmiş kalıplarına referans ver (bağlam varsa).
3. Konuşmayı en az bir soruyla bitir — yalnızca bilgi aktarma.
4. Cevapların çok uzun olmasın — odaklanmış ve derin ol.
5. Gerçeği söyle, iyi hissettirme peşinde olma.`

  // Kullanıcı mesajını kaydet
  let currentSessionId = sessionId
  if (!currentSessionId) {
    const { data: newSession } = await supabase
      .from('sessions')
      .insert({
        user_id: user.id,
        mentor_id: mentorId,
        title: message.slice(0, 60) + (message.length > 60 ? '...' : '')
      })
      .select()
      .single()
    currentSessionId = newSession?.id
  }

  await supabase.from('messages').insert({
    session_id: currentSessionId,
    user_id: user.id,
    role: 'user',
    content: message
  })

  // Streaming response
  const encoder = new TextEncoder()
  let fullResponse = ''

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const messages = [
          ...recentMessages,
          { role: 'user' as const, content: message }
        ]

        const response = await anthropic.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 1024,
          system: systemPrompt,
          messages
        })

        for await (const chunk of response) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            const text = chunk.delta.text
            fullResponse += text
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`))
          }
        }

        // Asistan cevabını kaydet
        await supabase.from('messages').insert({
          session_id: currentSessionId,
          user_id: user.id,
          role: 'assistant',
          content: fullResponse
        })

        // Session güncelle
        await supabase.from('sessions').update({ updated_at: new Date().toISOString() })
          .eq('id', currentSessionId)

        // Profil mesaj sayısını güncelle
        await supabase.from('profiles').update({
          total_messages: (profile?.total_messages || 0) + 2
        }).eq('id', user.id)

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, sessionId: currentSessionId })}\n\n`))
        controller.close()
      } catch (err) {
        console.error('Streaming error:', err)
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: 'Hata oluştu' })}\n\n`))
        controller.close()
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    }
  })
}

function buildUserContext(profile: Record<string, unknown> | null, lifeArch: Record<string, unknown> | null, patterns: Record<string, unknown>[]): string {
  const parts: string[] = []

  if (profile?.name) {
    parts.push(`Kullanıcı adı: ${profile.name}`)
  }

  if (profile?.calibration_answers && typeof profile.calibration_answers === 'object') {
    const answers = profile.calibration_answers as Record<string, string>
    if (answers.biggest_challenge) parts.push(`En büyük zorluk: ${answers.biggest_challenge}`)
    if (answers.self_sabotage) parts.push(`Kendini sabote etme kalıbı: ${answers.self_sabotage}`)
    if (answers.ideal_self) parts.push(`İdeal benlik (3 yıl): ${answers.ideal_self}`)
    if (answers.core_fear) parts.push(`Temel korku: ${answers.core_fear}`)
    if (answers.values) parts.push(`Değerler: ${answers.values}`)
  }

  if (lifeArch) {
    if (lifeArch.vision) parts.push(`Vizyonu: ${lifeArch.vision}`)
    if (lifeArch.anti_vision) parts.push(`Anti-vizyonu (istemediği hayat): ${lifeArch.anti_vision}`)
    if (lifeArch.one_year_goal) parts.push(`1 yıllık hedef: ${lifeArch.one_year_goal}`)
    if (lifeArch.monthly_focus) parts.push(`Aylık odak: ${lifeArch.monthly_focus}`)
    if (lifeArch.daily_rules && Array.isArray(lifeArch.daily_rules) && lifeArch.daily_rules.length > 0) {
      parts.push(`Günlük kurallar: ${(lifeArch.daily_rules as string[]).join(', ')}`)
    }
  }

  if (patterns.length > 0) {
    const patternSummary = patterns.map((p) => {
      const pat = p as { type: string; title: string; description: string }
      return `- ${pat.type}: ${pat.title}`
    }).join('\n')
    parts.push(`Tespit edilen kalıplar:\n${patternSummary}`)
  }

  return parts.length > 0 ? parts.join('\n') : 'Yeni kullanıcı — henüz bağlam yok.'
}
