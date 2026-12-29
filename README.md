# ns998 小鸟乐园（每日一画满血打卡）免费上线 3 步指南

- **花费极低**：每天早上 10:00 自动调 `gpt-6.3-astra` 画 1 张不同海岸风景的动态鹈鹕 + 1 道防降智题，单次成本约 **2 分钱（一个月约 6 毛钱）**；23:00–08:00 自动展示夜间晚安小鸟（0 消耗）。
- **零服务器改动**：完全不用动你朋友管的服务器，网页前端不暴露任何 API Key。

---

## 第 1 步：在 `ns998.com` 建一把低额度专用巡检 Key（双保险）
1. 登录 `https://www.ns998.com` → **API 密钥** → **创建密钥**。
2. 名称填：`小鸟乐园每日打卡`，分组选 `ns988-pro满血号池-0.4倍`，**额度上限填 `$2`**（物理锁死上限，绝不怕超支，够跑大半年）。
3. 复制这把 `sk-...` 密钥备用（同时把之前测试临时用过的旧 Key 删掉）。

## 第 2 步：上传到 GitHub 并连上 Cloudflare Pages（全免费）
1. 登录 https://github.com ，右上角 `+` → **New repository**，名字填 `ns998-pelican-park`，选 **Public**（公开仓库定时任务永久免费不限时），点创建。
2. 把本文件夹（`C:\Users\Administrator\.gemini\antigravity\scratch\ns998-iq-showcase`）里的全部文件和文件夹（含 `.github`、`data`、`scripts`、`index.html`）上传进去。
3. 打开该 GitHub 仓库的 **Settings → Secrets and variables → Actions → New repository secret**：
   - Name 填：`NS998_GPT_KEY`
   - Secret 填：第 1 步刚建的那把 `sk-...` 密钥，点击保存。
   - *（以后如果想顺手测 Gemini，也可以再加一个 `NS998_GEMINI_KEY`）*
4. 点仓库顶部的 **Actions → ns998 小鸟乐园每日满血打卡 → Enable / Run workflow**，以后每天早上 10:00 就会自动更新 1 张新风景！
5. 登录 https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git**，选中 `ns998-pelican-park` 仓库，构建命令留空、输出目录留空（根目录），点 **Save and Deploy**，拿到免费网址（如 `https://ns998-pelican-park.pages.dev`，也可绑你自己的 `park.ns998.com` 域名）。

## 第 3 步：一键挂进 `ns998.com` 左侧菜单
1. 打开 `https://www.ns998.com/admin/settings` → **通用设置** → 拉到底部 **自定义菜单页面** → **添加菜单项**。
2. 填写：
   - **菜单名称**：`小鸟乐园`（或 `智商实测`）
   - **可见角色**：`普通用户`
   - **页面 URL**：填第 2 步拿到的网址（如 `https://ns998-pelican-park.pages.dev`）
3. 点击保存，所有客户进 `ns998.com` 左侧边栏就能直接点开玩了！
