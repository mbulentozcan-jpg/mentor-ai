import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import LifeArchitectureClient from './LifeArchitectureClient'

export default async function LifeArchitecturePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: lifeArch } = await supabase
    .from('life_architecture')
    .select('*')
    .eq('user_id', user.id)
    .single()

  return <LifeArchitectureClient userId={user.id} initial={lifeArch} />
}
