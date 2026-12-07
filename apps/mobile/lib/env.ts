// On a physical device, set EXPO_PUBLIC_SUPABASE_URL to your machine's LAN IP (e.g. http://192.168.1.20:54321).
export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321';
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
