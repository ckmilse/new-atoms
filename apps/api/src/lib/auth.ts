import { randomBytes } from "node:crypto";

const DEFAULT_CONSOLE_USERNAME = "newAtoms";
const SESSION_TOKEN_BYTES = 32;
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export const CONSOLE_USERNAME = process.env.FORGE_CONSOLE_USERNAME || DEFAULT_CONSOLE_USERNAME;
const consolePassword = process.env.FORGE_CONSOLE_PASSWORD;
export const SESSION_COOKIE = "forge_session";
const SESSION_TTL_MS = SESSION_MAX_AGE_SECONDS * 1000;

// 会话仅存在进程内，服务重启后旧令牌失效。
const sessions = new Map<string, number>();

export function verifyCredentials(username: string, password: string) {
  return Boolean(consolePassword && username === CONSOLE_USERNAME && password === consolePassword);
}

export function createSession() {
  const token = randomBytes(SESSION_TOKEN_BYTES).toString("hex");
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

export function isValidSession(token: string | undefined) {
  if (!token) return false;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function destroySession(token: string | undefined) {
  if (token) sessions.delete(token);
}

export function readCookie(cookieHeader: string | undefined, name: string) {
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}
