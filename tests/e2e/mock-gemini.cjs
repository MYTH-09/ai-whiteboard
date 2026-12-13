const originalFetch = globalThis.fetch;

globalThis.fetch = async (input, options) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (!url.hostname.endsWith(".googleapis.com")) return originalFetch(input, options);
  if (url.hostname !== "generativelanguage.googleapis.com" || !url.pathname.endsWith(":generateContent")) {
    throw new Error("Unexpected provider request in the E2E harness.");
  }

  const body = JSON.parse(String(options?.body));
  const instruction = body.systemInstruction?.parts?.map(({ text }) => text).join(" ") ?? "";
  let output;
  if (instruction.includes("semantic directed flowchart")) {
    output = {
      title: "Release process",
      nodes: [{ id: "a", type: "start", label: "Review release" }, { id: "b", type: "end", label: "Publish release" }],
      edges: [{ source: "a", target: "b" }],
    };
  } else if (instruction.includes("distinct ideas")) {
    output = { title: "Onboarding ideas", ideas: ["Pair with a mentor", "Schedule a check-in", "Create a guide"] };
  } else if (instruction.includes("supplied current-page board content")) {
    output = { overview: "The board describes a release and onboarding.", keyPoints: ["Review before publishing."], actionItems: [] };
  } else {
    throw new Error("No E2E response is defined for the requested operation.");
  }
  return Response.json({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(output) }] }, finishReason: "STOP" }] });
};
