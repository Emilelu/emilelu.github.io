# emilelu.github.io

个人应用导航站。根目录只保留导航页与仍在此处托管的项目，其余项目改为各自的仓库 + GitHub Pages 子路径部署。

| 入口 | 线上地址 | 来源 |
| --- | --- | --- |
| NetLearner · CCNA 刷题 | <https://emilelu.github.io/NetLearner/> | 仓库 `NetLearner`（main 分支直接托管） |
| PBM · 追番管理 | <https://emilelu.github.io/Project-Banager/> | 仓库 `Project-Banager`（gh-pages 分支，单文件构建） |
| 日本語ノート · 日语笔记 | <https://emilelu.github.io/nihongo/> | 本仓库 `nihongo/` 目录 |
| Bunpō · 日语语法 | <https://emilelu.github.io/BunpoNotes/> | 仓库 `BunpoNotes`（gh-pages 分支，mdbook 产物） |
| OCAT++ · 收藏夹管理 | <https://emilelu.github.io/ocat-plus-plus/> | 仓库 `ocat-plus-plus`（gh-pages 分支，单文件构建） |
| 法则箱庭异闻录 | <https://emilelu.github.io/lawbox-chronicle/> | 仓库 `lawbox-chronicle`（gh-pages 分支，vite 构建） |

## 约定

- 子项目一律部署在 `<repo>/` 子路径下，仓库的 `gh-pages` 分支只放构建产物，加 `.nojekyll` 避免 Jekyll 处理。
- 根目录的 `404.html` 带旧地址映射表：`pbm.html`、`bunpo.html`、`ocat.html`、`lawbox/`、`content/` 等历史链接会自动跳到新位置。
- `BunpoNotes` 的 mdbook 产物里有 3 页是在线直接手改的，重建前要先回填 `src/`，详见该仓库 `gh-pages` 分支的 `PAGES.md`。
