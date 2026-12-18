// CLIENTE DO PAINEL DE MODIFICAÇÃO: conversa com o servidor (POST /actions)
// para definir/entrar com a senha, salvar edições e restaurar.
async function call<T>(action: string, args: unknown): Promise<T> {
  const res = await fetch("./actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  if (!res.ok) throw new Error("request-failed");
  return (await res.json()) as T;
}
type Auth = { ok: boolean; token: string | null; error: string | null; lockedSeconds: number };
type Content = Record<string, unknown>;
export const api = {
  // envRequired = site na Vercel sem senha nas variáveis de ambiente:
  // o painel fica bloqueado e ninguém consegue definir a senha pelo site.
  getState: (_a: Record<string, never>) =>
    call<{ hasPassword: boolean; envRequired: boolean; content: Content | null }>(
      "getState", {}),
  setupPassword: (a: { password: string }) => call<Auth>("setupPassword", a),
  login: (a: { password: string }) => call<Auth>("login", a),
  saveContent: (a: { token: string; content: Content }) =>
    call<{ ok: boolean; error: string | null }>("saveContent", a),
  resetContent: (a: { token: string }) =>
    call<{ ok: boolean; error: string | null }>("resetContent", a),
};
