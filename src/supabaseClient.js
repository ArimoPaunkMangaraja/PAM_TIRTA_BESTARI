import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://yuwnkvqybkuymyqkskxw.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_0uMN_bMjiJ_WKYxzV9WhPw_7MVSE-Vh'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
