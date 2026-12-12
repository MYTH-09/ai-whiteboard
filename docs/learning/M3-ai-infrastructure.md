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
