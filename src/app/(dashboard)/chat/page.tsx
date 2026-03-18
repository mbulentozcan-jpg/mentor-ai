import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import ChatInterface from '@/components/chat/ChatInterface'

export default async function ChatPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const [profileResult, sessionsResult, lifeArchResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('sessions').select('id, mentor_id, title, created_at, updated_at').eq('user_id', user.id).order('updated_at', { ascending: false }).limit(20),
    supabase.from('life_architecture').select('*').eq('user_id', user.id).single()
  ])

  const profile = profileResult.data
  const sessions = sessionsResult.data || []
  const lifeArch = lifeArchResult.data

  return (
    <ChatInterface
      userId={user.id}
      profile={profile}
      sessions={sessions}
      lifeArch={lifeArch}
    />
  )
}
