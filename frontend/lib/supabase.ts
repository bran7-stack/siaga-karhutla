import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

/**
 * Client Supabase untuk browser (Realtime + SELECT publik).
 * Mengembalikan null jika environment variable belum diisi, sehingga UI
 * dapat menampilkan mode demo tanpa crash saat build/dev.
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  // Abaikan nilai template dari .env.local.example agar tidak mencoba
  // terhubung dengan kredensial palsu.
  const isPlaceholder = (value: string) => /your-|xxxx|placeholder/i.test(value);
  if (isPlaceholder(url) || isPlaceholder(anonKey)) return null;

  try {
    cachedClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return cachedClient;
  } catch (error) {
    console.error("Gagal membuat Supabase client:", error);
    return null;
  }
}
