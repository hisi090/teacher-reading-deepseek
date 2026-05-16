import React, { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "";

const emptyForm = {
  title: "",
  source: "",
  readingGoal: "深度精读",
  level: "教师专业提升",
  article: ""
};

function splitIntoModules(markdown) {
  if (!markdown) return [];

  const lines = markdown.split("\n");
  const modules = [];
  let current = null;

  for (const line of lines) {
    if (/^#\s+\d+\./.test(line.trim())) {
      if (current) modules.push(current);
      current = {
        title: line.replace(/^#\s*/, "").trim(),
        content: []
      };
    } else if (current) {
      current.content.push(line);
    } else if (line.trim()) {
      current = { title: "分析结果", content: [line] };
    }
  }

  if (current) modules.push(current);
  return modules;
}

function formatMarkdownLite(text) {
  return String(text || "")
    .split("\n")
    .map((line, index) => {
      const trimmed = line.trim();

      if (!trimmed) return <br key={index} />;

      if (/^##\s+/.test(trimmed)) {
        return <h3 key={index}>{trimmed.replace(/^##\s+/, "")}</h3>;
      }

      if (/^-\s+/.test(trimmed)) {
        return <p className="bullet" key={index}>{trimmed}</p>;
      }

      return <p key={index}>{line}</p>;
    });
}

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [result, setResult] = useState("");
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const modules = useMemo(() => splitIntoModules(result), [result]);

  useEffect(() => {
    if (!loading) return;

    setProgress(6);
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev < 55) return prev + 7;
        if (prev < 78) return prev + 3;
        if (prev < 92) return prev + 1;
        return prev;
      });
    }, 700);

    return () => clearInterval(timer);
  }, [loading]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function analyze() {
    setLoading(true);
    setError("");
    setResult("");
    setMeta(null);
    setProgress(8);

    try {
      const res = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(form)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "请求失败");
      }

      setProgress(100);
      setResult(data.result || "");
      setMeta(data.meta || null);
    } catch (err) {
      setError(err.message || "分析失败");
      setProgress(0);
    } finally {
      setTimeout(() => {
        setLoading(false);
      }, 350);
    }
  }

  async function copyResult() {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    alert("已复制分析结果");
  }

  function downloadMarkdown() {
    if (!result) return;

    const blob = new Blob([result], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeTitle = (form.title || "reading-analysis").replace(/[\\/:*?"<>|]/g, "_");
    a.href = url;
    a.download = `${safeTitle}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function clearForm() {
    setForm(emptyForm);
    setResult("");
    setError("");
    setMeta(null);
    setProgress(0);
  }

  const canAnalyze = form.article.trim().length > 0 && !loading;

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">DeepSeek API · 简洁学习版</p>
          <h1>高中英语教师外刊精读学习助手</h1>
          <p className="subtitle">
            输入英文文章，输出四个学习模块：重点单词与短语、长难句分析、文章翻译、文本分析。
          </p>
        </div>
      </header>

      <main className="layout">
        <section className="panel form-panel">
          <h2>输入文章</h2>

          <label>
            文章标题，可选
            <input
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="例如：Why Deep Reading Still Matters"
            />
          </label>

          <label>
            文章来源，可选
            <input
              value={form.source}
              onChange={(e) => updateField("source", e.target.value)}
              placeholder="例如：The Economist / NYT / 自选材料"
            />
          </label>

          <div className="grid-2">
            <label>
              阅读目标
              <select
                value={form.readingGoal}
                onChange={(e) => updateField("readingGoal", e.target.value)}
              >
                <option>快速理解文章</option>
                <option>深度精读</option>
                <option>备课前理解</option>
                <option>提升词汇表达</option>
                <option>提升长难句分析</option>
                <option>提升语篇结构分析</option>
              </select>
            </label>

            <label>
              难度定位
              <select
                value={form.level}
                onChange={(e) => updateField("level", e.target.value)}
              >
                <option>高中基础</option>
                <option>高中进阶</option>
                <option>高考阅读拓展</option>
                <option>教师专业提升</option>
              </select>
            </label>
          </div>

          <label>
            英文原文
            <textarea
              className="article"
              value={form.article}
              onChange={(e) => updateField("article", e.target.value)}
              placeholder="把英文 nonfiction 文章粘贴到这里..."
            />
          </label>

          <div className="actions">
            <button className="primary" onClick={analyze} disabled={!canAnalyze}>
              {loading ? "正在分析..." : "开始分析"}
            </button>
            <button onClick={clearForm} disabled={loading}>
              清空
            </button>
          </div>

          {loading && (
            <div className="progress-wrap">
              <div className="progress-top">
                <span>分析进度</span>
                <span>{progress}%</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <p className="progress-note">正在提取词汇、长难句、翻译和文本结构，请稍等。</p>
            </div>
          )}

          {error && <div className="error">{error}</div>}

          <div className="hint">
            如果给别人使用，请部署到公网平台。公网使用会消耗你的 DeepSeek API 余额。
          </div>
        </section>

        <section className="panel result-panel">
          <div className="result-header">
            <div>
              <h2>学习结果</h2>
              {meta && (
                <p className="meta">
                  模型：{meta.model} ｜ 接口：{meta.baseURL}
                </p>
              )}
            </div>
            <div className="actions small">
              <button onClick={copyResult} disabled={!result}>
                复制
              </button>
              <button onClick={downloadMarkdown} disabled={!result}>
                导出 Markdown
              </button>
            </div>
          </div>

          {!result && !loading && (
            <div className="empty">
              粘贴英文文章后点击“开始分析”。结果会按四个模块卡片展示，方便学习。
            </div>
          )}

          {loading && !result && (
            <div className="loading-card">
              <div className="spinner" />
              <p>DeepSeek 正在生成简洁学习版结果。</p>
            </div>
          )}

          {modules.length > 0 && (
            <div className="module-list">
              {modules.map((module, index) => (
                <article className="module-card" key={`${module.title}-${index}`}>
                  <h2>{module.title}</h2>
                  <div className="module-content">
                    {formatMarkdownLite(module.content.join("\n"))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
