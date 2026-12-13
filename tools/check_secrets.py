"""commit 前檢查：公開 repo 不可出現 Gist ID、GitHub 帳號、Email、token。

比對值從本機讀（不寫進 repo）：
- Gist ID：D:\\agent\\.quota-publish.json
- GitHub 帳號、Email：gh api user、git config user.email
另外抓通用樣式：GitHub token（ghp_／github_pat_ 等）、32 碼十六進位（疑似 Gist ID）。

用法：
  python tools/check_secrets.py          # 掃暫存區（pre-commit 用）
  python tools/check_secrets.py --all    # 掃整個工作目錄的追蹤檔＋未追蹤檔
有命中就印出「檔案:行號 類別」（不印命中的值）並 exit 1。
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_EXT = {".png", ".ico", ".jpg", ".webp", ".woff2"}
PATTERNS = [
    ("GitHub token", re.compile(r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}")),
    ("疑似 Gist ID（32 碼十六進位）", re.compile(r"\b[0-9a-f]{32}\b")),
]


def run(args):
    try:
        return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout.strip()
    except OSError:
        return ""


def literals():
    out = []
    try:
        with open(r"D:\agent\.quota-publish.json", encoding="utf-8") as f:
            gid = json.load(f).get("gist_id")
        if gid:
            out.append(("Gist ID", gid))
    except (OSError, ValueError):
        print("警告：讀不到 D:\\agent\\.quota-publish.json，Gist ID 只靠樣式比對", file=sys.stderr)
    login = run(["gh", "api", "user", "--jq", ".login"])
    if login:
        out.append(("GitHub 帳號", login))
    email = run(["git", "config", "--global", "user.email"])  # 本 repo 用 noreply，真實信箱在全域設定
    if email and not email.endswith("@users.noreply.github.com"):
        out.append(("Email", email))
    return out


def files(scan_all):
    if scan_all:
        names = run(["git", "ls-files", "--cached", "--others", "--exclude-standard"]).splitlines()
    else:
        names = run(["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR"]).splitlines()
    return [n for n in names if n and os.path.splitext(n)[1].lower() not in SKIP_EXT
            and n != "tools/check_secrets.py"]


def read(name, staged):
    if staged:
        return run(["git", "show", ":" + name])
    with open(os.path.join(ROOT, name), encoding="utf-8", errors="replace") as f:
        return f.read()


def main():
    scan_all = "--all" in sys.argv
    # commit 的作者信箱也會公開：只准用 GitHub noreply
    if not run(["git", "config", "user.email"]).endswith("@users.noreply.github.com"):
        print("擋下：這個 repo 的 git user.email 不是 GitHub noreply 信箱（公開 repo 會露出 Email）", file=sys.stderr)
        return 1
    lits = literals()
    hits = []
    for name in files(scan_all):
        text = read(name, staged=not scan_all)
        for no, line in enumerate(text.splitlines(), 1):
            low = line.lower()
            for label, val in lits:
                if val.lower() in low:
                    hits.append((name, no, label))
            for label, pat in PATTERNS:
                if pat.search(line):
                    hits.append((name, no, label))
    for name, no, label in hits:
        print("%s:%d %s" % (name, no, label))
    if hits:
        print("擋下：公開 repo 不可含上面這些（值不印出）", file=sys.stderr)
        return 1
    print("check_secrets：沒有命中（%d 個檔）" % len(files(scan_all)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
