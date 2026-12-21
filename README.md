# shushuhub · 鼠鼠实习就业交流群

[社区网站](https://shushuhub.github.io/) · [鼠鼠论坛](https://shushuhub.github.io/forum/) · [GitHub Discussions](https://github.com/shushuhub/shushuhub.github.io/discussions)

## 论坛如何工作

访客可以在 Pages 阅读公开讨论、按分区筛选、搜索帖子和评论。在站内选分区、写帖或回复，草稿暂存在当前标签页。点击复制后，在 GitHub 核对并确认发布。新帖会尝试通过链接带入标题和正文，长文和评论需粘贴，回复会附上原评论链接。GitHub 负责登录、权限、投票、富文本和审核。站内用 markdown-it 15.1.1 统一渲染正文、评论和草稿预览，禁用原生 HTML。搜索使用 GitHub 返回的纯文本。隐藏的评论不会进入下一次索引。

[发布流程](.github/workflows/pages.yml)监听主分支更新、讨论和评论事件，每天也会重新同步一次。构建时使用只读权限运行[导出脚本](.github/export.py)，生成临时的 `forum/topics.json`，再通过 GitHub Pages 发布。索引不提交到 Git，浏览器无需令牌。遇到同步延迟时，可在 Actions 的 Publish community and forum 页面手动运行。

## 在本地预览

在仓库根目录运行以下命令。需要 Python 3 和已登录、能读取公开讨论的 GitHub CLI。

```sh
python3 .github/export.py > forum/topics.json
python3 -m http.server 8000 --bind 127.0.0.1
```

访问 [本地论坛](http://127.0.0.1:8000/forum/)。网站首页内容在 `index.html`，分区中文名称在 `forum/forum.js`，论坛样式在 `forum/forum.css`。在 GitHub 调整分区后请核对对应的 slug（链接中的分区名）并重新运行发布流程。

个人 fork 用于编辑，向组织仓库的 main 分支提交合并请求即可更新网站。发布流程只在组织仓库运行。[组织主页](https://github.com/shushuhub/.github/blob/main/profile/README.md)单独维护。
