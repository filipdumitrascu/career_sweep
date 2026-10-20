import postgres from "postgres";

// prepare: false is required by Supabase's connection pooler. One client per server process.
const g = globalThis as unknown as { sql?: postgres.Sql };
export const sql = (g.sql ??= postgres(process.env.DATABASE_URL!, { prepare: false, max: 5 }));
