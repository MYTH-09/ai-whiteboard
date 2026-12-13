import { canvas, createBoard, deleteBoard, drawStroke, expect, test, waitForCanvas } from "./fixtures";

test("protects routes and supports the owner board lifecycle through logout", async ({ page, sessions }, info) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/boards/550e8400-e29b-41d4-a716-446655440000");
  await expect(page).toHaveURL(/\/login$/);

  await sessions.signIn("owner", page);
  const title = `Owner lifecycle ${info.retry}`;
  const renamed = `Renamed lifecycle ${info.retry}`;
  await createBoard(page, title);
  const boardURL = page.url();

  await page.getByRole("button", { name: `Rename board ${title}` }).click();
  const rename = page.getByRole("dialog");
  await rename.getByLabel("Board title").fill(renamed);
  await rename.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: `Rename board ${renamed}` })).toBeVisible();
  await deleteBoard(page, renamed);
  await page.goto(boardURL);
  await expect(page.getByRole("heading", { name: "Board not found" })).toBeVisible();

  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await page.getByRole("button", { name: "Open account menu" }).press("Enter");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("persists drawing and inserts validated mocked AI while summary remains separate", async ({ page, sessions }, info) => {
  await sessions.signIn("owner", page);
  const title = `Drawing and AI ${info.retry}`;
  await createBoard(page, title);
  await drawStroke(page);
  await expect(canvas(page).locator(".tl-shape")).toHaveCount(1);
  // Wait for a peer to observe the stroke before reloading the writer.
  const peer = await sessions.signIn("owner");
  await peer.goto(page.url());
  await waitForCanvas(peer);
  await expect(canvas(peer).locator(".tl-shape")).toHaveCount(1);
  await page.reload();
  await waitForCanvas(page);
  await expect(canvas(page).locator(".tl-shape")).toHaveCount(1);

  await page.getByRole("button", { name: "Support triage" }).click();
  await page.getByRole("button", { name: "Generate flowchart" }).click();
  await expect(page.getByRole("region", { name: "Flowchart result" })).toContainText("Release process");
  await page.getByRole("button", { name: "Insert into canvas" }).click();
  await expect(canvas(page).getByText("Review release", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Brainstorm" }).click();
  await page.getByRole("button", { name: "Improve onboarding" }).click();
  await page.getByRole("button", { name: "Generate ideas" }).click();
  await expect(page.getByRole("region", { name: "Brainstorm result" })).toContainText("Onboarding ideas");
  await page.getByRole("button", { name: "Insert sticky notes" }).click();
  await expect(canvas(page).getByText("Pair with a mentor", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Summary" }).click();
  await page.getByRole("button", { name: "Summarize page" }).click();
  await expect(page.getByRole("region", { name: "Summary result" })).toContainText("The board describes a release and onboarding.");
  await expect(canvas(page).getByText("The board describes a release and onboarding.")).toHaveCount(0);
  await deleteBoard(page, title);
});

test("shares one board across isolated identities and enforces live role and roster updates", async ({ page, sessions }, info) => {
  await sessions.signIn("owner", page);
  const title = `Shared permission flow ${info.retry}`;
  await createBoard(page, title);
  const boardPath = new URL(page.url()).pathname;

  await page.getByRole("button", { name: "Share", exact: true }).click();
  const sharing = page.getByRole("dialog", { name: "Share board" });
  for (const role of ["editor", "viewer"]) {
    await sharing.getByLabel("Registered email").fill(`${role}@example.test`);
    await sharing.getByLabel("Role").selectOption(role);
    await sharing.getByRole("button", { name: "Add" }).click();
    await expect(sharing.getByText(`${role}@example.test`, { exact: true })).toBeVisible();
  }
  await sharing.getByRole("button", { name: "Done" }).click();

  const editor = await sessions.signIn("editor");
  const viewer = await sessions.signIn("viewer");
  for (const [member, role] of [[editor, "Editor"], [viewer, "Viewer"]] as const) {
    const shared = member.getByRole("region", { name: "Shared with you" });
    const link = shared.getByRole("link", { name: new RegExp(title) });
    await expect(link).toContainText(role);
    await link.click();
    await waitForCanvas(member);
    await expect(member.getByRole("button", { name: "Share", exact: true })).toHaveCount(0);
  }

  const peers = (count: number) => page.getByRole("button", { name: `Collaborators (${count} online)` });
  await peers(3).click();
  const roster = page.getByRole("list", { name: "Online collaborators" });
  await expect(roster.getByRole("listitem")).toHaveCount(3);
  await expect(roster).toContainText("owner (you)");
  await expect(roster).toContainText("Editor · Online");
  await expect(roster).toContainText("Viewer · Online");
  await page.keyboard.press("Escape");

  await drawStroke(editor);
  for (const member of [page, viewer]) await expect(canvas(member).locator(".tl-shape")).toHaveCount(1);
  await expect(canvas(viewer).getByTestId("tools.draw")).toHaveCount(0);
  const denied = await viewer.request.post(`${boardPath.replace("/boards/", "/api/boards/")}/ai/flowchart`, {
    data: { prompt: "This viewer cannot generate a flowchart." },
  });
  expect(denied.status()).toBe(403);

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await sharing.getByRole("button", { name: "Change access for editor@example.test" }).click();
  await page.getByRole("menuitemradio", { name: "Viewer" }).click();
  await expect(sharing.getByText("Role updated.")).toBeVisible();
  await expect(canvas(editor).getByTestId("tools.draw")).toHaveCount(0);
  await expect(editor.getByRole("tab", { name: "Summary" })).toBeVisible();
  await expect(editor.getByRole("tab", { name: "Flowchart" })).toHaveCount(0);
  await waitForCanvas(editor);

  await sharing.getByRole("button", { name: "Change access for viewer@example.test" }).click();
  await page.getByRole("menuitem", { name: "Remove access" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove member" }).click();
  await expect(viewer.getByText("You no longer have access to this board.")).toBeVisible();
  await viewer.reload();
  await expect(viewer.getByRole("heading", { name: "Board not found" })).toBeVisible();
  await sharing.getByRole("button", { name: "Done" }).click();
  await peers(2).click();
  await expect(roster.getByRole("listitem")).toHaveCount(2);
  await expect(roster.getByRole("listitem").filter({ hasText: "editor" })).toContainText("Viewer · Online");
  await expect(canvas(page).locator(".tl-shape")).toHaveCount(1);
  await deleteBoard(page, title);
});
