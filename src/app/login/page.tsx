import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkSchemaReady } from "@/lib/supabase/server";
import { SetupGuide } from "@/components/setup/SetupGuide";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupGuide />;
  }

  const schemaReady = await checkSchemaReady();
  if (!schemaReady) {
    return <SetupGuide mode="schema" />;
  }

  const params = await searchParams;
  return <LoginForm initialError={params.error} />;
}
