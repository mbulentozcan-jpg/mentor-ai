import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import PatternsClient from './PatternsClient'

export default async function PatternsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: patterns } = await supabase
    .from('patterns')
    .select('*')
    .eq('user_id', user.id)
    .order('last_seen', { ascending: false })

  const { count: sessionCount } = await supabase
    .from('sessions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)

  return <PatternsClient patterns={patterns || []} sessionCount={sessionCount || 0} />
}
