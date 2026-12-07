"use server";
import { redirect } from "next/navigation";
import { loginSchema } from "@werkpilot/shared";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: "invalidCredentials" };
  }
  redirect(safeNext(formData.get("next")?.toString()));
}
