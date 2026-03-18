import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import AdminClient from './AdminClient'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Admin kontrolü
  const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single()
  if (!profile?.is_admin) redirect('/chat')

  // Tüm kullanıcıları getir
  const { data: users } = await supabase
    .from('profiles')
    .select('id, email, name, is_admin, is_blocked, session_limit, total_sessions, total_messages, joined_at, active_mentor_id')
    .order('joined_at', { ascending: false })

  // Her kullanıcının gerçek session sayısını getir
  const { data: sessionCounts } = await supabase
    .from('sessions')
    .select('user_id')

  const countMap: Record<string, number> = {}
  sessionCounts?.forEach(s => {
    countMap[s.user_id] = (countMap[s.user_id] || 0) + 1
  })

  return <AdminClient users={users || []} sessionCounts={countMap} currentUserId={user.id} />
}
