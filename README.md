# PIKB ｜ インフラ技術ノート

Linux を中心に、脆弱性の判断と運用手順をまとめています。

## 最新の更新

- 2026-12-21 ｜ 運用ナレッジ ｜ [RHEL・Oracle Linux のフォレンジック調査](bundle/wiki/playbook/linux-forensics.md)
- 2026-12-21 ｜ 運用ナレッジ ｜ [ExaWatcher を脆弱性調査に活用する](bundle/wiki/playbook/exawatcher-vulnerability.md)
- 2026-12-21 ｜ 運用ナレッジ ｜ [QEMU 検証記 旧版の ss で PID が見つからない理由](bundle/wiki/playbook/qemu-socket-lab.md)
- 2026-12-21 ｜ 運用ナレッジ ｜ [公開 RPM で機能の有無を調べる](bundle/wiki/playbook/rpm-research.md)
- 2026-12-20 ｜ 運用ナレッジ ｜ [SOS と sundiag から必要な証拠を探す](bundle/wiki/playbook/diagnostic-evidence.md)

## 脆弱性調査

- [CVE-2026-143223 32ビット環境で UNIX ソケットの受信データが失われる問題](bundle/wiki/reference/cve-2026-143223.md) — AF_UNIX の回収処理で起こる通信障害。標準の64ビット RHEL で条件外となる理由を示す。
- [CVE-2026-146027 32ビットアプリの IPsec ポリシーが欠落する条件](bundle/wiki/reference/cve-2026-146027.md) — 64ビットカーネルの互換処理で保護が外れ得る。XFRM 設定とアプリの動作を確認する。
- [CVE-2026-143151 TCP 認証の構成によって検証が抜ける問題](bundle/wiki/reference/cve-2026-143151.md) — TCP-MD5 と TCP-AO の組み合わせで判断する。64ビットでも確認が必要。
- [CVE-2026-146172 32ビット環境での XFS 処理停止](bundle/wiki/reference/cve-2026-146172.md) — 原文で確認する成立条件と影響。実機、Ksplice Uptrack、SOS、診断資料の読み方。

## 運用ナレッジ

- [RHEL・Oracle Linux のフォレンジック調査](bundle/wiki/playbook/linux-forensics.md) — 認証・監査ログの保全と時系列分析。通信の初動確認から重いプロセス照合を切り離し、必要な場合だけ PID を調べる。
- [ExaWatcher を脆弱性調査に活用する](bundle/wiki/playbook/exawatcher-vulnerability.md) — CVE の成立条件を Netstat・Lsof・Ps の記録と照合する。アーカイブの検索、時刻と PID の読み方、判定の限界。
- [QEMU 検証記 旧版の ss で PID が見つからない理由](bundle/wiki/playbook/qemu-socket-lab.md) — TCP 接続を一つ作り、ss・netstat・lsof の表示を比較。旧書式とコマンドの取り違えを実測で切り分ける。
- [公開 RPM で機能の有無を調べる](bundle/wiki/playbook/rpm-research.md) — インストールせずに署名・収録ファイル・ソースを確認し、配布物の事実と実行時の状態を分ける。
- [SOS と sundiag から必要な証拠を探す](bundle/wiki/playbook/diagnostic-evidence.md) — 既存の SOS と診断票から必要な項目を抽出し、再起動や採取時刻の違いを考慮して判断する。
- [脆弱性調査の進め方と判定基準](bundle/wiki/playbook/vulnerability-assessment.md) — 製品の影響、稼働条件、修正、被害の有無を分け、手元にある証拠から判断する。
- [人と AI が同じ根拠をたどれる記事を書く](bundle/wiki/playbook/knowledge-writing.md) — 考え方・作業手順・分析を分ける。フロー図、判定例と反例を含む運用記事と CVE 記事の型。
- [Windows に OpenCode CLI を導入して最初の応答を確認する](bundle/wiki/playbook/opencode-install.md) — 単体版の選択、PowerShell での版確認、モデル選択と応答試験を分けて進める。
- [OpenCode に Playwright MCP を導入し公開ページを確認する](bundle/wiki/playbook/opencode-playwright.md) — V2 のローカル接続、権限を限定した閲覧例、動作確認と停止の方法。
- [OpenCode で公開 CVE 記事の根拠を照合する](bundle/wiki/playbook/opencode-cve-review.md) — ツールを使わず、提示された公開本文の主張と引用を照合する。
- [OpenCode の権限と会話を管理する](bundle/wiki/playbook/opencode-operations.md) — モデルへの入力、ツールの実行、外部通信を分けて確認し、意図しない操作を止める。

[記事一覧](bundle/index.md) · [サイト内検索](https://squne121.github.io/PIKB/) · [AI 向け目次](llms.txt)

確認日と配布元の最新情報を照合してください。診断資料や個別環境の情報は投稿しないでください。
