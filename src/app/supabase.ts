import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://yjrvjozptpypykchvilo.supabase.co';

const SUPABASE_KEY = 'sb_publishable_Wyh3kO6gWyI4-v2_z5ICtw_zStLr_Pr';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);