# bracketdotbracket

极简 Apache 目录索引风格的 **bracketdotbracket** 多级档案网站，内置全中文隐藏富文本编辑器，支持任意层级文件夹/页面管理、本地读写及 **Cloudflare Pages** + GitHub 无服务器实时发布（同时兼容 Vercel）。

---

## 本地开发 / Local Development

### 1. 安装依赖并启动 / Install & Run

```bash
npm install
npm run dev
```

启动后访问终端提示的本地地址（默认 `http://localhost:5173`）。Vite 开发服务器已直接挂载 `/api/*` 中间件，本地即可完整使用登录、保存页面与图片/GIF 上传功能：

- 未配置 `GITHUB_TOKEN` 时自动运行在 **Local 模式**：直接读写本地 `content/site-content.json` 与 `public/uploads/`。
- 如需本地自定义环境变量，可复制 `.env.example` 为 `.env.local` 并按需修改（Vite 会自动加载 `.env.local`）。

### 2. 进入隐藏编辑模式 / Secret Editor Mode

- 在页面任意非输入区域连续键入暗语 **`(.)`** 或 **`（.）`**（兼容英文半角与中文全角括号/句点）即可呼出认证窗口。
- 本地开发默认密码：**`bracketdotbracket`**（可通过 `.env.local` 中的 `ADMIN_PASSWORD` 修改）。
- 登录后进入**全中文编辑界面**，支持新建/重命名/删除任意层级的文件夹与页面、编辑富文本、插入 YouTube / Vimeo / Bilibili 视频、上传图片与 GIF（单文件上限 4 MB），保存后自动递归汇总各文件夹大小（Ko）与最新修改时间。

---

## Cloudflare Pages 免费部署（推荐）/ Free Deployment on Cloudflare Pages (Recommended)

本项目内置纯 Web 标准 **Cloudflare Pages Functions**（`functions/api/`），采用 **Cloudflare Pages（免费无限流量、国内与海外均可稳定访问）+ GitHub 仓库存储** 架构，线上编辑保存直接通过 GitHub API 提交至仓库，无需数据库或服务器费用。

### 1. 创建仓库级 Fine-Grained GitHub PAT / Create a Repo-Scoped Fine-Grained GitHub PAT

1. 打开 GitHub Token 创建页：<https://github.com/settings/personal-access-tokens/new>
2. **Token name**：填写易于识别的名称（例如 `bdb-website-editor`）。
3. **Expiration**：按需选择有效期（到期后重新生成并更新环境变量即可）。
4. **Repository access**：选择 **Only select repositories**，仅勾选 **`bdb_website`**。
5. **Permissions → Repository permissions**：
   - 将 **Contents** 设置为 **Read and write**（其余权限保持 No access）。
6. 点击 **Generate token** 并立即复制保存（页面关闭后无法再次查看）。

### 2. 连接 GitHub 仓库至 Cloudflare Pages / Connect Repository to Cloudflare Pages

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧进入 **Workers & Pages** → 点击 **Create → Pages → Connect to Git**。
2. 授权并选择 GitHub 仓库 **`ZishuNing/bdb_website`**。
3. 构建设置（Build settings）按以下填写：
   - **Production branch**：`main`
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
   - Cloudflare Pages 会自动识别项目根目录下的 `functions/` 作为无服务器 API，并自动启用 SPA 路由回退。
4. 展开 **Environment variables (advanced)**，添加以下 6 个环境变量（建议 `ADMIN_PASSWORD`、`SESSION_SECRET`、`GITHUB_TOKEN` 勾选加密 Secret）：

| 变量名 / Variable | 说明 / Description | 示例 / Example |
| --- | --- | --- |
| `ADMIN_PASSWORD` | 线上编辑模式登录密码（生产环境必填） | `your-strong-password` |
| `SESSION_SECRET` | 用于签名 HttpOnly 登录 Cookie 的随机长字符串 | `64位随机字符串` |
| `GITHUB_TOKEN` | 上一步生成的 Fine-Grained GitHub PAT | `github_pat_xxxx...` |
| `GITHUB_OWNER` | GitHub 用户名或组织名 | `ZishuNing` |
| `GITHUB_REPO` | GitHub 仓库名 | `bdb_website` |
| `GITHUB_BRANCH` | 目标分支名 | `main` |

5. 点击 **Save and Deploy**，等待首次构建完成即可通过 `*.pages.dev` 访问。

> 修改任意环境变量后，请在 Cloudflare Pages 项目的 **Deployments** 中触发一次 **Retry deployment** 使其生效。

---

## 免费绑定自定义域名 / Binding a Custom Domain on Cloudflare Pages (Free)

Cloudflare Pages 免费版支持免费绑定自定义域名并自动签发 HTTPS 证书：

1. 进入 Cloudflare Pages 项目 → **Custom domains** → 点击 **Set up a custom domain**。
2. 输入你的域名（如 `bracketdotbracket.com` 或 `www.bracketdotbracket.com`）。
3. 按提示完成 DNS 配置：
   - 如果域名 DNS 托管在 **Cloudflare**：系统会自动添加 CNAME 记录并即时生效。
   - 如果域名 DNS 在其他注册商：添加一条 `CNAME` 记录指向你的 `<project>.pages.dev` 地址。
4. 等待状态变为 **Active**，HTTPS 将自动开启。

---

## 备选部署：Vercel / Alternative: Vercel

项目同时保留了 `api/` 与 `vercel.json`，如需部署至 Vercel，直接导入 `ZishuNing/bdb_website` 仓库并配置相同的 6 个环境变量即可（构建命令 `npm run build`，输出目录 `dist`）。
