-- Reference only. These same tables were already created in the connected Supabase project.
-- No need to run this script again unless setting up a different blank database.
CREATE TABLE IF NOT EXISTS public.users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(80) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.watchlist (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    tmdb_id INTEGER NOT NULL CHECK (tmdb_id > 0),
    status VARCHAR(20) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'watched')),
    rating INTEGER CHECK (rating BETWEEN 1 AND 10),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_movie UNIQUE (user_id, tmdb_id)
);
CREATE INDEX IF NOT EXISTS idx_watchlist_user_id ON public.watchlist(user_id);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
-- Private REST API access through authenticated Flask is the initial design.
-- Do not expose these private tables directly through Supabase Data API.
REVOKE ALL ON TABLE public.users, public.watchlist FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.users_id_seq, public.watchlist_id_seq FROM anon, authenticated;
