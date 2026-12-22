// Optional Cloudflare D1 storage adapter. Use with the same handleApi function
// when running the API in a Worker instead of the local Node server.
export function createD1Storage(db) {
  return {
    async create(key, trip) {
      await db.prepare("INSERT INTO trips(token,version,payload) VALUES (?,1,?)")
        .bind(key, JSON.stringify(trip)).run();
    },
    async read(key) {
      const row = await db.prepare("SELECT version,payload FROM trips WHERE token=?").bind(key).first();
      return row ? {version: row.version, trip: JSON.parse(row.payload)} : null;
    },
    async update(key, version, trip) {
      const result = await db.prepare("UPDATE trips SET version=version+1,payload=? WHERE token=? AND version=?")
        .bind(JSON.stringify(trip), key, version).run();
      if (result.meta.changes) return "ok";
      return await db.prepare("SELECT 1 FROM trips WHERE token=?").bind(key).first() ? "conflict" : "missing";
    }
  };
}
