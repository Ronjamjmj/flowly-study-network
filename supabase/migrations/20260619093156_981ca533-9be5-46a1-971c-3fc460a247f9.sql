
-- Tighten policies for the anonymous-user data model.
-- Client sends header `x-anon-user-id` (the locally-stored anon UUID).
-- Each row may only be mutated by the holder of that UUID.

-- helper: read uuid from request header
CREATE OR REPLACE FUNCTION public.current_anon_uid()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT NULLIF(
    current_setting('request.headers', true)::json->>'x-anon-user-id',
    ''
  )::uuid
$$;

-- connections: only the receiver may update (accept/reject)
DROP POLICY IF EXISTS "anyone update connections" ON public.connections;
CREATE POLICY "receiver updates connection"
  ON public.connections
  FOR UPDATE
  TO anon, authenticated
  USING (user_id_receiver = public.current_anon_uid())
  WITH CHECK (user_id_receiver = public.current_anon_uid());

-- user_status: only owner may insert/update own row
DROP POLICY IF EXISTS "anyone insert status" ON public.user_status;
CREATE POLICY "owner inserts status"
  ON public.user_status
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id = public.current_anon_uid());

DROP POLICY IF EXISTS "anyone update status" ON public.user_status;
CREATE POLICY "owner updates status"
  ON public.user_status
  FOR UPDATE
  TO anon, authenticated
  USING (user_id = public.current_anon_uid())
  WITH CHECK (user_id = public.current_anon_uid());

-- room_members: members may only delete their own membership
DROP POLICY IF EXISTS "anyone can leave" ON public.room_members;
CREATE POLICY "member leaves own row"
  ON public.room_members
  FOR DELETE
  TO anon, authenticated
  USING (user_id = public.current_anon_uid());

-- user_progress: tighten too while we're here
DROP POLICY IF EXISTS "anon update progress" ON public.user_progress;
CREATE POLICY "owner updates progress"
  ON public.user_progress
  FOR UPDATE
  TO anon, authenticated
  USING (user_id = public.current_anon_uid())
  WITH CHECK (user_id = public.current_anon_uid());

DROP POLICY IF EXISTS "anon write progress" ON public.user_progress;
CREATE POLICY "owner inserts progress"
  ON public.user_progress
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id = public.current_anon_uid());
