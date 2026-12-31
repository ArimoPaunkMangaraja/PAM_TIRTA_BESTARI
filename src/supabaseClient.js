import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://supabase.com/dashboard/project/yuwnkvqybkuymyqkskxw/sql/b52d6fc9-0a8a-40e0-851a-e6b158cb5da8'
const supabaseAnonKey = 'sb_publishable_0uMN_bMjiJ_WKYxzV9WhPw_7MVSE-Vh'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
