---
type: Playbook
title: OpenCode の権限と会話を管理する
description: モデルへの入力、ツールの実行、外部通信を分けて確認し、意図しない操作を止める。
tags:
- opencode
- permissions
status: stable
sources:
- id: network
  resource: https://opencode.ai/docs/network/
- id: config
  resource: https://opencode.ai/docs/config/
- id: permissions
  resource: https://opencode.ai/docs/permissions/
- id: mcp-servers
  resource: https://opencode.ai/docs/mcp-servers/
- id: agents
  resource: https://opencode.ai/docs/agents/
- id: tui
  resource: https://opencode.ai/docs/cli/tui/
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T12:53:34Z'
x-pikb-id: PIKB-OC-0002
x-pikb-target: OpenCode V2 / TUI・設定
x-pikb-checked: '2026-12-20'
x-pikb-evidence: document
---
# OpenCode の権限と会話を管理する

**文章の整理だけなら、ツールを使わない構成から始める。** 作業用ファイルの作成やログの提出は前提にしない。OpenCode 自体が扱う履歴・設定・キャッシュやモデルへの送信を許容できない場所では起動しない。

## 1. 何を許可するか

| 区分 | 確認すること |
|---|---|
| モデル入力 | 選択されたプロバイダー、モデル、会話、読み込まれる指示と文脈 |
| 操作 | シェル、ファイルの読み書き、外部取得、サブエージェント、MCP の各権限 |
| 通信 | モデルの宛先、プロキシ、プラグインや MCP の個別通信。ツール禁止だけでは通信遮断を保証できない |
| 保存 | セッションとログの扱い、保存先の規則、消去の可否 |

OpenCode のネットワーク設定とブラウザーなど別プロセスの設定は個別に確認する。業務資料の入力を試験に使わない。[^network][^config]

## 2. 会話だけに絞る例

設定変更が許された個人の検証プロジェクト向け。V2 の `opencode.jsonc` に置く最小例で、既存の設定を丸ごと置き換えない。V1 の `permission` や `bash` と記法が異なる。[^permissions]

```json
{
  "permissions": [
    { "action": "*", "resource": "*", "effect": "deny" }
  ]
}
```

これは許可判定の対象になる操作を広く拒否する設定例。後から一致する規則、エージェント固有の指定、管理ポリシーも確認する。設定は保存が必要な導入時の作業で、会話ごとに作成しない。接続済みの MCP の起動を抑えるにはサーバー設定の `disabled` も別に確認する。[^mcp-servers]

Plan の説明には “shell commands remain permission-controlled” とある。Plan を選んだだけでシェルや計画ファイルの作成を完全に防げるとは限らない。[^agents]

## 3. 日常の使い分け

1. `/new` で目的が異なる作業を分ける。新しい会話が永続設定や既存履歴を消すわけではない。
2. `/models` と `/agents` で選択を確認する。問いを一つに絞り、公開された入力、出力形式、禁止操作を先に示す。[^tui]
3. 回答中の出典と本文を照合する。推測や確認していない行為が「実施済み」に変わっていないかを見る。
4. 権限要求、同じツールの繰り返し、入力にない固有名詞が出たら中断する。新しい会話で短い公開例を使い、モデル選択、指示、ツールの順に切り分ける。

## 4. 次に読む記事

- [公開された CVE 記事を読み合わせる](opencode-cve-review.md)　ツールなしの使い方。
- [Playwright MCP で公開ページを確認する](opencode-playwright.md)　ブラウザーの利用自体が許可されている場合の別構成。

[^network]: [OpenCode ｜ network](https://opencode.ai/docs/network/)
[^config]: [OpenCode ｜ config](https://opencode.ai/docs/config/)
[^permissions]: [OpenCode ｜ permissions](https://opencode.ai/docs/permissions/)
[^mcp-servers]: [OpenCode ｜ mcp-servers](https://opencode.ai/docs/mcp-servers/)
[^agents]: [OpenCode ｜ agents](https://opencode.ai/docs/agents/)
[^tui]: [OpenCode ｜ TUI](https://opencode.ai/docs/cli/tui/)
