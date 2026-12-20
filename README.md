# PIKB ｜ インフラ技術ノート

Linux を中心に、脆弱性の判断と運用手順をまとめています。

## 最新の更新

- 2026-12-20 ｜ 運用ナレッジ ｜ [Linux のフォレンジック調査 ExaWatcher で過去の通信を追う](bundle/wiki/playbook/linux-forensics.md)
- 2026-12-20 ｜ 運用ナレッジ ｜ [Windows に OpenCode CLI を導入して最初の応答を確認する](bundle/wiki/playbook/opencode-install.md)
- 2026-12-20 ｜ 脆弱性調査 ｜ [CVE-2026-143223 32ビット環境で UNIX ソケットの受信データが失われる問題](bundle/wiki/reference/cve-2026-143223.md)
- 2026-12-20 ｜ 脆弱性調査 ｜ [CVE-2026-146027 32ビットアプリの IPsec ポリシーが欠落する条件](bundle/wiki/reference/cve-2026-146027.md)
- 2026-12-20 ｜ 脆弱性調査 ｜ [CVE-2026-143151 TCP 認証の構成によって検証が抜ける問題](bundle/wiki/reference/cve-2026-143151.md)

## 脆弱性調査

- [CVE-2026-143223 32ビット環境で UNIX ソケットの受信データが失われる問題](bundle/wiki/reference/cve-2026-143223.md) — AF_UNIX の回収処理で起こる通信障害。標準の64ビット RHEL で条件外となる理由を示す。
- [CVE-2026-146027 32ビットアプリの IPsec ポリシーが欠落する条件](bundle/wiki/reference/cve-2026-146027.md) — 64ビットカーネルの互換処理で保護が外れ得る。XFRM 設定とアプリの動作を確認する。
- [CVE-2026-143151 TCP 認証の構成によって検証が抜ける問題](bundle/wiki/reference/cve-2026-143151.md) — TCP-MD5 と TCP-AO の組み合わせで判断する。64ビットでも確認が必要。
- [CVE-2026-146172 32ビット環境での XFS 処理停止](bundle/wiki/reference/cve-2026-146172.md) — 原文で確認する成立条件と影響。実機、Ksplice Uptrack、SOS、診断資料の読み方。

## 運用ナレッジ

- [Linux のフォレンジック調査 ExaWatcher で過去の通信を追う](bundle/wiki/playbook/linux-forensics.md) — Netstat と Lsof の記録を読み分け、通信相手と PID を OS ログや旧 TFA の資料で照合する。
- [Windows に OpenCode CLI を導入して最初の応答を確認する](bundle/wiki/playbook/opencode-install.md) — 単体版の選択、PowerShell での版確認、モデル選択と応答試験を分けて進める。
- [脆弱性調査の進め方と判定基準](bundle/wiki/playbook/vulnerability-assessment.md) — 初動、製品判定、既存の証拠、修正後の再確認。情報源と使う順番を整理する。
- [OpenCode に Playwright MCP を導入し公開ページを確認する](bundle/wiki/playbook/opencode-playwright.md) — V2 のローカル接続、権限を限定した閲覧例、動作確認と停止の方法。
- [OpenCode で公開 CVE 記事の根拠を照合する](bundle/wiki/playbook/opencode-cve-review.md) — ツールを使わず、提示された公開本文の主張と引用を照合する。
- [OpenCode の権限と会話を管理する](bundle/wiki/playbook/opencode-operations.md) — モデルへの入力、ツールの実行、外部通信を分けて確認し、意図しない操作を止める。
- [SOS と sundiag から必要な証拠を探す](bundle/wiki/playbook/diagnostic-evidence.md) — 新規採取の可否を先に決め、既存資料の時点・対象・収録内容を照合する。
- [人と AI が同じ根拠をたどれる記事を書く](bundle/wiki/playbook/knowledge-writing.md) — 記事を分ける基準、本文のひな型、公開前の確認と更新方法。

[記事一覧](bundle/index.md) · [サイト内検索](https://squne121.github.io/PIKB/) · [AI 向け目次](llms.txt)

確認日と配布元の最新情報を照合してください。診断資料や個別環境の情報は投稿しないでください。
