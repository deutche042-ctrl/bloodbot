import { rpc } from "../screenshots/ios-screenshot-seed.js";
import type { AccessDriver } from "./access.js";

export async function verifyParityWave(
  { click, has, shown, shot, send, wait }: AccessDriver,
  apiUrl: string,
  headers: Record<string, string>,
) {
  await rpc(apiUrl, headers, "preferences/update", {
    labToggle: { feature: "mail", enabled: true },
  });
  await click("Sign in with demo account", () => has("Scout") && has("Account menu"));

  // 1. Settings -> Vault: create a command variable and verify it appears
  await click("Account menu", () => has("Settings"));
  await click("Settings", () => has("Vault") && has("Security"));
  await click("Vault", () => has("Add Vault item"));
  await click("Add Vault item", () => has("Save item"));
  send({ field: "vault-name", text: "deploy_token" });
  await wait("vault name", () => shown("deploy_token"));
  send({ field: "vault-title", text: "Deploy Token" });
  await wait("vault title", () => shown("Deploy Token"));
  send({ field: "vault-value", text: "demo-secret-1234" });
  await wait("vault value", () => shown("demo-secret-1234"));
  await click("Save item", () => shown("Deploy Token") && has("Delete Deploy Token"));
  await shot("blood-vault");

  // 2. Settings -> Security: add a trusted link site
  await click("Security", () => has("Trust") && !shown("Loading…"));
  send({ field: "trusted-site", text: "https://docs.example.test" });
  await wait("trusted site input", () => shown("https://docs.example.test"));
  await click("Trust", () => shown("example.test") && has("Remove example.test"));
  await shot("blood-security");
  await click("Close settings", () => !has("Close settings"));

  // 3. Mail -> Labels: create a label and verify filter chip
  await click("Account menu", () => has("Mail"));
  await click("Mail", () => has("Labels") && !shown("Loading…"));
  await click("Labels", () => has("Add label"));
  send({ field: "mail-label", text: "Urgent" });
  await wait("label name", () => shown("Urgent"));
  await click("Add label", () => has("Delete label Urgent") && has("Urgent"));
  await shot("blood-mail-labels");
  await click("Close workspace", () => !has("Close workspace"));

  // 4. Bot inspector -> Settings -> Email address (expand height so Settings rows are in view)
  send({ width: 1120, height: 1000 });
  await wait("resize", () => has("Chat details"));
  await click("Chat details", () => has("Bot settings"));
  await click("Bot settings", () => has("Email address") && has("Delete bot"));
  await click("Email address", () => has("Claim address") || shown("Inbound email") || has("Copy address"));
  send({ field: "bot-email-name", text: "scout-desk" });
  await wait("email preview", () => shown("scout-desk@bots.example.test"));
  await click("Claim address", () => shown("scout-desk@bots.example.test") && has("Copy address"));
  await shot("blood-bot-email");
  await click("Back", () => has("Bot settings"));

  // 5. Computer panel -> Wake -> Verify Restart & Erase controls and confirmation flow
  await click("Wake", () => has("Open computer") || has("Restart"));
  if (has("Open computer")) {
    await click("Open computer", () => has("Restart") && has("Erase"));
  }
  await click("Restart", () => has("Confirm") && has("Cancel"));
  await shot("blood-computer-controls");
  await click("Cancel", () => has("Restart") && has("Erase"));
}
