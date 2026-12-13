# M3 — AI infrastructure

LLMs produce probabilistic output. Structured output requests JSON matching a provider-supported schema; Zod validates actual returned data. Semantic validation checks relationships that shape validation alone cannot express. Provider constraints and application constraints are separate.

## Request lifecycle
Authenticate, authorize board, validate input, atomically acquire quota/lease, call Gemini, parse/validate output, release lease when safe, return sanitized response. Default prompt limit 4000 characters and deadline 30 seconds. Selected transient failures retry once within deadline. No automatic client retry. Log timing/outcome, not prompts, private content or credentials.

## Atomic rate limiting
A naive read-count then insert is vulnerable to concurrent requests both observing spare capacity. PostgreSQL atomic admission enforces rolling 5/min, 30/day and one concurrent generation per user. Lease expiry recovers from crashes. Successful request releases lease. HTTP abort may not stop provider work/billing; retain lease until short expiry where needed. Service-role-only RPCs prevent direct client manipulation.

## Live smoke
One request returned {"value":"ready"}, strict validation passed; HTTP 1.31s, end-to-end 2.32s. Exactly one admission recorded and lease released; temporary resources removed. Later flowchart HTTP 400 demonstrated provider schema complexity constraints. Removing large provider array bounds while retaining Zod bounds resolved it on approved retry.

## Practice
Explain rate vs concurrency limits, atomicity, leases, timeout vs cancellation, provider schema vs server validation and why mocks cannot prove live compatibility.

## Separate routing, generation, and validation

[`generateForBoard`](../../lib/ai/service.ts) centralizes authorization, config, admission, deadline and sanitized metadata logs. [`requestStructured`](../../lib/ai/gemini.ts) owns SDK calls. [`parseStructuredResponse`](../../lib/ai/schemas.ts) parses JSON and checks it with the feature's Zod schema. The model sees the requested feature prompt and, for summary, bounded board text. The request log records ID, operation, model, outcome and duration.

```ts
responseMimeType: "application/json",
responseJsonSchema: request.schema.jsonSchema,
abortSignal: signal,
```

These SDK options request JSON output and allow the HTTP transport to abort. Output still needs application validation. The adapter retries HTTP 502, 503 or 529 once, after an abortable 300 ms wait. The concurrency lease is the configured deadline plus 15 seconds. Release clears the lease on completion when safe and preserves quota history. The separate release RPC has its own bounded timeout.

## Draw the trust boundary

```mermaid
sequenceDiagram
    participant C as Browser
    participant A as Next.js AI handler
    participant D as PostgreSQL
    participant G as Gemini
    C->>A: Authenticated board request
    A->>A: Validate input and permission
    A->>D: Acquire requester quota and lease
    A->>G: Send prompt and provider schema
    G-->>A: Structured JSON text
    A->>A: Parse JSON and validate semantics
    A->>D: Release lease when safe
    A-->>C: Validated data or safe error
```

The model predicts likely tokens. Asking for a JSON object constrains the shape of those tokens. Parsing confirms valid JSON syntax, and Zod confirms the resulting data satisfies this operation's rules. An edge with a nonexistent target can be valid JSON and still be useless. Grounding and factual accuracy are separate problems even after validation.

### Walk through a quota race

Imagine a user with four recent requests who clicks in two tabs. Both handlers reach PostgreSQL. A transaction-scoped advisory lock for the same user makes one admission wait. The first request inserts a usage record and lease before committing, so the second observes the updated limits. Minute and day limits count rolling windows based on recorded start times. Releasing a completed lease restores concurrency capacity while preserving the request's usage history. If a worker dies, passage of the lease expiry time restores concurrency capacity. [AI limits migration](../../supabase/migrations/20261212230000_add_ai_rate_limits.sql)

The deadline accounts for elapsed time since entering the service before arming the abort timer. The release call is separately bounded. A provider HTTP 400 can indicate a malformed request or unsupported schema, so repeating the same payload provides little benefit. A temporary upstream 503 is a candidate for a single retry within the existing time budget. [Provider adapter](../../lib/ai/gemini.ts)
