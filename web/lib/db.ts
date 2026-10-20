import postgres from "postgres";

// prepare: false is required by Supabase's connection pooler. One client per server process.
// Vercel freezes idle servers; a connection left open across a freeze can die silently and hang the next
// request (we saw 300 s timeouts). So close idle connections fast and never wait long to connect.
const g = globalThis as unknown as { sql?: postgres.Sql };
export const sql = (g.sql ??= postgres(process.env.DATABASE_URL!, {
  prepare: false,
  max: 5,
  idle_timeout: 5, // seconds
  max_lifetime: 60,
  connect_timeout: 10,
}));
