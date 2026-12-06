ALTER TABLE public.wears
  ADD COLUMN brand text NOT NULL DEFAULT '',
  ADD COLUMN affiliate_url text NOT NULL DEFAULT '';