import { randomBytes } from "node:crypto";

// 当前只有一个控制台账号，凭据固定在后端，前端不会拿到密码或参与密码比对。
// 会话暂存内存是为了避免引入用户表；后续接入持久化 session store 时可保持同一组接口。
export const CONSOLE_USERNAME = "newAtoms";
export const CONSOLE_PASSWORD = "UkOom0XoKM";
export const SESSION_COOKIE = "forge_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const sessions = new Map<string, number>();

export function verifyCredentials(username: string, password: string) {
  return username === CONSOLE_USERNAME && password === CONSOLE_PASSWORD;
}

export function createSession() {
  const token = randomBytes(32).toString("hex");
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
