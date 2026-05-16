# 高中英语教师外刊精读学习助手（公网部署版）

这个版本可以本地运行，也可以部署到 Render / Railway 等云平台，让别的电脑、别的网络也能访问。

功能：
- DeepSeek API 调用
- 分析时进度条
- 简洁学习版输出
- 四个模块：
  1. 重点单词与短语
  2. 长难句分析
  3. 文章翻译
  4. 文本分析
- 去除示例文章
- 去除寻找出处功能
- 支持复制和导出 Markdown

---

## 一、本地运行

### 1. 安装依赖

```powershell
npm.cmd run install:all
```

### 2. 创建 server/.env

```powershell
Copy-Item .\server\.env.example .\server\.env
```

### 3. 打开配置文件

```powershell
notepad .\server\.env
```

把：

```env
AI_API_KEY=your_deepseek_api_key_here
```

改成你的 DeepSeek API Key。

### 4. 启动

```powershell
npm.cmd run dev
```

浏览器打开：

```text
http://localhost:5173
```

---

## 二、公网部署：让别的电脑也能用

最简单方式：部署到 Render 或 Railway。

部署后别人访问的是一个公网网址，例如：

```text
https://your-app-name.onrender.com
```

别人不需要安装 Node.js，不需要配置 API Key，只需要打开网址。

API Key 只放在云平台的环境变量里，不要写进代码，不要发给别人。

---

## 三、Render 部署建议

### Build Command

```bash
npm run build
```

### Start Command

```bash
npm start
```

### Environment Variables

在 Render 后台添加：

```env
AI_PROVIDER=deepseek
AI_API_KEY=你的DeepSeek_API_Key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
CLIENT_ORIGIN=*
```

不要手动设置 PORT，云平台通常会自动分配。

---

## 四、Railway 部署建议

### Build Command

```bash
npm run build
```

### Start Command

```bash
npm start
```

### Variables

添加：

```env
AI_PROVIDER=deepseek
AI_API_KEY=你的DeepSeek_API_Key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
CLIENT_ORIGIN=*
```

---

## 五、部署后的访问方式

部署成功后，平台会给你一个公网链接。

把这个链接发给老师或朋友，他们在其他电脑、其他网络也可以打开使用。

---

## 六、注意事项

1. API Key 不要写到前端，不要发到聊天框。
2. 公网使用会消耗你的 DeepSeek API 余额。
3. 如果很多人同时用，会增加 API 花费。
4. 不建议一开始完全公开发到网上，先给少数老师测试。
5. 如果要正式给很多人用，后续应该加登录、用量限制和访问密码。
