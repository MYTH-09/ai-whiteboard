import { createServer, type IncomingMessage } from "node:http";
import { fixtureAdminKey, fixturePassword, fixturePort } from "./settings";

const time = "2026-01-01T12:00:00.000Z";
const accounts = ["owner", "editor", "viewer"].map((name, index) => ({
  id: `90000000-0000-4000-8000-00000000000${index + 1}`,
  email: `${name}@example.test`, role: "authenticated", aud: "authenticated",
  app_metadata: { provider: "email" }, user_metadata: { display_name: name }, created_at: time,
}));
const accountsById = new Map(accounts.map((account) => [account.id, account]));
const expireAt = Math.floor(Date.now() / 1000) + 3600;
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const tokens = new Map<string, (typeof accounts)[number]>();

type Board = { id: string; owner_id: string; title: string; created_at: string; updated_at: string; thumbnail_path: null; thumbnail_version: null };
type Member = { board_id: string; user_id: string; role: "editor" | "viewer"; access_version: string };
const boards = new Map<string, Board>();
const memberships = new Map<string, Map<string, Member>>();
let nextId = 0;
const id = () => `23400000-0000-4000-8000-${String(++nextId).padStart(12, "0")}`;

async function body(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

export function startSupabaseFixture() {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const token = request.headers.authorization?.replace(/^Bearer /, "");
    const user = token ? tokens.get(token) : undefined;
    const privileged = request.headers.apikey === fixtureAdminKey;
    const filter = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, "");
    const json = (data: unknown, status = 200) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(data));
    };
    const rows = (data: unknown[]) => {
      if (request.headers.accept?.includes("application/vnd.pgrst.object+json")) {
        return data.length === 1 ? json(data[0]) : json({ code: "PGRST116" }, 406);
      }
      return json(data);
    };
    const currentRole = (board: Board, userId: string | undefined) =>
      userId && (board.owner_id === userId ? "owner" : memberships.get(board.id)?.get(userId)?.role);
    const isOwner = (boardId: string, requesterId: unknown) => boards.get(boardId)?.owner_id === requesterId && Boolean(requesterId);

    try {
      if (url.pathname === "/auth/v1/token" && request.method === "POST") {
        const input = await body(request);
        const account = accounts.find(({ email }) => email === input.email);
        if (!account || input.password !== fixturePassword) {
          return json({ code: "invalid_credentials", message: "Invalid credentials" }, 400);
        }
        const session = [
          encode({ alg: "HS256", typ: "JWT" }),
          encode({ sub: account.id, aud: "authenticated", role: "authenticated", exp: expireAt, jti: id() }),
          "fixture",
        ].join(".");
        tokens.set(session, account);
        return json({ access_token: session, expires_in: 3600, refresh_token: id(), token_type: "bearer", user: account });
      }
      if (url.pathname === "/auth/v1/user") {
        return user ? json(user) : json({ message: "Authentication required" }, 401);
      }
      if (url.pathname === "/auth/v1/logout" && request.method === "POST" && token) {
        tokens.delete(token);
        return response.writeHead(204).end();
      }
      if (!privileged && !user) return json({ message: "Authentication required" }, 401);
      if (url.pathname === "/rest/v1/boards") {
        const boardId = filter("id");
        const selected = url.searchParams.get("select") ?? "";
        const board = boardId ? boards.get(boardId) : undefined;
        if (request.method === "GET") {
          const visible = [...boards.values()].filter((entry) =>
            (!boardId || boardId === entry.id) && (privileged || currentRole(entry, user?.id)));
          return rows(visible.map((entry) => {
            const member = memberships.get(entry.id)?.get(filter("board_members.user_id") ?? "");
            return selected.includes("board_members(") ? { ...entry, board_members: member ? [member] : [] } : entry;
          }));
        }
        if (request.method === "POST" && user) {
          const input = await body(request);
          if (user.id !== input.owner_id || typeof input.title !== "string") return json({ code: "42501" }, 403);
          const created = { id: id(), owner_id: user.id, title: input.title, created_at: time, updated_at: time, thumbnail_path: null, thumbnail_version: null };
          boards.set(created.id, created);
          memberships.set(created.id, new Map());
          return rows([created]);
        }
        if (request.method === "PATCH" && board && user?.id === board.owner_id && filter("owner_id") === user.id) {
          board.title = (await body(request)).title;
          return rows([board]);
        }
        if (request.method === "DELETE" && board && privileged && filter("owner_id") === board.owner_id) {
          boards.delete(board.id);
          memberships.delete(board.id);
          return rows([{ id: board.id }]);
        }
        return rows([]);
      }
      if (url.pathname === "/rest/v1/board_members") {
        const boardId = filter("board_id") ?? "";
        const memberId = filter("user_id") ?? "";
        const members = memberships.get(boardId);
        const member = members?.get(memberId);
        if (request.method === "GET") {
          return rows(member && (privileged || user?.id === memberId || isOwner(boardId, user?.id)) ? [member] : []);
        }
        if (request.method === "POST" && user) {
          const input = await body(request);
          const roster = memberships.get(input.board_id);
          if (!roster || !isOwner(input.board_id, user.id) || user.id === input.user_id ||
              !accountsById.has(input.user_id) || !["editor", "viewer"].includes(input.role)) {
            return json({ code: "42501" }, 403);
          }
          if (roster.has(input.user_id)) return json({ code: "23505" }, 409);
          roster.set(input.user_id, { board_id: input.board_id, user_id: input.user_id, role: input.role, access_version: id() });
          return response.writeHead(201).end();
        }
        if (!member || !isOwner(boardId, user?.id)) return rows([]);
        if (request.method === "PATCH") {
          const { role } = await body(request);
          if (role !== "viewer" && role !== "editor") return json({ code: "23514" }, 400);
          if (role !== member.role) Object.assign(member, { role, access_version: id() });
          return rows([{ user_id: memberId }]);
        }
        if (request.method === "DELETE") {
          members?.delete(memberId);
          return rows([{ user_id: memberId }]);
        }
      }
      if (privileged && url.pathname.startsWith("/rest/v1/rpc/")) {
        const input = await body(request);
        const rpc = url.pathname.split("/").pop();
        if (rpc === "lookup_board_member_email") {
          const account = accounts.find((person) => person.email === input.p_email);
          const status = isOwner(input.p_board_id, input.p_requester_id) ? (account ? "found" : "missing") : "denied";
          return rows([{ status, user_id: status === "found" ? account?.id : null }]);
        }
        if (rpc === "list_board_member_emails") {
          if (!isOwner(input.p_board_id, input.p_requester_id)) return rows([]);
          const roster = memberships.get(input.p_board_id);
          return rows(accounts.flatMap((account) => {
            const role = account.id === input.p_requester_id ? "owner" : roster?.get(account.id)?.role;
            return role ? [{ user_id: account.id, email: account.email, role }] : [];
          }));
        }
        if (rpc === "acquire_ai_request") {
          return json(accountsById.has(input.p_user_id) ? id() : null);
        }
        if (rpc === "release_ai_request") return json(null);
      }
      if (url.pathname === "/storage/v1/object/list/board-thumbnails" && privileged) return json([]);
      // Thumbnail exports are best effort. This suite does not emulate binary Storage uploads/signing.
      return json({ message: "Unsupported fixture operation" }, 404);
    } catch {
      json({ message: "Fixture request failed" }, 500);
    }
  });
  return new Promise<typeof server>((resolve, reject) => {
    server.once("error", reject);
    server.listen(fixturePort, "127.0.0.1", () => resolve(server));
  });
}
