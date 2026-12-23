import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({ role: null as string | null, deletes: 0 }));

const service = vi.hoisted(() => () => ({
  from: (table: string) => {
    if (table === "memberships") {
      const query = { select: () => query, eq: () => query, then: (done: (r: unknown) => void) => done({ data: state.role ? [{ roles: { name: state.role } }] : [], error: null }) };
      return query;
    }
    const result = Promise.resolve({ data: [{ id: "x" }], error: null });
    const query = Object.assign(result, { eq: () => query, in: () => query, select: () => query });
    return { delete: () => { state.deletes += 1; return query; } };
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u1", email: "staff@example.com" } }, error: null }) } }),
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: service }));
vi.mock("@supabase/supabase-js", () => ({ createClient: service }));

import { DELETE } from "./[id]/route";
import { POST } from "./bulk-delete/route";

const ID = "11111111-1111-4111-8111-111111111111";
const deleteOne = () => DELETE(new NextRequest(`https://admin.example.com/api/leads/${ID}`, { method: "DELETE" }), { params: { id: ID } });
const deleteMany = () => POST(new NextRequest("https://admin.example.com/api/leads/bulk-delete", { method: "POST", body: JSON.stringify({ ids: [ID] }) }));

describe("who can delete orders", () => {
  beforeEach(() => { state.deletes = 0; });

  test.each(["admin", "manager"])("%s can", async (role) => {
    state.role = role;
    expect((await deleteOne()).status).toBe(200);
    expect((await deleteMany()).status).toBe(200);
    expect(state.deletes).toBe(2);
  });

  test.each(["sewer", "seamstress", "viewer", null])("%s cannot, and nothing is deleted", async (role) => {
    state.role = role;
    expect((await deleteOne()).status).toBe(403);
    expect((await deleteMany()).status).toBe(403);
    expect(state.deletes).toBe(0);
  });
});
