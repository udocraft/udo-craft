import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({ roles: ["manager"], created: 0, memberships: 0 }));

vi.mock("@/lib/authz/guard", () => ({ requireAdminPermission: async () => ({ ok: true, user: { id: "a1", email: "admin@example.com" } }) }));
vi.mock("@/lib/authz/audit", () => ({ logAdminAuditEvent: async () => {} }));
vi.mock("@/lib/email/send", () => ({ sendInviteEmail: async () => {} }));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    auth: { admin: {
      createUser: async () => { state.created += 1; return { data: { user: { id: "u1" } }, error: null }; },
      updateUserById: async () => ({ data: { user: { id: "u1", email: "person@example.com" } }, error: null }),
    } },
    from: (table: string) => ({
      select: () => ({ eq: (_: string, name: string) => ({ maybeSingle: async () => ({ data: state.roles.includes(name) ? { id: `role-${name}` } : null, error: null }) }) }),
      update: () => ({ eq: async () => ({ error: null }) }),
      upsert: async () => { if (table === "memberships") state.memberships += 1; return { error: null }; },
    }),
  }),
}));

import { POST } from "./route";
import { PATCH } from "./[id]/route";

const send = (method: string, body: unknown) => new NextRequest("https://admin.example.com/api/users", { method, body: JSON.stringify(body) });

describe("staff roles", () => {
  beforeEach(() => { state.created = 0; state.memberships = 0; });

  test("adding a person with a role the database lacks creates no login", async () => {
    expect((await POST(send("POST", { email: "new@example.com", role: "viewer" }))).status).toBe(400);
    expect(state.created).toBe(0);
  });

  test("adding a person with a known role works", async () => {
    expect((await POST(send("POST", { email: "new@example.com", role: "manager" }))).status).toBe(201);
    expect([state.created, state.memberships]).toEqual([1, 1]);
  });

  test("saving only a name gives no access", async () => {
    expect((await PATCH(send("PATCH", { full_name: "Нове ім'я", role: "" }), { params: Promise.resolve({ id: "u1" }) })).status).toBe(200);
    expect(state.memberships).toBe(0);
  });
});
