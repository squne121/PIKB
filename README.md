# PIKB ｜ Personal Infrastructure Knowledge Base

Linux とインフラ技術の調査ノートです。各記事に判断の条件、確認日、一次資料を記載しています。以下のリンクから GitHub 上で本文を読めます。

## 脆弱性の影響調査

| 目的 | 記事 |
|---|---|
| 問題の概要・成立条件・影響を知る | [CVE-2026-146172 ｜ 32ビットカーネルで XFS の処理が停止する条件](bundle/wiki/reference/cve-2026-146172.md) |
| 実機や診断資料で調べる | [Linux カーネルのビット幅と XFS の利用状況](bundle/wiki/playbook/kernel-width.md) |

[記事一覧](bundle/index.md) · [検索できるサイト](https://squne121.github.io/PIKB/) · [AI 向け目次](llms.txt)

## 読み方

製品系列の評価と、個々の環境で条件がそろうかどうかを区別してください。更新やバックポートで評価は変わります。運用判断の際は記事の確認日と配布元の最新情報を照合してください。

本文は Open Knowledge Format v0.3 に沿った Markdown です。記事の内容は公開資料に基づく技術情報です。診断ファイルやシステム固有の情報を投稿しないでください。
