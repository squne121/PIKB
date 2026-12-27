---
okf_version: "0.3"
title: "PIKB"
description: "Linux とインフラ技術の調査・運用ナレッジ"
---
# PIKB ｜ インフラ技術ノート

Linux を中心に、脆弱性の判断と運用手順をまとめています。

## 最新の更新

- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2023-50387 KeyTrap で DNSSEC の署名検証が CPU を占有する条件](wiki/reference/cve-2023-50387.md)
- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2023-50868 NSEC3 の不在証明で名前解決が遅れる条件](wiki/reference/cve-2023-50868.md)
- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2026-116373 SpamAssassin の SSL 接続で spamd が応答できなくなる条件](wiki/reference/cve-2026-116373.md)
- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2026-143151 TCP 認証の構成によって検証が抜ける問題](wiki/reference/cve-2026-143151.md)
- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2026-143223 32ビット環境で UNIX ソケットの受信データが失われる問題](wiki/reference/cve-2026-143223.md)
- 2026-12-27 ｜ 脆弱性調査 ｜ [CVE-2026-146027 32ビットアプリの IPsec ポリシーが欠落する条件](wiki/reference/cve-2026-146027.md)

## 脆弱性調査

- [CVE-2023-50387 KeyTrap で DNSSEC の署名検証が CPU を占有する条件](wiki/reference/cve-2023-50387.md) — DNSKEY と署名の照合で名前解決が滞る。自機と上流のどちらが検証するかを確認し、配布元の修正と照合する。
- [CVE-2023-50868 NSEC3 の不在証明で名前解決が遅れる条件](wiki/reference/cve-2023-50868.md) — 存在しない名前の検証で CPU を消費する問題。検証する側とゾーンを管理する側を分けて調べる。
- [CVE-2026-116373 SpamAssassin の SSL 接続で spamd が応答できなくなる条件](wiki/reference/cve-2026-116373.md) — メールを検査する SpamAssassin 3.0.0～4.0.2 の未修正の spamd 自身が SSL 接続を受け、攻撃者が接続できると検査が止まり得る。配送成功だけでは検査成功を判断できない。
- [CVE-2026-143151 TCP 認証の構成によって検証が抜ける問題](wiki/reference/cve-2026-143151.md) — 未修正の Linux で TCP-MD5 と TCP-AO の一方だけが有効な場合、認証を要求する通信への到達性を確認する。64ビットでも構成だけで影響は決まらない。
- [CVE-2026-143223 32ビット環境で UNIX ソケットの受信データが失われる問題](wiki/reference/cve-2026-143223.md) — 未修正の32ビットカーネルでローカルの AF_UNIX 利用中に管理番号が一周すると受信データを失い得る。製品分類と稼働ビルドの幅を分けて判定する。
- [CVE-2026-146027 32ビットアプリの IPsec ポリシーが欠落する条件](wiki/reference/cve-2026-146027.md) — 32ビットアプリが未修正の XFRM 互換処理を通るとソケット単位の IPsec 保護が欠落し得る。Red Hat が挙げる複数テンプレートの設定と、実際の露出を別々に確認する。
- [CVE-2026-146172 32ビット環境での XFS 処理停止](wiki/reference/cve-2026-146172.md) — 未修正の32ビットカーネルで XFS に書き込めても、4 GiB 以上の位置で未書き込み領域を扱う該当経路が不明なら成立は保留。ファイル処理の停止と破損を区別する。
- [CVE-2026-5121 32ビットの libarchive で ISO を読むときの影響判定](wiki/reference/cve-2026-5121.md) — 64ビット OS でも、委譲先を含む未修正の32ビット版 libarchive が信頼できない ISO の zisofs データを読むと異常終了し得る。導入済み RPM だけで使用は判断できない。
- [CVE-2026-129892 Perl の証明書照合用リストを更新するときの影響判定](wiki/reference/cve-2026-129892.md) — Perl のリスト更新でコードが混入する条件を、データの格納方式、配布元の修正、更新先と読み込み先から判断する。過去の改変も別に確認する。
- [CVE-2026-157866 LibVNCServer の影響を画面の送信元から判断する](wiki/reference/cve-2026-157866.md) — 画面共有ライブラリ LibVNCServer の未修正の画像変換処理に接続相手の矛盾した指定が届くと、送信側の情報漏えい、停止、コード実行につながり得る。

## 運用ナレッジ

- [人と AI が同じ根拠をたどれる記事を書く](wiki/playbook/knowledge-writing.md) — 初めて読む人が対象ソフトの役割、攻撃成立条件、影響を順に理解し、手元の資料から判定できるように書く。CVE 記事の9項目と運用記事の型、再鑑の方法を示す。
- [公開 RPM で機能の有無を調べる](wiki/playbook/rpm-research.md) — インストールせずに署名・収録ファイル・ソースを確認し、配布物の事実と実行時の状態を分ける。
- [tc と HTB で宛先別に帯域を制御する](wiki/playbook/tc-htb.md) — OL6.9 の tc で /24 より /32 を優先する。帯域を測らずに別の宛先を含むフィルターの照合順を確認する方法、一時設定、rc.local への直書きと再起動後の実測を示す。
- [脆弱性調査の進め方と判定基準](wiki/playbook/vulnerability-assessment.md) — 製品の影響、稼働条件、修正、被害の有無を分け、手元にある証拠から判断する。
- [RHEL・Oracle Linux のフォレンジック調査](wiki/playbook/linux-forensics.md) — 不審なログインを調べるとき、認証・監査・通信記録をどこまで結び付けられるか。過去の記録と現在の状態を分け、照合できなかった点も報告する。
- [OpenCode で公開 CVE 記事の根拠を照合する](wiki/playbook/opencode-cve-review.md) — 公開 CVE 記事の抜粋で、回答の結論、引用、重大な読み違いを個別に確かめる。根拠のない断定を採用しないための依頼文と記録例。
- [OpenCode の MCP ツールが呼ばれないとき、どこまで進んだかを調べる](wiki/playbook/opencode-mcp-flow.md) — OpenCode v2.5.1 で、接続、モデルへの提示、権限確認、ツール実行、結果を使う次の推論を切り分ける。
- [Kiro IDE で OpenCode の読解依頼と再鑑手順を作る](wiki/playbook/opencode-kiro.md) — 公開文から一つの問いを作り、答えを伏せて別の読み手に渡す。原文と回答を照合して、どこを直すか決める。
- [OpenCode に公開資料を渡すときの分け方と答えの確かめ方](wiki/playbook/opencode-context.md) — 公開文の条件を落とさずに切り出し、対象の取り違えと根拠のない断定を見つける。分割による手戻りを同じ設問で比べる。
- [OpenCode のセッション履歴から手戻りを減らす](wiki/playbook/opencode-retrospective.md) — OpenCode の実セッションを集計し、正常終了した誤答を探す。Linux で小規模モデル2種の自己提案、規則、Skill、委譲、分割を比較した。
- [Windows 版 OpenCode の権限と更新確認を管理する](wiki/playbook/opencode-operations.md) — OpenCode 2.5.1 の更新確認とモデル一覧の自動取得を個別に管理する。設定ファイル、起動方法、権限、配布前の確認手順。
- [QEMU 検証記 旧版の ss で PID が見つからない理由](wiki/playbook/qemu-socket-lab.md) — TCP 接続を一つ作り、ss・netstat・lsof の表示を比較。旧書式とコマンドの取り違えを実測で切り分ける。
- [ExaWatcher を脆弱性調査に活用する](wiki/playbook/exawatcher-vulnerability.md) — CVE の成立条件を Netstat・Lsof・Ps の記録と照合する。アーカイブの検索、時刻と PID の読み方、判定の限界。
- [SOS と sundiag から必要な証拠を探す](wiki/playbook/diagnostic-evidence.md) — 既存の SOS と診断票から必要な項目を抽出し、再起動や採取時刻の違いを考慮して判断する。
- [Windows に OpenCode CLI を導入して最初の応答を確認する](wiki/playbook/opencode-install.md) — 単体版の選択、PowerShell での版確認、モデル選択と応答試験を分けて進める。
- [OpenCode に Playwright MCP を導入し公開ページを確認する](wiki/playbook/opencode-playwright.md) — V2 のローカル接続、権限を限定した閲覧例、動作確認と停止の方法。
