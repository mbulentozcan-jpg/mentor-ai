import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import SettingsClient from './SettingsClient'
import { CALIBRATION_QUESTIONS } from '@/lib/mentors'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return (
    <SettingsClient
      userId={user.id}
      profile={profile}
      calibrationQuestions={CALIBRATION_QUESTIONS}
    />
  )
}
