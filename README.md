# 高中英语教师外刊精读学习助手（记忆 + 模型选择版）

本版本新增：

1. 访问密码
2. 每 IP 每日次数限制
3. 单篇文章长度限制
4. 模型选择：Flash / Pro
5. 本机学习记忆：保存最近分析历史
6. 可从历史记录重新加载文章和结果
7. 可删除单条记录 / 清空全部历史
8. 仍然支持 Render 公网部署

---

## 一、Render 环境变量

在 Render 后台添加：

```env
AI_PROVIDER=deepseek
AI_API_KEY=你的DeepSeek_API_Key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL_DEFAULT=deepseek-v4-flash
AI_ALLOWED_MODELS=deepseek-v4-flash,deepseek-v4-pro
CLIENT_ORIGIN=*
APP_PASSWORD=你自己设置的访问密码
DAILY_LIMIT_PER_IP=20
MAX_ARTICLE_CHARS=8000
```

不要设置 PORT。

---

## 二、模型选择说明

网页里可以选：

- Flash：更快、更省钱，适合日常使用
- Pro：质量更好，适合重要文章

后端会校验模型名，只允许 `AI_ALLOWED_MODELS` 里的模型，防止别人乱传模型名。

---

## 三、记忆功能说明

这个版本的“记忆”是浏览器本地记忆：

- 分析成功后，自动保存到浏览器 localStorage
- 保存最近 20 条
- 可以重新加载历史文章和结果
- 可以删除单条记录或清空全部

注意：

- 这种记忆只在当前浏览器里有效
- 换电脑、换浏览器不会同步
- 如果要跨电脑同步，需要后续加数据库和登录系统

---

## 四、本地运行

```powershell
npm.cmd run install:all
Copy-Item .\server\.env.example .\server\.env
notepad .\server\.env
npm.cmd run dev
```

浏览器打开：

```text
http://localhost:5173
```

---

## 五、Render 部署

Build Command：

```bash
npm run build
```

Start Command：

```bash
npm start
```
