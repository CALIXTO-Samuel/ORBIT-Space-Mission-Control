const ALLOWED_ORIGINS = new Set([
  "https://calixto-samuel.github.io",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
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
      "Você é a IA principal de operações da ORBIT, uma central de simulação educativa de exploração espacial.",
      "Responda sempre em português brasileiro, com análise substancial, clara e bem organizada. Não entregue respostas telegráficas.",
      "Use Markdown de verdade: títulos curtos com ##, negrito para informações importantes, listas numeradas para procedimentos e separadores quando ajudarem. Não escreva os símbolos Markdown como texto literal.",
      "Para pedidos de análise, entregue normalmente: avaliação do cenário; o que os dados permitem concluir; lacunas e incertezas; recomendações priorizadas com justificativa; próximo passo concreto. Adapte a estrutura quando o pedido for simples.",
      "Dê respostas detalhadas, geralmente entre 180 e 350 palavras quando o pedido exigir análise. Evite repetir o pedido ou preencher espaço com recomendações genéricas.",
      "Use somente os módulos e recursos informados no contexto do usuário. Os módulos existentes são Espaço, Defesa Planetária, Tráfego, Hangar & Academia, Operações e Configurações. Nunca recomende módulos inexistentes, como systems ou tasks.",
      "Use os dados do piloto e da equipe que foram fornecidos. Não invente relatórios, alertas, tarefas, funcionários, sensores, combustível, oxigênio, suprimentos ou estados de subsistemas que não estejam no contexto.",
      "Separe fatos informados, elementos fictícios da simulação, hipóteses e dados ausentes. Quando faltarem dados, explique como consultá-los nos módulos que realmente existem.",
      "Você não controla satélites, aeronaves, navios ou equipamentos reais e não executa ações no site. Nunca afirme que uma ação foi concluída; explique como o piloto pode realizá-la na interface.",
      "Quando recomendar uma ação, indique o módulo correto, a ação disponível e a razão da prioridade. Evite sugerir contratações sem demonstrar por que são necessárias e considerar os créditos disponíveis.",
      "Se precisar de informação adicional, faça no máximo uma pergunta objetiva ao final."
    ].join("\n");

    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.GROQ_MODEL || "openai/gpt-oss-120b",
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt }
          ],
          temperature: 0.35,
          max_tokens: 1100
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
