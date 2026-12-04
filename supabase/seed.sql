-- ============================================================================
-- Luxe Calendar — Seed Data (Luxe Premium Team, Templates, Festivals & Tasks)
-- Safe to run after supabase/schema.sql.
-- Tip: Replace the Owner email below with your own login email before signing up!
-- ============================================================================

DO $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_owner uuid;
  v_manager uuid;
  v_aarav uuid;
  v_meera uuid;
  v_kabir uuid;
  v_ananya uuid;
  v_rohan uuid;
  v_diya uuid;
  v_fest_active uuid;
  v_fest_10d uuid;
  v_fest_newyear uuid;
  v_task_watch uuid;
  v_task_belts uuid;
BEGIN
  -- 1. Team Members (8 core leads & specialists across all 8 departments)
  INSERT INTO public.team_members (name, email, phone, department, role, active)
  VALUES
    ('Vikram Malhotra', 'owner@luxepremium.in', '919800000001', 'Management', 'Owner', true),
    ('Nisha Kapoor', 'manager@luxepremium.in', '919800000002', 'Marketing', 'Manager', true),
    ('Aarav Sharma', 'aarav@luxepremium.in', '919800000003', 'Social Media', 'Team Member', true),
    ('Meera Nair', 'meera@luxepremium.in', '919800000004', 'Design', 'Team Member', true),
    ('Kabir Verma', 'kabir@luxepremium.in', '919800000005', 'Editing', 'Team Member', true),
    ('Ananya Iyer', 'ananya@luxepremium.in', '919800000006', 'Inventory', 'Team Member', true),
    ('Rohan Joshi', 'rohan@luxepremium.in', '919800000007', 'Sales', 'Team Member', true),
    ('Diya Patel', 'diya@luxepremium.in', '919800000008', 'Customer Support', 'Team Member', true)
  ON CONFLICT (email) DO NOTHING;

  SELECT id INTO v_owner FROM public.team_members WHERE email = 'owner@luxepremium.in';
  SELECT id INTO v_manager FROM public.team_members WHERE email = 'manager@luxepremium.in';
  SELECT id INTO v_aarav FROM public.team_members WHERE email = 'aarav@luxepremium.in';
  SELECT id INTO v_meera FROM public.team_members WHERE email = 'meera@luxepremium.in';
  SELECT id INTO v_kabir FROM public.team_members WHERE email = 'kabir@luxepremium.in';
  SELECT id INTO v_ananya FROM public.team_members WHERE email = 'ananya@luxepremium.in';
  SELECT id INTO v_rohan FROM public.team_members WHERE email = 'rohan@luxepremium.in';
  SELECT id INTO v_diya FROM public.team_members WHERE email = 'diya@luxepremium.in';

  -- 2. Default 7-Step Festival Campaign Task Template
  IF NOT EXISTS (SELECT 1 FROM public.festival_task_templates) THEN
    INSERT INTO public.festival_task_templates (days_before, task_name, department, priority, description, active, sort_order)
    VALUES
      (10, 'Send preparation reminder; confirm campaign owner and objective', 'Management', 'Urgent', 'Review festival product focus (Watches, Eyewear, Leather, Handbags), confirm campaign owner, and lock campaign goal.', true, 1),
      (9,  'Finalise campaign ideas, offers and content plan', 'Marketing', 'High', 'Lock promotional offer, hero SKU selection, and channel publishing schedule.', true, 2),
      (7,  'Prepare graphics, reels and captions', 'Design', 'High', 'Design carousel banners, story frames, and write campaign caption hooks.', true, 3),
      (5,  'Product photography and video editing', 'Editing', 'High', 'Complete studio product shots and edit showcase reels.', true, 4),
      (3,  'Schedule posts and check sales/inventory readiness', 'Inventory', 'High', 'Verify gift-box stock, watch/handbag SKUs, and pre-schedule social posts.', true, 5),
      (1,  'Final campaign review and publishing checklist', 'Social Media', 'Urgent', 'QA all links, discount codes, ad creatives, and store banners before launch.', true, 6),
      (0,  'Publish planned content and monitor customer enquiries', 'Customer Support', 'Urgent', 'Go live across channels and actively monitor DMs, WhatsApp, and order queries.', true, 7);
  END IF;

  -- 3. Overlapping Festival Campaigns (1 mid-prep active, 1 opening at T-10d today, 1 upcoming)
  IF NOT EXISTS (SELECT 1 FROM public.festivals) THEN
    INSERT INTO public.festivals (festival_name, festival_date, prep_status, assigned_team, assigned_member_ids, reminder_sent, tasks_generated, campaign_notes)
    VALUES
      (
        'Winter Atelier Showcase',
        v_today + 6,
        'In Progress',
        v_manager,
        ARRAY[v_aarav, v_meera, v_kabir, v_ananya, v_rohan],
        true,
        true,
        'Flagship automatic chrono watches, vegetable-tanned Italian belts, and architectural acetate eyewear.'
      ),
      (
        'Christmas Luxury Gifting',
        v_today + 10,
        'Planning',
        v_manager,
        ARRAY[v_meera, v_rohan, v_diya, v_ananya],
        false,
        false,
        'Curated His & Hers collector boxes: Sapphire Dress Watch, Bridle Belt & Polarized Frames.'
      ),
      (
        'New Year Midnight Edit',
        v_today + 24,
        'Not Started',
        v_owner,
        ARRAY[v_aarav, v_kabir, v_rohan],
        false,
        false,
        'Limited-edition gold-dial watches and monochrome evening leather goods.'
      );
  END IF;

  SELECT id INTO v_fest_active FROM public.festivals WHERE festival_name = 'Winter Atelier Showcase' LIMIT 1;
  SELECT id INTO v_fest_10d FROM public.festivals WHERE festival_name = 'Christmas Luxury Gifting' LIMIT 1;
  SELECT id INTO v_fest_newyear FROM public.festivals WHERE festival_name = 'New Year Midnight Edit' LIMIT 1;

  -- 4. Master Tasks (Today's Queue across team, Upcoming 7d, and Overdue)
  IF NOT EXISTS (SELECT 1 FROM public.tasks) THEN
    INSERT INTO public.tasks (task_name, assigned_to, task_date, deadline, department, priority, status, description, related_festival, completed_on, created_by)
    VALUES
      -- Today's Tasks (grouped by Member in Today View)
      ('Approve Winter Atelier margin & VIP bundle pricing', v_owner, v_today, v_today, 'Management', 'Urgent', 'In Progress', 'Sign off watch-and-belt gift box margins before collector mailer launch.', v_fest_active, NULL, v_owner),
      ('Lock Christmas Gifting VIP mailer & lookbook copy', v_manager, v_today, v_today, 'Marketing', 'High', 'Done', 'Finalize monochrome editorial layout and private preview invitation copy.', v_fest_10d, v_today, v_owner),
      ('Instagram reel — Heritage Chrono Watch', v_aarav, v_today, v_today, 'Social Media', 'High', 'In Progress', 'Film and upload 20s macro wrist-roll reel highlighting brushed steel bezel.', v_fest_active, NULL, v_manager),
      ('Product photography — Tortoiseshell Eyewear', v_meera, v_today, v_today, 'Design', 'High', 'To Do', 'Shoot 6 crisp daylight angles on warm stone for catalog.', v_fest_active, NULL, v_manager),
      ('Edit promotional video — Tote Handbags', v_kabir, v_today, v_today, 'Editing', 'Normal', 'Done', 'Color grade 4K cut, add Luxe Atelier end-card, export 9:16 and 1:1.', v_fest_active, v_today, v_manager),
      ('Update inventory — Reversible Leather Belts', v_ananya, v_today, v_today, 'Inventory', 'Urgent', 'To Do', 'Reconcile showroom stock counts for 32mm and 35mm black/tan SKU batch.', v_fest_active, NULL, v_owner),
      ('VIP client follow-up calls', v_rohan, v_today, v_today + 1, 'Sales', 'Normal', 'In Progress', 'Reach out to top 12 repeat watch collectors with early Winter Atelier preview.', v_fest_active, NULL, v_owner),
      ('Clear priority WhatsApp order queries', v_diya, v_today, v_today, 'Customer Support', 'High', 'To Do', 'Resolve open delivery tracking & strap-sizing requests before 5:00 PM dispatch cutoff.', v_fest_active, NULL, v_manager),

      -- Upcoming Next 7 Days
      ('Design email banner for Christmas Gifting', v_meera, v_today + 1, v_today + 2, 'Design', 'Normal', 'To Do', 'Create 1200px hero banner + mobile crop for newsletter.', v_fest_10d, NULL, v_manager),
      ('Cut teaser reel for New Year Edit', v_kabir, v_today + 3, v_today + 4, 'Editing', 'Normal', 'To Do', 'Assemble behind-the-scenes watch assembly B-roll.', v_fest_newyear, NULL, v_manager),
      ('Audit velvet gift box packaging stock', v_ananya, v_today + 4, v_today + 4, 'Inventory', 'High', 'To Do', 'Confirm minimum 300 collector boxes ready before Christmas Gifting launch.', v_fest_10d, NULL, v_owner),
      ('Schedule SMS & WhatsApp VIP launch broadcast', v_manager, v_today + 5, v_today + 5, 'Marketing', 'High', 'To Do', 'Queue early-access links for top tier watch & eyewear buyers.', v_fest_10d, NULL, v_owner),

      -- Overdue Tasks (triggers Overdue KPI & Daily Digest)
      ('Finalize Q4 influencer gifting list', v_aarav, v_today - 3, v_today - 1, 'Marketing', 'Urgent', 'In Progress', 'Confirm shipping addresses and watch strap preferences for 8 creators.', v_fest_active, NULL, v_manager),
      ('Update warranty card insert copy', v_diya, v_today - 4, v_today - 2, 'Customer Support', 'Normal', 'To Do', 'Update QR support link and 2-year movement warranty terms.', v_fest_active, NULL, v_owner);
  END IF;

  SELECT id INTO v_task_watch FROM public.tasks WHERE task_name = 'Instagram reel — Heritage Chrono Watch' LIMIT 1;
  SELECT id INTO v_task_belts FROM public.tasks WHERE task_name = 'Update inventory — Reversible Leather Belts' LIMIT 1;

  -- 5. Demo In-App Notifications
  IF NOT EXISTS (SELECT 1 FROM public.notifications) THEN
    INSERT INTO public.notifications (recipient_id, type, title, body, link_url, related_task_id, related_festival_id, is_read)
    VALUES
      (v_owner, 'festival_prep', 'Christmas Luxury Gifting prep opens today', 'Ten-day prep countdown started today. Generate prep tasks for the studio and storefront team.', '/festivals', NULL, v_fest_10d, false),
      (v_owner, 'overdue_digest', '2 overdue tasks need attention', 'Q4 influencer gifting list and warranty card insert copy are past their deadlines.', '/tasks?view=overdue', NULL, v_fest_active, false),
      (v_aarav, 'task_assigned', 'Assigned: Instagram reel — Heritage Chrono Watch', 'Film and upload 20s macro wrist-roll reel highlighting brushed steel bezel.', '/', v_task_watch, v_fest_active, false),
      (v_ananya, 'nudge', 'Urgent check: Reversible Leather Belts stock', 'Confirm 32mm and 35mm SKU inventory before evening dispatch.', '/', v_task_belts, v_fest_active, false);
  END IF;

  -- 6. Demo Automation History Logs
  IF NOT EXISTS (SELECT 1 FROM public.automation_logs) THEN
    INSERT INTO public.automation_logs (run_date, job_type, target_id, channel, status, details)
    VALUES
      (v_today - 4, 'festival_10d_reminder', v_fest_active, 'in_app', 'success', '{"festival_name": "Winter Atelier Showcase", "days_before": 10}'::jsonb),
      (v_today - 4, 'festival_task_generation', v_fest_active, 'in_app', 'success', '{"festival_name": "Winter Atelier Showcase", "created_count": 7}'::jsonb),
      (v_today - 1, 'overdue_digest', NULL, 'in_app', 'success', '{"overdue_count": 2}'::jsonb);
  END IF;
END $$;
