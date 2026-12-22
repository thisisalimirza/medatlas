-- Records migration applied live on 2026-12-22 (Supabase migration history version 20261222162359).
-- Enable RLS on public.places. The existing SELECT policy "Places are publicly viewable"
-- (anon, authenticated, USING true) keeps public reads working; with no write policies,
-- anon/authenticated INSERT/UPDATE/DELETE are denied. service_role and postgres bypass RLS.
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;

-- handle_new_user() is only fired by trigger on_auth_user_created on auth.users.
-- Keep EXECUTE for the auth trigger path explicitly, then remove public/anon/authenticated RPC access.
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Pin search_path; the body only references public.user_profiles (schema-qualified) and COALESCE.
ALTER FUNCTION public.handle_new_user() SET search_path = '';
