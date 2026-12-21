-- ==============================================================================
-- SUPABASE POSTGRESQL SCHEMA FOR MATKLAR (RECIPE & MEAL PLANNER)
-- Klistra in hela detta skript i Supabase SQL Editor och klicka på "Run".
-- ==============================================================================

-- 1. Skapa tabell för Hushåll
CREATE TABLE IF NOT EXISTS public.households (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  join_code TEXT UNIQUE NOT NULL,
  creator_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Säkerställ att creator_id finns även om tabellen redan skapats
ALTER TABLE public.households ADD COLUMN IF NOT EXISTS creator_id TEXT;

-- 2. Skapa tabell för Profiler / Medlemmar
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  avatar_emoji TEXT DEFAULT '🧑‍🍳',
  role_title TEXT DEFAULT 'Medlem',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Säkerställ att role_title finns även om tabellen redan skapats
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role_title TEXT DEFAULT 'Medlem';

-- 3. Skapa tabell för Recept
CREATE TABLE IF NOT EXISTS public.recipes (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  cover_image_url TEXT,
  recipe_document_url TEXT,
  source_url TEXT,
  source_type TEXT DEFAULT 'manual',
  servings INTEGER DEFAULT 4,
  category TEXT DEFAULT 'Middag',
  subcategory TEXT DEFAULT '',
  rating INTEGER DEFAULT 5,
  is_favorite BOOLEAN DEFAULT false,
  notes TEXT DEFAULT '',
  ingredients JSONB DEFAULT '[]'::jsonb,
  instructions JSONB DEFAULT '[]'::jsonb,
  prep_time_minutes INTEGER DEFAULT 15,
  cook_time_minutes INTEGER DEFAULT 20,
  tags JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Skapa tabell för Veckoplan
CREATE TABLE IF NOT EXISTS public.meal_plans (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  day_name TEXT NOT NULL,
  lunch_recipe_id TEXT,
  dinner_recipe_id TEXT,
  custom_lunch TEXT DEFAULT '',
  custom_dinner TEXT DEFAULT '',
  dinner_extras JSONB DEFAULT '[]'::jsonb,
  dinner_servings INTEGER,
  lunch_servings INTEGER,
  custom_lunch_subcategories JSONB DEFAULT '[]'::jsonb,
  custom_dinner_subcategories JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Fler rätter till middagen (t.ex. röror till bakpotatis), för tabeller skapade före 1.0.220
ALTER TABLE public.meal_plans ADD COLUMN IF NOT EXISTS dinner_extras JSONB DEFAULT '[]'::jsonb;
-- Portionerna för middag och lunch, så att de synkas i hushållet (1.0.222)
ALTER TABLE public.meal_plans ADD COLUMN IF NOT EXISTS dinner_servings INTEGER;
ALTER TABLE public.meal_plans ADD COLUMN IF NOT EXISTS lunch_servings INTEGER;
-- Underkategorier för egna måltider (t.ex. Sushi som Fisk), så att de räknas i statistiken (1.0.246)
ALTER TABLE public.meal_plans ADD COLUMN IF NOT EXISTS custom_lunch_subcategories JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.meal_plans ADD COLUMN IF NOT EXISTS custom_dinner_subcategories JSONB DEFAULT '[]'::jsonb;

-- 5. Skapa tabell för Inköpslista
CREATE TABLE IF NOT EXISTS public.shopping_items (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount NUMERIC,
  unit TEXT DEFAULT '',
  aisle TEXT DEFAULT 'Övrigt',
  is_pantry_staple BOOLEAN DEFAULT false,
  checked BOOLEAN DEFAULT false,
  recipe_source TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5b. Sparade inköpslistor utöver huvudlistan. Varorna i dem har listans id i list_id.
ALTER TABLE public.shopping_items ADD COLUMN IF NOT EXISTS list_id TEXT;

CREATE TABLE IF NOT EXISTS public.shopping_lists (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Skapa tabell för Alltid ha hemma (Pantry Items)
CREATE TABLE IF NOT EXISTS public.pantry_items (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount NUMERIC,
  unit TEXT DEFAULT '',
  aisle TEXT DEFAULT 'Skafferi',
  is_out_of_stock BOOLEAN DEFAULT false,
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6b. Skapa tabell för valda kategorier på varor i inköpslistan
CREATE TABLE IF NOT EXISTS public.aisle_overrides (
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  ingredient_key TEXT NOT NULL,
  aisle TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (household_id, ingredient_key)
);

-- 6c. Skapa tabell för hushållets egna högtider (vilka som är urbockade i filtret sparas bara på telefonen)
CREATE TABLE IF NOT EXISTS public.household_holidays (
  household_id TEXT PRIMARY KEY REFERENCES public.households(id) ON DELETE CASCADE,
  custom JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Skapa tabell för Anslutningsförfrågningar (Join Requests)
CREATE TABLE IF NOT EXISTS public.household_join_requests (
  id TEXT PRIMARY KEY,
  household_id TEXT REFERENCES public.households(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Aktivera säkerhet (Row Level Security - RLS)
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pantry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aisle_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_join_requests ENABLE ROW LEVEL SECURITY;

-- Tillåt läsning och skrivning för hushållsmedlemmar
CREATE POLICY "Allow access to household data" ON public.households FOR ALL USING (true);
CREATE POLICY "Allow access to profiles" ON public.profiles FOR ALL USING (true);
CREATE POLICY "Allow access to recipes" ON public.recipes FOR ALL USING (true);
CREATE POLICY "Allow access to meal plans" ON public.meal_plans FOR ALL USING (true);
CREATE POLICY "Allow access to shopping items" ON public.shopping_items FOR ALL USING (true);
CREATE POLICY "Allow access to pantry items" ON public.pantry_items FOR ALL USING (true);
CREATE POLICY "Allow access to aisle overrides" ON public.aisle_overrides FOR ALL USING (true);
CREATE POLICY "Allow access to household holidays" ON public.household_holidays FOR ALL USING (true);
CREATE POLICY "Allow access to shopping lists" ON public.shopping_lists FOR ALL USING (true);
CREATE POLICY "Allow access to join requests" ON public.household_join_requests FOR ALL USING (true);

-- Aktivera Realtid (Supabase Realtime) för direkt synk över WebSockets
ALTER PUBLICATION supabase_realtime ADD TABLE public.recipes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_plans;
ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pantry_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.aisle_overrides;
ALTER PUBLICATION supabase_realtime ADD TABLE public.household_holidays;
ALTER PUBLICATION supabase_realtime ADD TABLE public.shopping_lists;
ALTER PUBLICATION supabase_realtime ADD TABLE public.households;
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE public.household_join_requests;

-- Skapa lagringsbucket för receptfoton och dokument
INSERT INTO storage.buckets (id, name, public) 
VALUES ('recipe-media', 'recipe-media', true)
ON CONFLICT (id) DO NOTHING;

-- Bara JPEG-bilder upp till 2 MB. Appen komprimerar bilder till några hundra kB innan de laddas upp.
UPDATE storage.buckets
SET file_size_limit = 2097152, allowed_mime_types = ARRAY['image/jpeg']
WHERE id = 'recipe-media';

-- Bilderna visas via sina publika adresser, som inte kräver någon regel.
-- Appen lägger bara till nya filer, så det är det enda som tillåts:
-- ingen kan lista, skriva över eller radera filer.
DROP POLICY IF EXISTS "Public Access for Recipe Media" ON storage.objects;
DROP POLICY IF EXISTS "Upload recipe images" ON storage.objects;
CREATE POLICY "Upload recipe images" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'recipe-media'
    AND name ~ '^(covers/recipe|documents/doc)_[0-9]+_[a-z0-9]+\.jpg$'
  );
