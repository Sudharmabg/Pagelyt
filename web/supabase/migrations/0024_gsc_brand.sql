-- Search Console brand terms: the words that make a search a "brand" search for this site. null = Pagelyt's guess
-- from the domain name; an owner-edited list replaces the guess.
alter table public.google_links
  add column if not exists brand_terms text[];
