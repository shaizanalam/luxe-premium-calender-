import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found");
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "Luxe@2026!";

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabaseAdmin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  const { data: members, error: memErr } = await supabaseAdmin
    .from("team_members")
    .select("id, name, email, role, auth_user_id")
    .order("role");

  if (memErr) {
    throw new Error(`Failed loading team_members: ${memErr.message}`);
  }

  const { data: usersPage, error: usersErr } =
    await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (usersErr) {
    throw new Error(`Failed listing auth users: ${usersErr.message}`);
  }

  const byEmail = new Map(
    usersPage.users.map((u) => [(u.email ?? "").toLowerCase(), u])
  );

  for (const member of members ?? []) {
    const emailLower = member.email.toLowerCase();
    let user = byEmail.get(emailLower);

    if (!user) {
      const { data: created, error: createErr } =
        await supabaseAdmin.auth.admin.createUser({
          email: member.email,
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: { full_name: member.name },
        });
      if (createErr) {
        console.error(`Failed creating ${member.email}:`, createErr.message);
        continue;
      }
      user = created.user;
      console.log(`Created Auth user: ${member.email} (${member.role})`);
    } else {
      console.log(`Auth user exists: ${member.email} (${member.role})`);
    }

    if (user && member.auth_user_id !== user.id) {
      await supabaseAdmin
        .from("team_members")
        .update({ auth_user_id: user.id })
        .eq("id", member.id);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
