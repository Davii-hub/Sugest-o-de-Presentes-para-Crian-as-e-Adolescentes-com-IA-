// server.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const PORT = parseInt(process.env.PORT || "4000", 10);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

// Você pode usar "gemini-2.5-flash" OU "models/gemini-2.5-flash" no .env
let GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

const API_BASE = "https://generativelanguage.googleapis.com";
const API_VERSION = "v1beta";

// ---------- helpers ----------
function normalizeModelName(model) {
  return model.startsWith("models/") ? model : `models/${model}`;
}
function genUrl(model) {
  const full = normalizeModelName(model);
  // NÃO encodeURIComponent para não quebrar o "models/..."
  return `${API_BASE}/${API_VERSION}/${full}:generateContent?key=${GEMINI_API_KEY}`;
}

// ---------- setup e rotas ----------
app.listen(PORT, () => {
  console.log(`\n🚀 Servidor iniciado`);
  console.log(`🌍 Porta: ${PORT}`);
  console.log(`🔑 GEMINI_API_KEY presente?: ${!!GEMINI_API_KEY}`);
  console.log(`🧠 GEMINI_MODEL: ${GEMINI_MODEL}`);
  console.log(`📡 API: ${API_VERSION} (${API_BASE})`);
  console.log(`✅ Acesse: http://localhost:${PORT}`);

  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes("AIzaSyBrzBnl7Yxezqu0J4umj9Sde-q4mvFZBx0")) {
    console.error(
      "\n🚨 ERRO CRÍTICO: Por favor, substitua a chave de API no arquivo .env pela sua chave real."
    );
  }
});

// Rota da API
app.post("/api/gift", async (req, res) => {
  const { nome, ocasiao, parentesco, idade, genero, observacao } = req.body;

  const promptText = `
    A pessoa para quem busco um presente se chama ${nome}, é meu ${parentesco}, tem ${idade} anos e é do gênero ${genero}.
    A ocasião é ${ocasiao}.
    Observações e gostos adicionais: ${observacao}.

    Gere 3 sugestões de presentes criativas, úteis e que caibam no orçamento de uma pessoa comum.
    Para cada sugestão, forneça o nome do presente, o porquê da sugestão, e uma estimativa de preço (ex: R$ 50 - R$ 100).
    Formate cada sugestão em uma nova linha. Exemplo:
    🎁 Livro de Receitas - Ótimo para quem gosta de cozinhar. (R$ 80)
    🎁 Fone de Ouvido Bluetooth - Ideal para exercícios. (R$ 150 - R$ 250)
  `.trim();

  try {
    const apiURL = genUrl(GEMINI_MODEL);
    const body = {
      contents: [
        {
          role: "user",
          parts: [{ text: promptText }],
        },
      ],
      // VAI RESOLVER O PROBLEMA DE 'MAX_TOKENS'
      generationConfig: {
        // Define o limite máximo de tokens para garantir que a resposta seja completa
        maxOutputTokens: 2048, 
        // Define a temperatura para ter sugestões criativas
        temperature: 0.7, 
      },
    };

    const resp = await fetch(apiURL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await resp.json();

    if (!resp.ok) {
      console.error(`💥 Erro na API Gemini (HTTP ${resp?.status || "?"}):`, data);
      const msg = `Falha na comunicação com a IA (HTTP ${resp?.status || "?"}).`;
      const hint = (resp?.status === 429)
        ? "Limite de uso atingido (cota ou rate limit). Tente novamente em instantes, reduza frequência, use modelo estável, ou aumente cotas."
        : "";
      return res.status(502).json({ error: `${msg} ${hint}`.trim() });
    }

    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      return res.status(400).json({
        error: `Resposta bloqueada pela política de segurança (${blockReason}). Reescreva o pedido sem termos sensíveis.`,
      });
    }

    const parts = data?.candidates?.[0]?.content?.parts;
    const text =
      Array.isArray(parts)
        ? parts.map(p => (typeof p?.text === "string" ? p.text : "")).filter(Boolean).join("\n")
        : "";

    // Log para fins de debug e para verificar o FinishReason no terminal
    console.log("📨 FinishReason:", data?.candidates?.[0]?.finishReason);
    console.log("📨 Usage:", data?.usageMetadata);
    
    if (!text.trim()) {
      return res.status(500).json({ error: "A IA não retornou uma resposta legível. Verifique o log do servidor (FinishReason)." });
    }

    return res.json({ result: text.trim(), modelUsed: GEMINI_MODEL });
  } catch (err) {
    console.error("💥 Erro no /api/gift:", err);
    return res.status(500).json({ error: "Erro interno do servidor." });
  }
});