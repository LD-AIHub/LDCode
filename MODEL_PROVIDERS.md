# LDCode 模型 API 与 Agent 接入说明

## 1. 接入结构

- 模型网关：\`runtime/model-gateway.js\`，统一调用 Ollama 和 OpenAI-compatible API。
- 模型目录：\`runtime/providers.json\`，登记供应商、协议、Base URL、环境变量名称和免费额度说明。
- 编码 Agent：OpenCode 通过 CLI、\`/connect\`、\`/models\` 管理模型，不是模型 API 供应商。
- 自定义接口：支持 OpenAI Chat Completions 格式的服务。

## 2. 已登记平台

| 平台 | Base URL | Key 环境变量 | 免费使用说明 |
|---|---|---|---|
| Ollama | 本机 11434 | 无 | 本地推理，无云 API 调用费 |
| Google Gemini | \`https://generativelanguage.googleapis.com/v1beta/openai\` | \`GEMINI_API_KEY\` | 有免费层，受模型、地区、速率和数据政策限制 |
| GroqCloud | \`https://api.groq.com/openai/v1\` | \`GROQ_API_KEY\` | 有开发者免费额度/速率限制 |
| OpenRouter | \`https://openrouter.ai/api/v1\` | \`OPENROUTER_API_KEY\` | 可选 \`:free\` 模型，额度和可用性变化 |
| Cloudflare Workers AI | \`https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1\` | \`CLOUDFLARE_API_TOKEN\` + \`CLOUDFLARE_ACCOUNT_ID\` | 按账户每日免费用量/Neuron 额度 |
| SambaNova Cloud | \`https://api.sambanova.ai/v1\` | \`SAMBANOVA_API_KEY\` | 免费额度按账户控制台为准 |
| Z.ai / GLM | \`https://api.z.ai/api/paas/v4\` | \`ZAI_API_KEY\` | 按当前计划/活动页面为准 |
| 自定义接口 | 用户填写 | \`LDCODE_CUSTOM_API_KEY\` + \`LDCODE_CUSTOM_BASE_URL\` | 由上游决定 |

免费额度不是永久承诺。平台会调整模型、地区资格、速率限制、数据保留和付款方式要求；以官方控制台为准。

## 3. 设置环境变量

Windows PowerShell（仅当前终端会话）：

\`\`\`powershell
$env:GEMINI_API_KEY="你的密钥"
$env:GROQ_API_KEY="你的密钥"
$env:OPENROUTER_API_KEY="你的密钥"
$env:CLOUDFLARE_API_TOKEN="你的令牌"
$env:CLOUDFLARE_ACCOUNT_ID="你的账户ID"
$env:SAMBANOVA_API_KEY="你的密钥"
$env:ZAI_API_KEY="你的密钥"
\`\`\`

不要把真实密钥写入配置、前端 JS、GitHub、截图或聊天记录。部署时使用主机 Secret / 环境变量管理器。

## 4. LDCode API

所有接口都需要现有的 \`X-Local-Token\`：

- \`GET /api/models/providers\`：查看供应商及 Key 是否已配置（不返回 Key）。
- \`GET /api/models/list?provider=groq\`：读取供应商实时模型目录。
- \`POST /api/models/chat\`：统一聊天请求，JSON 示例：

\`\`\`json
{
  "providerId": "groq",
  "modelId": "从 /api/models/list 取得的真实模型 ID",
  "messages": [{"role":"user","content":"用中文介绍你自己"}]
}
\`\`\`

现有 \`POST /api/chat\` 也支持传入 \`providerId\` 和 \`modelId\`，并继续沿用 Agent 角色边界提示词。

## 5. OpenCode 接入

OpenCode 是编码 Agent，不是模型 API 供应商。安装后在项目目录运行 \`opencode\`：

1. 输入 \`/connect\`，选择 Groq、Google、OpenRouter 等供应商并认证。
2. 输入 \`/models\`，选择实际可用模型。
3. 自定义兼容端点参考 \`runtime/opencode.providers.example.json\`，填写模型 ID。
4. LDCode 与 OpenCode 可以共用同一环境变量名，但各自认证存储相互独立。

注意：OpenCode 官方说明，部分免费层模型只允许在 OpenCode 客户端内使用，其他客户端会收到 403；不能默认把它当作 LDCode 可调用的通用免费 API。

## 6. 当前限制

- 网关当前支持文本 Chat Completions，不代表工具调用、图片、音频、视频、JSON Schema 和流式响应都兼容。
- 模型 ID 以实时 \`/models\` 返回为准，不锁死易过期型号。
- 上游超时、限额或 Key 无效会返回明确错误，不会悄悄切换供应商或产生不可见费用。
