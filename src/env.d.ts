interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  /** 'true' only for the first login (creates the user); default false. */
  readonly PUBLIC_ALLOW_SIGNUP?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
