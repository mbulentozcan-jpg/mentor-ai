-- Admin & Limit Migration
-- Supabase Dashboard > SQL Editor'da çalıştır

-- Profiles tablosuna admin ve limit kolonları ekle
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS session_limit INTEGER DEFAULT 30,
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;

-- Admin kullanıcısı için RLS policy (admin her profili görebilir)
DROP POLICY IF EXISTS "Admin can view all profiles" ON public.profiles;
CREATE POLICY "Admin can view all profiles" ON public.profiles
  FOR SELECT USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_admin = TRUE
    )
  );

DROP POLICY IF EXISTS "Admin can update all profiles" ON public.profiles;
CREATE POLICY "Admin can update all profiles" ON public.profiles
  FOR UPDATE USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_admin = TRUE
    )
  );

-- Admin tüm session'ları görebilir
DROP POLICY IF EXISTS "Users can manage own sessions" ON public.sessions;
DROP POLICY IF EXISTS "Admin can view all sessions" ON public.sessions;
CREATE POLICY "Users or admin can manage sessions" ON public.sessions
  FOR ALL USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_admin = TRUE
    )
  );

-- Admin tüm mesajları görebilir
DROP POLICY IF EXISTS "Users can manage own messages" ON public.messages;
CREATE POLICY "Users or admin can manage messages" ON public.messages
  FOR ALL USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_admin = TRUE
    )
  );

-- İlk kaydolan kullanıcıyı admin yap (kendi email'ini buraya yaz)
-- UPDATE public.profiles SET is_admin = TRUE WHERE email = 'senin@email.com';
