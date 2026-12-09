-- Führe dieses Skript in deinem Supabase "SQL Editor" aus

ALTER TABLE public.tickets ADD COLUMN show_stock_in_frontend BOOLEAN DEFAULT false;
