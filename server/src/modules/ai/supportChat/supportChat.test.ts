import test from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { ApiError } from "../../../utils/ApiError.js";
import { supportChatMessageSchema } from "./supportChat.validation.js";
import { SupportChatService, buildContents } from "./supportChat.service.js";
import type {
  ISupportConversation,
  SupportChatStreamEvent,
  SupportContext,
} from "./supportChat.interface.js";

const workerContext: SupportContext = {
  role: "worker",
  fullName: "Alice Johnson",
  profileCompletion: 60,
  minimumCompletionToApply: 80,
  canApplyToJobs: false,
  missingProfileSections: ["Resume upload", "Education"],
  skills: ["Node.js"],
  preferredJobTypes: [],
  preferredWorkTypes: [],
  preferredLocations: [],
  resumeCount: 0,
  savedJobsCount: 0,
  totalApplications: 0,
  applicationsByStatus: {},
  recentApplications: [],
};

const employerContext: SupportContext = {
  role: "employer",
  fullName: "Peter Anderson",
  companyName: "TechCorp GmbH",
  verificationStatus: "pending",
  totalJobs: 0,
  totalViews: 0,
  jobsByStatus: {},
  totalApplications: 0,
  applicationsByStatus: {},
  topJobsByApplications: [],
  recentJobs: [],
};

const makeRepo = () => {
  const store = new Map<string, ISupportConversation>();
  return {
    store,
    create: async (d: { userId: string; userRole: "worker" | "employer" }) => {
      const c: ISupportConversation = {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(d.userId),
        userRole: d.userRole,
        title: "New conversation",
        messages: [],
        lastMessageAt: new Date(),
      };
      store.set(String(c._id), c);
      return c;
    },
    findOwned: async (userId: string, id: string) => {
      const c = store.get(id);
      return c && String(c.userId) === userId ? c : null;
    },
    listByUser: async () => [],
    appendMessages: async (
      userId: string,
      id: string,
      messages: { role: "user" | "assistant"; content: string }[],
      title?: string,
    ) => {
      const c = store.get(id);
      if (!c || String(c.userId) !== userId) return null;
      c.messages.push(...messages.map((m) => ({ ...m, _id: new Types.ObjectId() })));
      if (title) c.title = title;
      return c;
    },
    clearMessages: async () => null,
    deleteOwned: async (_u: string, id: string) => store.delete(id),
    pruneOldest: async () => undefined,
  };
};

const noCache = { get: async () => null, set: async () => undefined };

const makeService = (
  repo: ReturnType<typeof makeRepo>,
  opts: {
    streamer?: unknown;
    contextFails?: boolean;
  } = {},
) => {
  const captured: { systemInstruction: string; roles: string[] }[] = [];
  const streamer =
    opts.streamer ??
    (async function* (req: { systemInstruction: string; contents: { role: string }[] }) {
      captured.push({
        systemInstruction: req.systemInstruction,
        roles: req.contents.map((c) => c.role),
      });
      yield "Hello ";
      yield "there.";
    } as never);
  const service = new SupportChatService(
    repo as never,
    {
      getWorkerContext: async () => {
        if (opts.contextFails) throw new Error("db down");
        return workerContext;
      },
      getEmployerContext: async () => {
        if (opts.contextFails) throw new Error("db down");
        return employerContext;
      },
    } as never,
    streamer as never,
    noCache as never,
  );
  return { service, captured };
};

const collect = async (gen: AsyncGenerator<SupportChatStreamEvent, void, undefined>) => {
  const events: SupportChatStreamEvent[] = [];
  for await (const e of gen) events.push(e);
  return events;
};

const worker = (id = new Types.ObjectId().toString()) => ({ userId: id, role: "worker" as const });
const employer = (id = new Types.ObjectId().toString()) => ({ userId: id, role: "employer" as const });

test("validation rejects empty, oversized and unknown fields", () => {
  assert.equal(supportChatMessageSchema.safeParse({ message: "   " }).success, false);
  assert.equal(supportChatMessageSchema.safeParse({ message: "a".repeat(2001) }).success, false);
  assert.equal(supportChatMessageSchema.safeParse({ message: "hi", extra: 1 }).success, false);
  assert.equal(supportChatMessageSchema.safeParse({ message: "hi", conversationId: "nope" }).success, false);
  assert.equal(supportChatMessageSchema.safeParse({ message: " hi " }).data?.message, "hi");
});

test("worker: streams meta, chunks, done; persists both turns with a title; uses worker context", async () => {
  const repo = makeRepo();
  const { service, captured } = makeService(repo);
  const user = worker();

  const events = await collect(await service.openStream(user, { message: "How do I apply?" }));

  assert.deepEqual(events.map((e) => e.type), ["meta", "chunk", "chunk", "done"]);
  const stored = [...repo.store.values()][0];
  assert.equal(stored.messages.length, 2);
  assert.equal(stored.messages[1].content, "Hello there.");
  assert.equal(stored.title, "How do I apply?");
  assert.match(captured[0].systemInstruction, /WORKER/);
  assert.match(captured[0].systemInstruction, /Alice Johnson/);
  assert.match(captured[0].systemInstruction, /Resume upload/);
});

test("employer: gets employer knowledge and verification context", async () => {
  const repo = makeRepo();
  const { service, captured } = makeService(repo);

  await collect(await service.openStream(employer(), { message: "Why can't I post?" }));

  assert.match(captured[0].systemInstruction, /EMPLOYER/);
  assert.match(captured[0].systemInstruction, /"verificationStatus":"pending"/);
  assert.doesNotMatch(captured[0].systemInstruction, /Alice Johnson/);
});

test("conversation ownership: another user's id is a 404 and nothing is generated", async () => {
  const repo = makeRepo();
  const { service } = makeService(repo);
  const owner = worker();
  const done = (await collect(await service.openStream(owner, { message: "hi" }))).at(-1);
  assert.equal(done?.type, "done");
  const id = [...repo.store.keys()][0];

  await assert.rejects(
    () => service.openStream(worker(), { conversationId: id, message: "peek" }),
    (e: unknown) => e instanceof ApiError && e.statusCode === 404,
  );
  await assert.rejects(
    () => service.getConversation(new Types.ObjectId().toString(), id),
    (e: unknown) => e instanceof ApiError && e.statusCode === 404,
  );
});

test("upstream failure maps to 502 and a brand-new conversation is cleaned up", async () => {
  const repo = makeRepo();
  const { service } = makeService(repo, {
    streamer: (async function* () {
      yield "partial";
      throw new Error("boom");
    }) as never,
  });

  await assert.rejects(
    async () => collect(await service.openStream(worker(), { message: "hi" })),
    (e: unknown) => e instanceof ApiError && e.statusCode === 502,
  );
  assert.equal(repo.store.size, 0);
});

test("assistant still answers when account context cannot be loaded", async () => {
  const repo = makeRepo();
  const { service, captured } = makeService(repo, { contextFails: true });

  const events = await collect(await service.openStream(employer(), { message: "hi" }));

  assert.equal(events.at(-1)?.type, "done");
  assert.match(captured[0].systemInstruction, /Unavailable right now/);
});

test("buildContents alternates roles and starts with a user turn", () => {
  const contents = buildContents(
    [
      { role: "assistant", content: "stale" },
      { role: "user", content: "q1" },
      { role: "user", content: "q1b" },
      { role: "assistant", content: "a1" },
    ],
    "q2",
  );
  assert.equal(contents[0].role, "user");
  assert.deepEqual(contents.map((c) => c.role), ["user", "model", "user"]);
});
