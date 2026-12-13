# 三家額度（手機 PWA）

在手機上看 Claude Code、Codex、Antigravity 三家 AI CLI 的使用額度。

- 電腦端把精簡快照推到一個秘密 Gist，這個網頁從 GitHub API 讀出來顯示。
- 這個 repo 只放畫面程式，**不含任何資料、Gist ID 或帳號**。Gist ID 用網址 `#g=<ID>` 開一次，只存在手機瀏覽器本機。
- 內容安全政策只允許連 `https://api.github.com`；不載入外部字型或程式。

## 開發

```powershell
cd D:\code\repos\quota-pwa
python -m http.server 8791
# 開 http://127.0.0.1:8791/
```

## commit 前

`tools/check_secrets.py` 由 git pre-commit hook 自動執行；手動全掃：

```powershell
python tools/check_secrets.py --all
```
