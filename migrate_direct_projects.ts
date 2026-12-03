import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('Supabase URL or Key missing')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function migrate() {
  const { data, error } = await supabase
    .from('projects')
    .update({ status: 'active' })
    .eq('implementation_type', 'direct')
    .eq('status', 'pre_start')

  if (error) {
    console.error('Error updating projects:', error)
  } else {
    console.log('Projects updated:', data)
  }
}

migrate()
