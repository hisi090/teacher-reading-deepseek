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
const corsOptions = clientOrigin === "*"
  ? { origin: true }
  : { origin: clientOrigin };

app.use(cors(corsOptions));
app.use(express.json({ limit: "3mb" }));

function getAiConfig() {
  return {
    provider: process.env.AI_PROVIDER || "deepseek",
    apiKey: process.env.AI_API_KEY || "",
    baseURL: process.env.AI_BASE_URL || "https://api.deepseek.com",
    model: process.env.AI_MODEL || "deepseek-v4-flash"
  };
}

app.get("/api/health", (req, res) => {
  const cfg = getAiConfig();
  res.json({
    ok: true,
    provider: cfg.provider,
    baseURL: cfg.baseURL,
    model: cfg.model,
    hasApiKey: Boolean(cfg.apiKey)
  });
});

app.post("/api/analyze", async (req, res) => {
  try {
    const { title, source, article, readingGoal, level } = req.body || {};
    const cleanArticle = String(article || "").trim();

    if (!cleanArticle) {
      return res.status(400).json({
        error: "请先粘贴英文原文。"
      });
    }

    const cfg = getAiConfig();

    if (!cfg.apiKey) {
      return res.status(500).json({
        error: "缺少 AI_API_KEY。请在环境变量里填写 DeepSeek API Key。"
      });
    }

    if (!cfg.baseURL || !cfg.model) {
      return res.status(500).json({
        error: "缺少 AI_BASE_URL 或 AI_MODEL。请检查环境变量。"
      });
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
      return res.status(502).json({
        error: "模型没有返回有效内容，请检查模型名或稍后重试。"
      });
    }

    res.json({
      result,
      meta: {
        provider: cfg.provider,
        baseURL: cfg.baseURL,
        model: cfg.model
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: err?.message || "分析失败，请检查 API Key、模型名和网络连接。"
    });
  }
});

// 生产环境：后端直接托管前端打包后的页面
app.use(express.static(clientDistPath));

app.get("*", (req, res) => {
  res.sendFile(path.join(clientDistPath, "index.html"));
});

app.listen(port, () => {
  const cfg = getAiConfig();
  console.log(`Server running on http://localhost:${port}`);
  console.log(`AI provider: ${cfg.provider}`);
  console.log(`AI baseURL: ${cfg.baseURL}`);
  console.log(`AI model: ${cfg.model}`);
  console.log(`AI key configured: ${Boolean(cfg.apiKey)}`);
  console.log(`Serving client dist from: ${clientDistPath}`);
});
