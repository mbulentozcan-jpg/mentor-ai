import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase-server'
import { MENTORS } from '@/lib/mentors'
import { NextRequest } from 'next/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response(JSON.stringify({ error: 'Giriş gerekli' }), { status: 401 })

  const { sessionId, targetMentorId, mode } = await req.json()
  // mode: 'analyze' = sadece değerlendirme, 'switch' = mentör geçişi için özet

  if (!sessionId || !targetMentorId) {
    return new Response(JSON.stringify({ error: 'Eksik parametre' }), { status: 400 })
  }

  const mentor = MENTORS[targetMentorId as keyof typeof MENTORS]
  if (!mentor) return new Response(JSON.stringify({ error: 'Geçersiz mentör' }), { status: 400 })

  // Konuşmayı getir
  const { data: messages } = await supabase
    .from('messages')
    .select('role, content, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  if (!messages || messages.length < 2) {
    return new Response(JSON.stringify({ error: 'Değerlendirmek için yeterli konuşma yok.' }), { status: 400 })
  }

  // Kullanıcı profilini al
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  const { data: lifeArch } = await supabase.from('life_architecture').select('*').eq('user_id', user.id).single()

  const conversationText = messages
    .map(m => `${m.role === 'user' ? 'Kullanıcı' : 'Mentör'}: ${m.content}`)
    .join('\n\n')

  const userName = (profile?.name as string) || 'Kullanıcı'

  let prompt: string
  if (mode === 'switch') {
    // Mentör geçişi: yeni mentör konuşmayı özetleyip devam ediyor
    prompt = `${mentor.systemPrompt}

---
KULLANICI: ${userName}
${lifeArch?.vision ? `VİZYONU: ${lifeArch.vision}` : ''}
${lifeArch?.one_year_goal ? `1 YILLIK HEDEFİ: ${lifeArch.one_year_goal}` : ''}
---

Kullanıcı az önce başka bir mentörle şu konuşmayı yaptı:

${conversationText}

---
Şimdi sen devralıyorsun. Kendi felsefen ve perspektifinle:
1. Bu konuşmadan önemli gördüğün 1-2 noktayı kısaca belirt
2. Kendi açından nerede farklı bir şey görüyorsun?
3. Kullanıcıya bir soru sor ve konuşmayı ilerlet

Türkçe cevap ver. Doğal ve akıcı ol — rapor formatında değil.`
  } else {
    // Çapraz analiz: konuşmayı dışarıdan değerlendirme
    prompt = `${mentor.systemPrompt}

Senden bir konuşmayı kendi perspektifinle değerlendirmeni istiyorum.

KONUŞMA:
${conversationText}

---
Kendi felsefe ve uzmanlığın çerçevesinde şunu söyle:
- Bu konuşmada ne görüyorsun? (Kullanıcı hakkında)
- Önceki mentörün göremediği ya da atlattığı ne var?
- Kullanıcıya kendi perspektifinden 1-2 somut içgörü sun
- Bu konuyu seninle derinleştirmek isterse nereye giderdin?

Türkçe, doğrudan ve özgün ol. Uzun değil — keskin ve odaklı.`
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = await anthropic.messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 800,
          messages: [{ role: 'user', content: prompt }]
        })

        for await (const chunk of response) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`))
          }
        }

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`))
        controller.close()
      } catch (err) {
        console.error(err)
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
