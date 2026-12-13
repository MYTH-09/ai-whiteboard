# Study guide for AI Whiteboard

Start with one board and follow its path from a login request to a synchronized edit. Each lesson gives a first-principles explanation, a source walkthrough, and questions to answer aloud. The supplied design notes inform the historical reasoning. The checked-in implementation and recorded verification are the references for what the app does today.

## Seven study sessions

| Session | Read | Trace and explain |
|---|---|---|
| 1 · Runtime and rendering | [M0 foundation](M0-foundation.md) | Trace a route through a server layout, then explain why the canvas loads in the browser. |
| 2 · Identity and board data | [M1 authentication](M1-authentication.md) | Follow confirmation and a board rename. Explain how a cookie, a database grant and an RLS policy answer different questions. |
| 3 · Canvas and durability | [M2 editor](M2-whiteboard-editor.md), [realtime sync](M2-realtime-sync.md), [persistence](M2-persistence.md) | Follow one shape from an optimistic browser edit to SQLite. Explain why a preview can be stale while the real document is healthy. |
| 4 · AI service | [M3 infrastructure](M3-ai-infrastructure.md) | Follow a request through authorization, quota admission, provider output and runtime validation. Draw what happens if two requests arrive simultaneously. |
| 5 · AI workflows | [Flowcharts](M3-flowchart-generation.md), [brainstorming](M3-brainstorming.md), [summarization](M3-board-summarization.md), [assistant UI](M3-ai-interface.md) | Compare semantic output with document mutations. Trace a late response and explain when the UI discards it. |
| 6 · Sharing and presence | [M4 authorization](M4-sharing-and-authorization.md), [M5 collaboration](M5-presence-and-collaboration.md) | Trace an editor downgrade and a two-tab disconnect. Explain the difference between role claims, per-session presence and a unique-account roster. |
| 7 · Testing and hardening | [M6 testing and CI](M6-testing-and-ci.md), [engineering review](M6-engineering-review.md) | Reconstruct the typegen incident and replacement-socket regression. Explain which assertions would catch each failure. |

## How to use the notes

1. **Recall the idea.** Explain it without jargon first. For example, describe what a room is before naming its SDK class.
2. **Find the boundary.** Open the linked implementation, identify the input and output, and name which component has authority to accept or reject the operation.
3. **Predict a failure.** Ask what happens if a credential is stale, a write races, the socket drops, or a remote call times out. Separate expected behavior visible in code from the behavior covered by a recorded test.
4. **Practice two levels of explanation.** Give a short answer, then respond to the follow-up with the exact data, function or trade-off. Use the [interview guide](../interview-questions.md).

For another view of the same system, use the [architecture diagrams](../architecture.md), [database reference](../database.md), [API contracts](../api.md), [ADRs](../decisions.md), or [command reference](../commands.md). The [testing record](../testing.md) distinguishes verification evidence from deferred work.
