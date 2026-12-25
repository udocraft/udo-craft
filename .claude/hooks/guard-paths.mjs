#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit|Read): blocks reading or editing real env files.
// .env.example stays readable and editable. Exit 2 = block and tell Claude why.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

let input = {};
try { input = JSON.parse(readFileSync(0, "utf8")); } catch { process.exit(0); }

const file = input?.tool_input?.file_path;
if (!file) process.exit(0);

const name = basename(file);
if (/^\.env(\..+)?$/.test(name) && name !== ".env.example") {
  process.stderr.write(`Blocked: ${name} holds secrets. Name the variables you need and ask the user to set them; edit .env.example for documentation.\n`);
  process.exit(2);
}
