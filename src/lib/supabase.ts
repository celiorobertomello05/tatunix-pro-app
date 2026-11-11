import "react-native-url-polyfill/auto";
import { AppState, Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured } from "../config/env";
import { secureSessionStorage } from "./secureStorage";

/**
 * Cliente único do Supabase. Usa apenas a chave pública (anon); quem protege
 * os dados é o RLS no banco. A sessão fica no Keystore (Android) e, na web,
 * só em memória — nunca em localStorage.
 */
export const supabase = isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        storage: secureSessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    })
  : null;

// No celular, renova o token só com o app em primeiro plano, como recomenda o Supabase.
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function requireSupabase() {
  if (!supabase) {
    throw new Error("SUPABASE_NAO_CONFIGURADO");
  }
  return supabase;
}
