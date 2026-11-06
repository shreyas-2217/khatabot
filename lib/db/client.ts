import postgres from "postgres";

export type Sql = ReturnType<typeof postgres>;

let client: Sql | null = null;

export function getDb(url: string): Sql {
  if (!client) {
    client = postgres(url, { max: 5, prepare: false, idle_timeout: 20 });
  }
  return client;
}

export async function closeDb(): Promise<void> {
  if (client) {
    await client.end({ timeout: 5 });
    client = null;
  }
}
