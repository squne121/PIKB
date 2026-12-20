---
okf_version: "0.3"
title: "PIKB"
description: "Linux とインフラ技術の調査・運用ナレッジ"
---
# PIKB ｜ インフラ技術ノート

Linux を中心に、脆弱性の判断と運用手順をまとめています。

## 最新の更新

- 2026-12-20 ｜ 運用ナレッジ ｜ [OpenCode で脆弱性調査を支援する](wiki/playbook/opencode-cve-review.md)
- 2026-12-20 ｜ 脆弱性調査 ｜ [CVE-2026-146172 32ビット環境での XFS 処理停止](wiki/reference/cve-2026-146172.md)
- 2026-12-20 ｜ 運用ナレッジ ｜ [Linux カーネルのビット幅と XFS の利用状況を調べる](wiki/playbook/kernel-width.md)

## 脆弱性調査

- [CVE-2026-146172 32ビット環境での XFS 処理停止](wiki/reference/cve-2026-146172.md) — 原文で確認する成立条件と影響。実機、Ksplice Uptrack、SOS、診断資料の読み方。

## 運用ナレッジ

- [OpenCode で脆弱性調査を支援する](wiki/playbook/opencode-cve-review.md) — 初動調査から実機・SOS・第三者資料の照合、報告まで。調査用ディレクトリとコマンドのひな型付き。
- [Linux カーネルのビット幅と XFS の利用状況を調べる](wiki/playbook/kernel-width.md) — 実機、sos report、製品別の診断資料から稼働カーネルと対象パスの情報を照合する。
