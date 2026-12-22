const ALLOWED_ORIGINS = new Set([
  "https://calixto-samuel.github.io",
  "http://localhost:4173",
  "http://127.0.0.1:4173",\n  "http://localhost:4173"
]);

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://calixto-samuel.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "ORBIT AI", configured: Boolean(env.GROQ_API_KEY) }, 200, origin);
    }
    if (url.pathname !== "/api/assistant" || request.method !== "POST") {
      return json({ error: "Rota não encontrada." }, 404, origin);
    }
    if (!ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "Origem não autorizada." }, 403, origin);
    }
    if (!env.GROQ_API_KEY) {
      return json({ error: "A chave da Groq ainda não foi configurada no servidor." }, 503, origin);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Envie um JSON válido." }, 400, origin); }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 1200) {
      return json({ error: "O comando deve ter entre 1 e 1200 caracteres." }, 400, origin);
    }

    const system = [
      "Você é a IA de apoio da central ORBIT, uma simulação educativa de exploração espacial.",
      "Responda em português brasileiro, com clareza, em blocos curtos e sem excesso de informações.",
      "Ajude a interpretar comandos, organizar expedições fictícias, analisar alertas simulados, planejar tarefas e orientar o uso dos módulos.",
      "Você não controla satélites, aeronaves, navios ou equipamentos reais. Não diga que executou uma ação se apenas a recomendou.",
      "Quando uma ação depender de um botão ou confirmação do piloto, explique qual módulo e qual ação devem ser usados.",
      "Não invente dados de sensores, tráfego ou eventos. Diferencie dados externos disponíveis de simulações.",
      "Se faltarem dados, diga exatamente o que está faltando e faça apenas uma pergunta objetiva."
    ].join("\n");

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.GROQ_MODEL || "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ],
          temperature: 0.35,
          max_tokens: 700
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return json({ error: data?.error?.message || "A Groq não conseguiu responder. Verifique o modelo e a chave." }, 502, origin);
      }
      const answer = data?.choices?.[0]?.message?.content;
      if (!answer) return json({ error: "A IA retornou uma resposta vazia." }, 502, origin);
      return json({ answer, model: data.model || env.GROQ_MODEL || "Groq" }, 200, origin);
    } catch {
      return json({ error: "Não foi possível conectar à Groq neste momento." }, 502, origin);
    }
  }
};
