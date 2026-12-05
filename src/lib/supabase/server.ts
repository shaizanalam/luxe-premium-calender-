import { cache } from "react";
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

export const getServerAuthSession = cache(
  async (): Promise<{
    configured: boolean;
    userId: string | null;
    userEmail: string | null;
    avatarUrl: string | null;
  }> => {
    if (!isSupabaseConfigured()) {
      return {
        configured: false,
        userId: null,
        userEmail: null,
        avatarUrl: null,
      };
    }

    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore
      .getAll()
      .some((cookie) => cookie.name.startsWith("sb-"));

    if (!hasAuthCookie) {
      return { configured: true, userId: null, userEmail: null, avatarUrl: null };
    }

    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    const userMeta = claims?.user_metadata as
      | Record<string, unknown>
      | undefined;

    return {
      configured: true,
      userId: typeof claims?.sub === "string" ? claims.sub : null,
      userEmail: typeof claims?.email === "string" ? claims.email : null,
      avatarUrl:
        typeof userMeta?.avatar_url === "string" ? userMeta.avatar_url : null,
    };
  }
);

export const getAuthContext = cache(
  async (): Promise<{
    configured: boolean;
    schemaReady: boolean;
    userId: string | null;
    userEmail: string | null;
    member: TeamMember | null;
  }> => {
    const session = await getServerAuthSession();
    if (!session.configured) {
      return {
        configured: false,
        schemaReady: false,
        userId: null,
        userEmail: null,
        member: null,
      };
    }

    if (!session.userId) {
      const schemaReady = await checkSchemaReady();
      return {
        configured: true,
        schemaReady,
        userId: null,
        userEmail: null,
        member: null,
      };
    }

    const supabase = await createServerSupabaseClient();
    const { data: member, error } = await supabase
      .from("team_members")
      .select("*")
      .eq("auth_user_id", session.userId)
      .maybeSingle();

    const missingSchema = Boolean(
      error && (error.code === "PGRST205" || error.code === "42P01")
    );

    return {
      configured: true,
      schemaReady: !missingSchema,
      userId: session.userId,
      userEmail: session.userEmail,
      member: (member as TeamMember | null) ?? null,
    };
  }
);
