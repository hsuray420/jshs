#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const RICH_MENU_PAYLOAD = {
  size: {
    width: 2500,
    height: 843,
  },
  selected: true,
  name: "升學小幫手主選單",
  chatBarText: "開啟升學選單",
  areas: [
    {
      bounds: {
        x: 0,
        y: 0,
        width: 625,
        height: 843,
      },
      action: {
        type: "message",
        text: "問小幫手",
      },
    },
    {
      bounds: {
        x: 625,
        y: 0,
        width: 625,
        height: 843,
      },
      action: {
        type: "message",
        text: "升學規則",
      },
    },
    {
      bounds: {
        x: 1250,
        y: 0,
        width: 625,
        height: 843,
      },
      action: {
        type: "message",
        text: "學校資訊",
      },
    },
    {
      bounds: {
        x: 1875,
        y: 0,
        width: 625,
        height: 843,
      },
      action: {
        type: "message",
        text: "會考日程",
      },
    },
  ],
};

function getAccessToken(args) {
  const tokenFlagIndex = args.indexOf("--token");
  if (tokenFlagIndex !== -1 && args[tokenFlagIndex + 1]) {
    return args[tokenFlagIndex + 1];
  }
  return process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
}

function printUsage() {
  console.log(`
LINE Official Account Rich Menu Management Tool

Usage:
  node scripts/line-richmenu.mjs <command> [options]

Commands:
  create [--dry-run]
      Create the rich menu structure on LINE.
      Outputs the new richMenuId.
      With --dry-run, outputs the JSON payload without calling LINE API.

  upload-image <richMenuId> [imagePath]
      Upload a 2500x843 image for the specified richMenuId.
      Default imagePath: scripts/assets/line-richmenu-compact.png

  set-default <richMenuId>
      Set the rich menu as the default menu for all users.

  list
      List all registered rich menus under this LINE bot channel.

  delete <richMenuId>
      Delete the specified rich menu.

Environment Variables:
  LINE_CHANNEL_ACCESS_TOKEN    Channel Access Token (long-lived) from LINE Developers.
                               (You can also pass via --token <token>)
`);
}

async function handleCreate(token, isDryRun) {
  if (isDryRun) {
    console.log("[Dry Run] Rich menu payload to be sent to LINE:");
    console.log(JSON.stringify(RICH_MENU_PAYLOAD, null, 2));
    return;
  }

  if (!token) {
    console.error("Error: LINE_CHANNEL_ACCESS_TOKEN environment variable is not set.");
    console.error("Please export LINE_CHANNEL_ACCESS_TOKEN=<token> or pass --dry-run");
    process.exit(1);
  }

  console.log("Creating rich menu on LINE Developers API...");
  const response = await fetch("https://api.line.me/v2/bot/richmenu", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(RICH_MENU_PAYLOAD),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Error: Failed to create rich menu (${response.status}):\n${errorText}`);
    process.exit(1);
  }

  const result = await response.json();
  console.log(" Rich menu created successfully!");
  console.log(`Rich Menu ID: ${result.richMenuId}`);
  console.log("");
  console.log("Next step: Upload image and set as default:");
  console.log(`  node scripts/line-richmenu.mjs upload-image ${result.richMenuId}`);
  console.log(`  node scripts/line-richmenu.mjs set-default ${result.richMenuId}`);
}

async function handleUploadImage(token, richMenuId, customImagePath) {
  if (!token) {
    console.error("Error: LINE_CHANNEL_ACCESS_TOKEN environment variable is not set.");
    process.exit(1);
  }

  if (!richMenuId) {
    console.error("Error: Missing richMenuId argument.");
    console.error("Usage: node scripts/line-richmenu.mjs upload-image <richMenuId> [imagePath]");
    process.exit(1);
  }

  const imagePath =
    customImagePath ||
    path.join(__dirname, "assets", "line-richmenu-compact.png");

  if (!fs.existsSync(imagePath)) {
    console.error(`Error: Image file not found at ${imagePath}`);
    process.exit(1);
  }

  const stat = fs.statSync(imagePath);
  if (stat.size > 1024 * 1024) {
    console.error(
      `Error: Image file is too large (${Math.round(stat.size / 1024)} KB). LINE requires <= 1MB.`
    );
    process.exit(1);
  }

  const contentType = imagePath.toLowerCase().endsWith(".jpg") ||
    imagePath.toLowerCase().endsWith(".jpeg")
    ? "image/jpeg"
    : "image/png";

  const imageBuffer = fs.readFileSync(imagePath);
  console.log(`Uploading ${imagePath} (${Math.round(stat.size / 1024)} KB) to richMenuId: ${richMenuId}...`);

  const response = await fetch(
    `https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
      },
      body: imageBuffer,
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Error: Failed to upload image (${response.status}):\n${errorText}`);
    process.exit(1);
  }

  console.log(" Rich menu image uploaded successfully!");
  console.log("");
  console.log("Next step: Set as default for all users:");
  console.log(`  node scripts/line-richmenu.mjs set-default ${richMenuId}`);
}

async function handleSetDefault(token, richMenuId) {
  if (!token) {
    console.error("Error: LINE_CHANNEL_ACCESS_TOKEN environment variable is not set.");
    process.exit(1);
  }

  if (!richMenuId) {
    console.error("Error: Missing richMenuId argument.");
    console.error("Usage: node scripts/line-richmenu.mjs set-default <richMenuId>");
    process.exit(1);
  }

  console.log(`Setting richMenuId ${richMenuId} as default for all users...`);
  const response = await fetch(
    `https://api.line.me/v2/bot/user/all/richmenu/${encodeURIComponent(richMenuId)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Error: Failed to set default rich menu (${response.status}):\n${errorText}`);
    process.exit(1);
  }

  console.log(" Default rich menu set successfully! All users will now see this menu in LINE.");
}

async function handleList(token) {
  if (!token) {
    console.error("Error: LINE_CHANNEL_ACCESS_TOKEN environment variable is not set.");
    process.exit(1);
  }

  console.log("Fetching rich menus from LINE Developers API...");
  const response = await fetch("https://api.line.me/v2/bot/richmenu/list", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Error: Failed to list rich menus (${response.status}):\n${errorText}`);
    process.exit(1);
  }

  const data = await response.json();
  const menus = data.richmenus || [];

  if (menus.length === 0) {
    console.log("No rich menus found in this channel.");
    return;
  }

  console.log(`Found ${menus.length} rich menu(s):`);
  console.log("--------------------------------------------------------------------------------");
  for (const m of menus) {
    console.log(`ID:      ${m.richMenuId}`);
    console.log(`Name:    ${m.name}`);
    console.log(`Size:    ${m.size?.width}x${m.size?.height}`);
    console.log(`BarText: ${m.chatBarText}`);
    console.log(`Areas:   ${m.areas?.length || 0}`);
    console.log("--------------------------------------------------------------------------------");
  }
}

async function handleDelete(token, richMenuId) {
  if (!token) {
    console.error("Error: LINE_CHANNEL_ACCESS_TOKEN environment variable is not set.");
    process.exit(1);
  }

  if (!richMenuId) {
    console.error("Error: Missing richMenuId argument.");
    console.error("Usage: node scripts/line-richmenu.mjs delete <richMenuId>");
    process.exit(1);
  }

  console.log(`Deleting richMenuId ${richMenuId}...`);
  const response = await fetch(
    `https://api.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Error: Failed to delete rich menu (${response.status}):\n${errorText}`);
    process.exit(1);
  }

  console.log(` Rich menu ${richMenuId} deleted successfully.`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help" || command === "-h" || command === "help") {
    printUsage();
    return;
  }

  const token = getAccessToken(args);
  const isDryRun = args.includes("--dry-run");

  switch (command) {
    case "create":
      await handleCreate(token, isDryRun);
      break;

    case "upload-image": {
      const richMenuId = args[1];
      const imagePath = args[2];
      await handleUploadImage(token, richMenuId, imagePath);
      break;
    }

    case "set-default": {
      const richMenuId = args[1];
      await handleSetDefault(token, richMenuId);
      break;
    }

    case "list":
      await handleList(token);
      break;

    case "delete": {
      const richMenuId = args[1];
      await handleDelete(token, richMenuId);
      break;
    }

    default:
      console.error(`Unknown command: "${command}"`);
      printUsage();
      process.exit(1);
  }
}

// Only execute CLI when invoked directly from command line
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error("Fatal error:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
