import "dotenv/config";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const opencliPath = join(homedir(), ".opencli", "xiaoyuzhou.json");

const values = {
  accessToken: process.env.XIAOYUZHOU_ACCESS_TOKEN || "",
  refreshToken: process.env.XIAOYUZHOU_REFRESH_TOKEN || "",
  expiresAt: process.env.XIAOYUZHOU_EXPIRES_AT || "",
  deviceId: process.env.XIAOYUZHOU_DEVICE_ID || "",
  deviceProperties: process.env.XIAOYUZHOU_DEVICE_PROPERTIES || ""
};

console.log("Credential source check");
console.log("-----------------------");
console.log(`.env access token: ${describe(values.accessToken)}`);
console.log(`.env refresh token: ${describe(values.refreshToken)}`);
console.log(`.env expires at: ${values.expiresAt ? "set" : "empty"}`);
console.log(`.env device id: ${describe(values.deviceId)}`);
console.log(`.env device properties: ${values.deviceProperties ? "set" : "empty"}`);
console.log(`OpenCLI file: ${existsSync(opencliPath) ? `found at ${opencliPath}` : "not found"}`);

if (!values.accessToken && !values.refreshToken && !existsSync(opencliPath)) {
  console.log("");
  console.log("No usable Xiaoyuzhou credentials found yet.");
  process.exitCode = 1;
}

function describe(value) {
  if (!value) return "empty";
  return `set (${value.length} chars)`;
}
