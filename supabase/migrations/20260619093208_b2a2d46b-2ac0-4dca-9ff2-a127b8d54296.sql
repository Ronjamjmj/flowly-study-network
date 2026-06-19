
DROP POLICY IF EXISTS "anyone create connections" ON public.connections;
CREATE POLICY "sender creates connection"
  ON public.connections FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id_sender = public.current_anon_uid());

DROP POLICY IF EXISTS "anyone can create rooms" ON public.learning_rooms;
CREATE POLICY "owner creates room"
  ON public.learning_rooms FOR INSERT
  TO anon, authenticated
  WITH CHECK (owner_id = public.current_anon_uid());

DROP POLICY IF EXISTS "anyone can join" ON public.room_members;
CREATE POLICY "member joins as self"
  ON public.room_members FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id = public.current_anon_uid());
