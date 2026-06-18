-- user_status: one row per anonymous user
CREATE TABLE public.user_status (
  user_id uuid PRIMARY KEY,
  display_name text,
  is_online boolean NOT NULL DEFAULT false,
  current_subject_id text,
  current_subject_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_status TO anon, authenticated;
GRANT ALL ON public.user_status TO service_role;

ALTER TABLE public.user_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone read status" ON public.user_status FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone insert status" ON public.user_status FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone update status" ON public.user_status FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- connections: study-buddy requests
CREATE TABLE public.connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id_sender uuid NOT NULL,
  user_id_receiver uuid NOT NULL,
  subject_id text,
  subject_name text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX connections_receiver_idx ON public.connections(user_id_receiver);
CREATE INDEX connections_sender_idx ON public.connections(user_id_sender);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.connections TO anon, authenticated;
GRANT ALL ON public.connections TO service_role;

ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone read connections" ON public.connections FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone create connections" ON public.connections FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone update connections" ON public.connections FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_status;
ALTER PUBLICATION supabase_realtime ADD TABLE public.connections;