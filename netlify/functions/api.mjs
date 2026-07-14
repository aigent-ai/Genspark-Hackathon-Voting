import { getStore } from "@netlify/blobs";

const STORE_NAME = "hackathon";
const KEY_PROJ   = "projects";
const KEY_VOTES  = "votes";
const KEY_PW     = "password";
const DEF_PW     = "genspark2026";

// ── CORS headers ──────────────────────────────────────────
const cors = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

function res(statusCode, body) {
  return { statusCode, headers: cors, body: JSON.stringify(body) };
}

// ── Handler ───────────────────────────────────────────────
export default async (req, context) => {
  // Preflight
  if (req.method === "OPTIONS") return new Response("", { status: 204, headers: cors });

  const store = getStore(STORE_NAME);
  const url   = new URL(req.url);
  const action = url.searchParams.get("action");

  try {
    // ── GET data ─────────────────────────────────────────
    if (req.method === "GET") {
      if (action === "load") {
        const [projRaw, votesRaw] = await Promise.all([
          store.get(KEY_PROJ),
          store.get(KEY_VOTES),
        ]);
        return new Response(JSON.stringify({
          projects: projRaw ? JSON.parse(projRaw) : [],
          votes:    votesRaw ? JSON.parse(votesRaw) : [],
        }), { status: 200, headers: cors });
      }
    }

    // ── POST actions ─────────────────────────────────────
    if (req.method === "POST") {
      const body = await req.json();

      // Save projects (admin only)
      if (action === "save-projects") {
        const storedPw = await store.get(KEY_PW) || DEF_PW;
        if (body.password !== storedPw) return new Response(JSON.stringify({ error: "비밀번호가 틀렸습니다." }), { status: 401, headers: cors });
        await store.set(KEY_PROJ, JSON.stringify(body.projects));
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: cors });
      }

      // Submit vote
      if (action === "vote") {
        const votesRaw = await store.get(KEY_VOTES);
        const votes = votesRaw ? JSON.parse(votesRaw) : [];
        const dup = votes.find(v => v.voter.toLowerCase() === body.voter.toLowerCase());
        if (dup) return new Response(JSON.stringify({ error: "already_voted", vote: dup }), { status: 409, headers: cors });
        votes.push({ voter: body.voter, r1: body.r1, r2: body.r2, r3: body.r3, ts: new Date().toISOString() });
        await store.set(KEY_VOTES, JSON.stringify(votes));
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: cors });
      }

      // Delete single vote (admin)
      if (action === "delete-vote") {
        const storedPw = await store.get(KEY_PW) || DEF_PW;
        if (body.password !== storedPw) return new Response(JSON.stringify({ error: "비밀번호가 틀렸습니다." }), { status: 401, headers: cors });
        const votesRaw = await store.get(KEY_VOTES);
        const votes = votesRaw ? JSON.parse(votesRaw) : [];
        votes.splice(body.index, 1);
        await store.set(KEY_VOTES, JSON.stringify(votes));
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: cors });
      }

      // Reset votes (admin)
      if (action === "reset-votes") {
        const storedPw = await store.get(KEY_PW) || DEF_PW;
        if (body.password !== storedPw) return new Response(JSON.stringify({ error: "비밀번호가 틀렸습니다." }), { status: 401, headers: cors });
        await store.set(KEY_VOTES, JSON.stringify([]));
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: cors });
      }

      // Change password (admin)
      if (action === "change-pw") {
        const storedPw = await store.get(KEY_PW) || DEF_PW;
        if (body.oldPassword !== storedPw) return new Response(JSON.stringify({ error: "현재 비밀번호가 틀렸습니다." }), { status: 401, headers: cors });
        await store.set(KEY_PW, body.newPassword);
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: cors });
      }

      // Verify password (admin login check)
      if (action === "verify-pw") {
        const storedPw = await store.get(KEY_PW) || DEF_PW;
        const ok = body.password === storedPw;
        return new Response(JSON.stringify({ ok }), { status: ok ? 200 : 401, headers: cors });
      }
    }

    return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: cors });

  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: cors });
  }
};

export const config = { path: "/api" };
