import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { TeamMember } from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component where setting cookies is a no-op
          }
        },
      },
    }
  );
}

export async function checkSchemaReady(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("team_members")
      .select("id")
      .limit(1);
    if (error && (error.code === "PGRST205" || error.code === "42P01")) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export async function getAuthContext(): Promise<{
  configured: boolean;
  schemaReady: boolean;
  userId: string | null;
  userEmail: string | null;
  member: TeamMember | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      schemaReady: false,
      userId: null,
      userEmail: null,
      member: null,
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const schemaReady = await checkSchemaReady();
    return {
      configured: true,
      schemaReady,
      userId: null,
      userEmail: null,
      member: null,
    };
  }

  const { data: member, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const missingSchema = Boolean(
    error && (error.code === "PGRST205" || error.code === "42P01")
  );

  return {
    configured: true,
    schemaReady: !missingSchema,
    userId: user.id,
    userEmail: user.email ?? null,
    member: (member as TeamMember | null) ?? null,
  };
}
