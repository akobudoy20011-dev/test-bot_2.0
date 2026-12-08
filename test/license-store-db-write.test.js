"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createLicenseStore } = require("../license-store");

test("Neon registry writes only changed rows and never replays historical events", async () => {
  const previous = {
    ECLIPSE_LICENSE_DATABASE_URL: process.env.ECLIPSE_LICENSE_DATABASE_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    ECLIPSE_SECURITY_DATA_DIR: process.env.ECLIPSE_SECURITY_DATA_DIR,
  };
  process.env.ECLIPSE_LICENSE_DATABASE_URL = "postgres://license-test.invalid/db";
  delete process.env.DATABASE_URL;

  const statements = [];
  let connects = 0;
  class FakePool {
    async query(sql) {
      if (/SELECT value FROM eclipse_license_meta WHERE key = 'owner_installation_id'/.test(sql)) {
        return { rows: [{ value: "11111111-1111-4111-8111-111111111111" }] };
      }
      if (/SELECT installation_id, data FROM eclipse_license_installations/.test(sql)) return { rows: [] };
      if (/SELECT event_id, at, event_type, details FROM eclipse_license_events/.test(sql)) return { rows: [] };
      if (/SELECT value FROM eclipse_license_meta WHERE key = 'license_settings'/.test(sql)) return { rows: [] };
      return { rows: [] };
    }
    async connect() {
      connects += 1;
      return {
        async query(sql, params) { statements.push({ sql, params }); return { rows: [] }; },
        release() {},
      };
    }
    async end() {}
  }

  try {
    const store = createLicenseStore({ Pool: FakePool });
    await store.initialize(true);
    const registry = await store.readRegistry();
    registry.installations["22222222-2222-4222-8222-222222222222"] = {
      installation_id: "22222222-2222-4222-8222-222222222222",
      app: "mess-bot",
      status: "approved",
    };
    registry.events.push({
      id: "event-1",
      at: "2026-12-08T00:00:00.000Z",
      type: "installation-discovered",
      installation_id: "22222222-2222-4222-8222-222222222222",
    });

    await store.writeRegistry(registry);
    assert.equal(connects, 1);
    assert.equal(statements.filter(item => /jsonb_to_recordset/.test(item.sql)).length, 2);
    assert.equal(statements.some(item => /INSERT INTO eclipse_license_events \(event_id, at, event_type, details\) VALUES/.test(item.sql)), false);

    const writeCount = statements.length;
    await store.writeRegistry(registry);
    assert.equal(connects, 1, "an unchanged heartbeat must not open another Neon transaction");
    assert.equal(statements.length, writeCount, "an unchanged heartbeat must not replay installations or event history");
    await store.close();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
