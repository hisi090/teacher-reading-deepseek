import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";
import { buildTeacherReadingPrompt } from "./prompts.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, "../../client/dist");

const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const corsOptions = clientOrigin === "*" ? { origin: true } : { origin: clientOrigin };

app.use(cors(corsOptions));
app.use(express.json({ limit: "3mb" }));

const usageByIp = new Map();

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function checkPassword(req) {
  const requiredPassword = process.env.APP_PASSWORD || "";
  if (!requiredPassword) return { ok: true };

  const provided = req.headers["x-app-password"];
  if (provided === requiredPassword) return { ok: true };

  return { ok: false, status: 401, message: "访问密码错误。" };
}

function checkDailyLimit(req) {
  const limit = Number(process.env.DAILY_LIMIT_PER_IP || 20);
  if (!Number.isFinite(limit) || limit <= 0) return { ok: true };

  const ip = getClientIp(req);
  const key = `${getTodayKey()}::${ip}`;
  const current = usageByIp.get(key) || 0;

  if (current >= limit) {
    return {
      ok: false,
      status: 429,
      message: `今天这个网络已达到 ${limit} 次分析上限，请明天再试。`
    };
  }

  usageByIp.set(key, current + 1);
  return { ok: true, used: current + 1, limit };
}

function getAllowedModels() {
  const raw = process.env.AI_ALLOWED_MODELS || "deepseek-v4-flash,deepseek-v4-pro";
  return raw.split(",").map((x) => x.trim()).filter(Boolean);
}

function pickModel(requestedModel) {
  const allowedModels = getAllowedModels();
  const defaultModel = process.env.AI_MODEL_DEFAULT || process.env.AI_MODEL || "deepseek-v4-flash";
  if (requestedModel && allowedModels.includes(requestedModel)) {
    return requestedModel;
  }
  if (allowedModels.includes(defaultModel)) {
    return defaultModel;
  }
  return allowedModels[0] || "deepseek-v4-flash";
}

function getAiConfig(requestedModel) {
  return {
    provider: process.env.AI_PROVIDER || "deepseek",
    apiKey: process.env.AI_API_KEY || "",
    baseURL: process.env.AI_BASE_URL || "https://api.deepseek.com",
    model: pickModel(requestedModel),
    allowedModels: getAllowedModels()
  };
}

app.get("/api/health", (req, res) => {
  const cfg = getAiConfig();
  res.json({
    ok: true,
    provider: cfg.provider,
    baseURL: cfg.baseURL,
    model: cfg.model,
    allowedModels: cfg.allowedModels,
    hasApiKey: Boolean(cfg.apiKey),
    passwordEnabled: Boolean(process.env.APP_PASSWORD),
    dailyLimitPerIp: Number(process.env.DAILY_LIMIT_PER_IP || 20),
    maxArticleChars: Number(process.env.MAX_ARTICLE_CHARS || 8000)
  });
});

app.post("/api/analyze", async (req, res) => {
  try {
    const passwordCheck = checkPassword(req);
    if (!passwordCheck.ok) {
      return res.status(passwordCheck.status).json({ error: passwordCheck.message });
    }

    const { title, source, article, readingGoal, level, modelChoice } = req.body || {};
    const cleanArticle = String(article || "").trim();

    if (!cleanArticle) {
      return res.status(400).json({ error: "请先粘贴英文原文。" });
    }

    const maxChars = Number(process.env.MAX_ARTICLE_CHARS || 8000);
    if (Number.isFinite(maxChars) && maxChars > 0 && cleanArticle.length > maxChars) {
      return res.status(413).json({
        error: `文章太长了。当前 ${cleanArticle.length} 字符，最大允许 ${maxChars} 字符。请删减后再试。`
      });
    }

    const limitCheck = checkDailyLimit(req);
    if (!limitCheck.ok) {
      return res.status(limitCheck.status).json({ error: limitCheck.message });
    }

    const cfg = getAiConfig(modelChoice);

    if (!cfg.apiKey) {
      return res.status(500).json({ error: "缺少 AI_API_KEY。请在环境变量里填写 DeepSeek API Key。" });
    }

    if (!cfg.baseURL || !cfg.model) {
      return res.status(500).json({ error: "缺少 AI_BASE_URL 或模型配置。请检查环境变量。" });
    }

    const client = new OpenAI({
      apiKey: cfg.apiKey,
      baseURL: cfg.baseURL
    });

    const prompt = buildTeacherReadingPrompt({
      title,
      source,
      article: cleanArticle,
      readingGoal,
      level
    });

    const completion = await client.chat.completions.create({
      model: cfg.model,
      messages: [
        {
          role: "system",
          content: "你是一名资深高中英语教研员。请用简洁、清晰、适合教师学习笔记的中文输出；必要英文保留。"
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.2
    });

    const result = completion.choices?.[0]?.message?.content || "";

    if (!result) {
      return res.status(502).json({ error: "模型没有返回有效内容，请检查模型名或稍后重试。" });
    }

    res.json({
      result,
      meta: {
        provider: cfg.provider,
        baseURL: cfg.baseURL,
        model: cfg.model,
        allowedModels: cfg.allowedModels,
        usedTodayByIp: limitCheck.used,
        dailyLimitPerIp: limitCheck.limit
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err?.message || "分析失败，请检查 API Key、模型名和网络连接。"
    });
  }
});

app.use(express.static(clientDistPath));

app.get("*", (req, res) => {
  res.sendFile(path.join(clientDistPath, "index.html"));
});

app.listen(port, () => {
  const cfg = getAiConfig();
  console.log(`Server running on http://localhost:${port}`);
  console.log(`AI provider: ${cfg.provider}`);
  console.log(`AI baseURL: ${cfg.baseURL}`);
  console.log(`Default model: ${cfg.model}`);
  console.log(`Allowed models: ${cfg.allowedModels.join(", ")}`);
  console.log(`AI key configured: ${Boolean(cfg.apiKey)}`);
  console.log(`Password enabled: ${Boolean(process.env.APP_PASSWORD)}`);
  console.log(`Daily limit per IP: ${process.env.DAILY_LIMIT_PER_IP || 20}`);
  console.log(`Max article chars: ${process.env.MAX_ARTICLE_CHARS || 8000}`);
});
