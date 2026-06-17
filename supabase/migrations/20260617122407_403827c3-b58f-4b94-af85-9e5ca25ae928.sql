
-- Anonymous user progress + co-learning rooms (no auth, identity by client-generated UUID)

CREATE TABLE public.user_progress (
  user_id uuid PRIMARY KEY,
  display_name text,
  subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
  gami jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_progress TO anon, authenticated;
GRANT ALL ON public.user_progress TO service_role;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
-- Anonymous app: identity is the client-held UUID. Open policies; row ownership enforced by knowing the uuid.
CREATE POLICY "anon read progress" ON public.user_progress FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anon write progress" ON public.user_progress FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anon update progress" ON public.user_progress FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.learning_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_rooms TO anon, authenticated;
GRANT ALL ON public.learning_rooms TO service_role;
ALTER TABLE public.learning_rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can read rooms by code" ON public.learning_rooms FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can create rooms" ON public.learning_rooms FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE TABLE public.room_members (
  room_id uuid NOT NULL REFERENCES public.learning_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  name text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_members TO anon, authenticated;
GRANT ALL ON public.room_members TO service_role;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone can read members" ON public.room_members FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can join" ON public.room_members FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can leave" ON public.room_members FOR DELETE TO anon, authenticated USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.room_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.learning_rooms;
