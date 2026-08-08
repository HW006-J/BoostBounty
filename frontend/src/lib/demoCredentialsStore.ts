import { promises as fs } from "node:fs";
import path from "node:path";

// Hackathon-demo only: private, offchain credential handoff for gaming requests that
// require account access. Never put these in calldata, events, or NEXT_PUBLIC_* env vars.
export interface DemoCredentials {
  game: string;
  task: string;
  username: string;
  password: string;
}

const STORE_DIR = path.join(process.cwd(), ".demo-data");
const STORE_FILE = path.join(STORE_DIR, "credentials.json");

async function readStore(): Promise<Record<string, DemoCredentials>> {
  try {
    return JSON.parse(await fs.readFile(STORE_FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeStore(data: Record<string, DemoCredentials>): Promise<void> {
  await fs.mkdir(STORE_DIR, { recursive: true });
  await fs.writeFile(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
}

export async function saveDemoCredentials(requestId: string, creds: DemoCredentials): Promise<void> {
  const store = await readStore();
  store[requestId] = creds;
  await writeStore(store);
}

/** Reads and deletes in one step — a single-use handoff so the plaintext password
 * doesn't linger on disk once it's been sent. */
export async function takeDemoCredentials(requestId: string): Promise<DemoCredentials | undefined> {
  const store = await readStore();
  const creds = store[requestId];
  if (creds) {
    delete store[requestId];
    await writeStore(store);
  }
  return creds;
}
