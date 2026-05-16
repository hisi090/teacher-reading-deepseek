import React, { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "";
const PASSWORD_STORAGE_KEY = "teacher_reading_app_password";
const HISTORY_STORAGE_KEY = "teacher_reading_history_v1";

const emptyForm = {
  title: "",
  source: "",
  readingGoal: "深度精读",
  level: "教师专业提升",
  modelChoice: "deepseek-v4-flash",
  article: ""
};

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveHistory(history) {
  localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 20)));
}

function splitIntoModules(markdown) {
  if (!markdown) return [];
  const lines = markdown.split("\n");
  const modules = [];
  let current = null;

  for (const line of lines) {
    if (/^#\s+\d+\./.test(line.trim())) {
      if (current) modules.push(current);
      current = { title: line.replace(/^#\s*/, "").trim(), content: [] };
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
      if (/^##\s+/.test(trimmed)) return <h3 key={index}>{trimmed.replace(/^##\s+/, "")}</h3>;
      if (/^-\s+/.test(trimmed)) return <p className="bullet" key={index}>{trimmed}</p>;
      return <p key={index}>{line}</p>;
    });
}

function getArticlePreview(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  return clean.length > 100 ? `${clean.slice(0, 100)}...` : clean;
}

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [password, setPassword] = useState(() => localStorage.getItem(PASSWORD_STORAGE_KEY) || "");
  const [rememberPassword, setRememberPassword] = useState(true);
  const [result, setResult] = useState("");
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [history, setHistory] = useState(loadHistory);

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

  function addToHistory(item) {
    const next = [
      {
        id: Date.now(),
        createdAt: new Date().toLocaleString(),
        ...item
      },
      ...history
    ].slice(0, 20);

    setHistory(next);
    saveHistory(next);
  }

  function loadRecord(record) {
    setForm(record.form);
    setResult(record.result || "");
    setMeta(record.meta || null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function deleteRecord(id) {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    saveHistory(next);
  }

  function clearHistory() {
    if (!confirm("确定清空全部历史记录吗？")) return;
    setHistory([]);
    saveHistory([]);
  }

  async function analyze() {
    setLoading(true);
    setError("");
    setResult("");
    setMeta(null);
    setProgress(8);

    if (rememberPassword) {
      localStorage.setItem(PASSWORD_STORAGE_KEY, password);
    } else {
      localStorage.removeItem(PASSWORD_STORAGE_KEY);
    }

    try {
      const res = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-App-Password": password
        },
        body: JSON.stringify(form)
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "请求失败");

      setProgress(100);
      setResult(data.result || "");
      setMeta(data.meta || null);

      addToHistory({
        form,
        result: data.result || "",
        meta: data.meta || null,
        title: form.title || "未命名文章",
        preview: getArticlePreview(form.article),
        model: data.meta?.model || form.modelChoice
      });
    } catch (err) {
      setError(err.message || "分析失败");
      setProgress(0);
    } finally {
      setTimeout(() => setLoading(false), 350);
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

  const canAnalyze = form.article.trim().length > 0 && password.trim().length > 0 && !loading;

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">DeepSeek API · 记忆 + 模型选择版</p>
          <h1>高中英语教师外刊精读学习助手</h1>
          <p className="subtitle">
            支持访问密码、模型选择、学习历史记忆。日常用 Flash，重要文章用 Pro。
          </p>
        </div>
      </header>

      <main className="layout">
        <section className="panel form-panel">
          <h2>输入文章</h2>

          <label>
            访问密码
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入你设置的 APP_PASSWORD"
            />
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={rememberPassword}
              onChange={(e) => setRememberPassword(e.target.checked)}
            />
            在本机记住密码
          </label>

          <label>
            使用模型
            <select
              value={form.modelChoice}
              onChange={(e) => updateField("modelChoice", e.target.value)}
            >
              <option value="deepseek-v4-flash">Flash：更快、更省钱</option>
              <option value="deepseek-v4-pro">Pro：质量更好、更适合重要文章</option>
            </select>
          </label>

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
              <select value={form.readingGoal} onChange={(e) => updateField("readingGoal", e.target.value)}>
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
              <select value={form.level} onChange={(e) => updateField("level", e.target.value)}>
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
            <button onClick={clearForm} disabled={loading}>清空</button>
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
            学习历史保存在当前浏览器。换电脑不会同步；要跨设备同步需要后续加登录和数据库。
          </div>
        </section>

        <section className="panel result-panel">
          <div className="result-header">
            <div>
              <h2>学习结果</h2>
              {meta && (
                <p className="meta">
                  模型：{meta.model} ｜ 今日本网络已用：{meta.usedTodayByIp}/{meta.dailyLimitPerIp}
                </p>
              )}
            </div>
            <div className="actions small">
              <button onClick={copyResult} disabled={!result}>复制</button>
              <button onClick={downloadMarkdown} disabled={!result}>导出 Markdown</button>
            </div>
          </div>

          {!result && !loading && (
            <div className="empty">
              输入访问密码和英文文章后点击“开始分析”。结果会按四个模块卡片展示。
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
                  <div className="module-content">{formatMarkdownLite(module.content.join("\n"))}</div>
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="panel history-panel">
          <div className="history-head">
            <h2>学习记忆</h2>
            <button onClick={clearHistory} disabled={history.length === 0}>清空</button>
          </div>

          {history.length === 0 && (
            <div className="history-empty">
              暂无历史。分析成功后会自动保存最近 20 条。
            </div>
          )}

          <div className="history-list">
            {history.map((record) => (
              <div className="history-card" key={record.id}>
                <strong>{record.title}</strong>
                <p>{record.preview}</p>
                <span>{record.createdAt} ｜ {record.model}</span>
                <div className="history-actions">
                  <button onClick={() => loadRecord(record)}>加载</button>
                  <button onClick={() => deleteRecord(record.id)}>删除</button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}
