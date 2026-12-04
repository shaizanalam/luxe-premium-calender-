-- ============================================================================
-- Luxe Calendar (Luxe Premium) — Complete PostgreSQL Schema, Triggers & RLS
-- Run this file once in your Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TEAM MEMBERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  phone text,
  telegram_chat_id text,
  department text NOT NULL CHECK (
    department IN (
      'Social Media',
      'Design',
      'Editing',
      'Marketing',
      'Sales',
      'Inventory',
      'Customer Support',
      'Management'
    )
  ),
  role text NOT NULL DEFAULT 'Team Member' CHECK (
    role IN ('Owner', 'Manager', 'Team Member')
  ),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_members_auth_user_id ON public.team_members(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_team_members_email_lower ON public.team_members(lower(email));

-- ----------------------------------------------------------------------------
-- 2. FESTIVALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festivals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  festival_name text NOT NULL,
  festival_date date NOT NULL,
  prep_start_date date GENERATED ALWAYS AS (festival_date - 10) STORED,
  prep_status text NOT NULL DEFAULT 'Not Started' CHECK (
    prep_status IN ('Not Started', 'Planning', 'In Progress', 'Ready')
  ),
  assigned_team uuid REFERENCES public.team_members(id) ON DELETE SET NULL,
  assigned_member_ids uuid[] NOT NULL DEFAULT '{}',
  reminder_sent boolean NOT NULL DEFAULT false,
  tasks_generated boolean NOT NULL DEFAULT false,
  campaign_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_festivals_date ON public.festivals(festival_date);
CREATE INDEX IF NOT EXISTS idx_festivals_prep_start ON public.festivals(prep_start_date) WHERE reminder_sent = false;

-- ----------------------------------------------------------------------------
-- 3. TASKS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_name text NOT NULL,
  assigned_to uuid REFERENCES public.team_members(id) ON DELETE SET NULL,
  task_date date NOT NULL,
  deadline date,
  department text NOT NULL CHECK (
    department IN (
      'Social Media',
      'Design',
      'Editing',
      'Marketing',
      'Sales',
      'Inventory',
      'Customer Support',
      'Management'
    )
  ),
  priority text NOT NULL DEFAULT 'Normal' CHECK (
    priority IN ('Low', 'Normal', 'High', 'Urgent')
  ),
  status text NOT NULL DEFAULT 'To Do' CHECK (
    status IN ('To Do', 'In Progress', 'Done')
  ),
  description text,
  related_festival uuid REFERENCES public.festivals(id) ON DELETE SET NULL,
  completed_on date,
  created_by uuid REFERENCES public.team_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_task_date ON public.tasks(task_date);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_related_festival ON public.tasks(related_festival);

-- ----------------------------------------------------------------------------
-- 4. FESTIVAL 7-STEP CAMPAIGN TASK TEMPLATES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.festival_task_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  days_before integer NOT NULL CHECK (days_before >= 0 AND days_before <= 60),
  task_name text NOT NULL,
  department text NOT NULL CHECK (
    department IN (
      'Social Media',
      'Design',
      'Editing',
      'Marketing',
      'Sales',
      'Inventory',
      'Customer Support',
      'Management'
    )
  ),
  priority text NOT NULL DEFAULT 'High' CHECK (
    priority IN ('Low', 'Normal', 'High', 'Urgent')
  ),
  description text,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. IN-APP NOTIFICATIONS (FREE + SUPABASE REALTIME)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('task_assigned', 'festival_prep', 'overdue_digest', 'system_alert', 'nudge')
  ),
  title text NOT NULL,
  body text NOT NULL,
  link_url text,
  related_task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  related_festival_id uuid REFERENCES public.festivals(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. BROWSER / PWA WEB PUSH SUBSCRIPTIONS (FREE VAPID)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  endpoint text UNIQUE NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_member ON public.push_subscriptions(member_id);

-- ----------------------------------------------------------------------------
-- 7. AUTOMATION LOGS (DUPLICATE PREVENTION + FAILURE AUDIT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_date date NOT NULL,
  job_type text NOT NULL CHECK (
    job_type IN ('festival_10d_reminder', 'festival_task_generation', 'overdue_digest', 'task_assigned_alert')
  ),
  target_id uuid,
  channel text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'failed', 'skipped')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS public.uq_automation_logs_success;
CREATE UNIQUE INDEX uq_automation_logs_success
  ON public.automation_logs(
    job_type,
    COALESCE(target_id, '00000000-0000-0000-0000-000000000000'::uuid),
    run_date
  )
  WHERE status = 'success';

CREATE INDEX IF NOT EXISTS idx_automation_logs_created ON public.automation_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. HELPER FUNCTIONS & AUTH LINKING TRIGGERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_member_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.team_members
  WHERE auth_user_id = auth.uid() AND active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_member_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.team_members
  WHERE auth_user_id = auth.uid() AND active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members
    WHERE auth_user_id = auth.uid() AND active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_manager_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_member_role() IN ('Owner', 'Manager');
$$;

-- Safe read-only boolean helper so directory can show push status without leaking VAPID keys
CREATE OR REPLACE FUNCTION public.get_members_with_push()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(DISTINCT member_id), '{}'::uuid[])
  FROM public.push_subscriptions
  WHERE public.is_active_member();
$$;

-- Link auth.users <-> team_members automatically by email
CREATE OR REPLACE FUNCTION public.link_auth_user_to_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_member_count integer;
BEGIN
  -- Link pre-created directory member by email
  UPDATE public.team_members
  SET auth_user_id = NEW.id
  WHERE lower(email) = lower(NEW.email)
    AND (auth_user_id IS NULL OR auth_user_id = NEW.id);

  -- Bootstrap: if team_members table is completely empty, make the very first signup Owner
  SELECT count(*) INTO v_member_count FROM public.team_members;
  IF v_member_count = 0 THEN
    INSERT INTO public.team_members (auth_user_id, name, email, department, role, active)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
      NEW.email,
      'Management',
      'Owner',
      true
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_link_member ON auth.users;
CREATE TRIGGER on_auth_user_created_link_member
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.link_auth_user_to_member();

-- If a team_member row is inserted after the user already exists in auth.users, link immediately
CREATE OR REPLACE FUNCTION public.sync_member_auth_user_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.auth_user_id IS NULL THEN
    SELECT id INTO NEW.auth_user_id
    FROM auth.users
    WHERE lower(email) = lower(NEW.email)
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS before_team_member_insert_sync_auth ON public.team_members;
CREATE TRIGGER before_team_member_insert_sync_auth
  BEFORE INSERT ON public.team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_member_auth_user_on_insert();

-- ----------------------------------------------------------------------------
-- 9. STRICT TASK COLUMN-GUARD & COMPLETED_ON TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_task_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_member_id uuid;
BEGIN
  -- Allow trusted backend service_role / SQL migrations
  IF auth.uid() IS NULL THEN
    IF NEW.status = 'Done' AND OLD.status IS DISTINCT FROM 'Done' THEN
      NEW.completed_on := COALESCE(NEW.completed_on, (now() AT TIME ZONE 'Asia/Kolkata')::date);
    ELSIF NEW.status IS DISTINCT FROM 'Done' THEN
      NEW.completed_on := NULL;
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  v_role := public.current_member_role();
  v_member_id := public.current_member_id();

  IF v_role IS NULL OR v_member_id IS NULL THEN
    RAISE EXCEPTION 'Active team membership required to update tasks' USING ERRCODE = '42501';
  END IF;

  IF v_role = 'Team Member' THEN
    IF OLD.assigned_to IS DISTINCT FROM v_member_id THEN
      RAISE EXCEPTION 'Team members can only update tasks assigned to themselves' USING ERRCODE = '42501';
    END IF;

    IF (
      NEW.task_name IS DISTINCT FROM OLD.task_name OR
      NEW.assigned_to IS DISTINCT FROM OLD.assigned_to OR
      NEW.task_date IS DISTINCT FROM OLD.task_date OR
      NEW.deadline IS DISTINCT FROM OLD.deadline OR
      NEW.department IS DISTINCT FROM OLD.department OR
      NEW.priority IS DISTINCT FROM OLD.priority OR
      NEW.description IS DISTINCT FROM OLD.description OR
      NEW.related_festival IS DISTINCT FROM OLD.related_festival OR
      NEW.created_by IS DISTINCT FROM OLD.created_by
    ) THEN
      RAISE EXCEPTION 'Team members can only modify task status and completed_on' USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Auto-maintain completed_on in IST
  IF NEW.status = 'Done' AND OLD.status IS DISTINCT FROM 'Done' THEN
    NEW.completed_on := COALESCE(NEW.completed_on, (now() AT TIME ZONE 'Asia/Kolkata')::date);
  ELSIF NEW.status IS DISTINCT FROM 'Done' THEN
    NEW.completed_on := NULL;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_task_update ON public.tasks;
CREATE TRIGGER trg_guard_task_update
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_task_update();

-- Keep festivals.updated_at fresh
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_festivals_updated_at ON public.festivals;
CREATE TRIGGER trg_festivals_updated_at
  BEFORE UPDATE ON public.festivals
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 10. ENABLE ROW-LEVEL SECURITY (RLS) & POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.festival_task_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;

-- TEAM MEMBERS
DROP POLICY IF EXISTS "Active members read directory" ON public.team_members;
CREATE POLICY "Active members read directory" ON public.team_members
  FOR SELECT USING (public.is_active_member() OR auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Owners and managers manage directory" ON public.team_members;
CREATE POLICY "Owners and managers manage directory" ON public.team_members
  FOR ALL USING (public.is_manager_or_owner())
  WITH CHECK (public.is_manager_or_owner());

-- FESTIVALS
DROP POLICY IF EXISTS "Active members read festivals" ON public.festivals;
CREATE POLICY "Active members read festivals" ON public.festivals
  FOR SELECT USING (public.is_active_member());

DROP POLICY IF EXISTS "Owners and managers manage festivals" ON public.festivals;
CREATE POLICY "Owners and managers manage festivals" ON public.festivals
  FOR ALL USING (public.is_manager_or_owner())
  WITH CHECK (public.is_manager_or_owner());

-- TASKS
DROP POLICY IF EXISTS "Active members view all tasks" ON public.tasks;
CREATE POLICY "Active members view all tasks" ON public.tasks
  FOR SELECT USING (public.is_active_member());

DROP POLICY IF EXISTS "Owners and managers insert tasks" ON public.tasks;
CREATE POLICY "Owners and managers insert tasks" ON public.tasks
  FOR INSERT WITH CHECK (public.is_manager_or_owner());

DROP POLICY IF EXISTS "Owners and managers delete tasks" ON public.tasks;
CREATE POLICY "Owners and managers delete tasks" ON public.tasks
  FOR DELETE USING (public.is_manager_or_owner());

DROP POLICY IF EXISTS "Members update own tasks or managers update all" ON public.tasks;
CREATE POLICY "Members update own tasks or managers update all" ON public.tasks
  FOR UPDATE USING (
    public.is_manager_or_owner()
    OR (public.is_active_member() AND assigned_to = public.current_member_id())
  )
  WITH CHECK (
    public.is_manager_or_owner()
    OR (public.is_active_member() AND assigned_to = public.current_member_id())
  );

-- FESTIVAL TASK TEMPLATES
DROP POLICY IF EXISTS "Active members view templates" ON public.festival_task_templates;
CREATE POLICY "Active members view templates" ON public.festival_task_templates
  FOR SELECT USING (public.is_active_member());

DROP POLICY IF EXISTS "Owners and managers manage templates" ON public.festival_task_templates;
CREATE POLICY "Owners and managers manage templates" ON public.festival_task_templates
  FOR ALL USING (public.is_manager_or_owner())
  WITH CHECK (public.is_manager_or_owner());

-- NOTIFICATIONS
DROP POLICY IF EXISTS "Members view own notifications" ON public.notifications;
CREATE POLICY "Members view own notifications" ON public.notifications
  FOR SELECT USING (recipient_id = public.current_member_id());

DROP POLICY IF EXISTS "Members mark own notifications read" ON public.notifications;
CREATE POLICY "Members mark own notifications read" ON public.notifications
  FOR UPDATE USING (recipient_id = public.current_member_id())
  WITH CHECK (recipient_id = public.current_member_id());

DROP POLICY IF EXISTS "Managers create notifications" ON public.notifications;
CREATE POLICY "Managers create notifications" ON public.notifications
  FOR INSERT WITH CHECK (public.is_manager_or_owner());

-- PUSH SUBSCRIPTIONS
DROP POLICY IF EXISTS "Members manage own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Members manage own push subscriptions" ON public.push_subscriptions
  FOR ALL USING (member_id = public.current_member_id())
  WITH CHECK (member_id = public.current_member_id());

-- AUTOMATION LOGS
DROP POLICY IF EXISTS "Owners and managers read automation logs" ON public.automation_logs;
CREATE POLICY "Owners and managers read automation logs" ON public.automation_logs
  FOR SELECT USING (public.is_manager_or_owner());

-- ----------------------------------------------------------------------------
-- 11. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'festivals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.festivals;
  END IF;
END $$;
