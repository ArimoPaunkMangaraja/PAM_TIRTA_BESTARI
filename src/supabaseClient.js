import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://yuwnkvqybkuymyqkskxwsupabase.co'
const supabaseAnonKey = 'sb_publishable_0uMN_bMjiJ_WKYxzV9WhPw_7MVSE-Vh'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
