-- ============================================================================
-- Luxe Calendar — Seed Data (Luxe Premium Team, Templates, Festivals & Tasks)
-- Safe to run after supabase/schema.sql.
-- Tip: Replace the Owner email below with your own login email before signing up!
-- ============================================================================

DO $$
BEGIN
  -- 1. Team Members
  INSERT INTO public.team_members (name, email, phone, department, role, active)
  VALUES
    ('Aarav Agrawal', 'aarav.agrawal@luxepremium.in', '917898680773', 'Management', 'Owner', true),
    ('Yash Agrawal', 'yash.agrawal@luxepremium.in', '919244591716', 'Design', 'Manager', true),
    ('Sparsh Budhwani', 'sparsh.budhwani@luxepremium.in', '917880046609', 'Social Media', 'Team Member', true),
    ('J. Netra Rao', 'netra.rao@luxepremium.in', '918878212325', 'Marketing', 'Team Member', true),
    ('Shaizan Alam', 'shaizan.alam@luxepremium.in', '919109037737', 'Management', 'Manager', true),
    ('Abhineet Chouhan', 'abhineet.chouhan@luxepremium.in', '919202610515', 'Management', 'Owner', true)
  ON CONFLICT (email) DO NOTHING;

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
END $$;
