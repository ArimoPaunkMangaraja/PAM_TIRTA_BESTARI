import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://yuwnkvqybkuymyqkskxw.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl1d25rdnF5Ymt1eW15cWtza3h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3MTEwMzYsImV4cCI6MjExNDI4NzAzNn0.b0OMYY7jSaPr81EI8NfHxSU7Gdfwv2I60W9G_Gukd1g_0uMN_bMjiJ_WKYxzV9WhPw_7MVSE-Vh'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
