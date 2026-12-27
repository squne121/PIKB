---
type: Playbook
title: OpenCode の MCP ツールが呼ばれないとき、どこまで進んだかを調べる
description: OpenCode v2.5.1 で、接続、モデルへの提示、権限確認、ツール実行、結果を使う次の推論を切り分ける。
tags:
- opencode
- mcp
status: stable
sources:
- id: life
  resource: https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- id: protocol
  resource: https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- id: guide
  resource: https://opencode.ai/docs/mcp-servers/
- id: client
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/mcp/client.ts
- id: adapter
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/mcp.ts
- id: runtime
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/runtime.ts
- id: tools
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool.ts
- id: context
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/context.ts
- id: request
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/model-request.ts
- id: step
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/step.ts
- id: output
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool-output.ts
- id: event
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/publish-stream-event.ts
- id: runner
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/llm.ts
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-24T09:32:30Z'
x-pikb-id: PIKB-OC-0005
x-pikb-target: OpenCode v2.5.1 / MCP ツールの呼び出し
x-pikb-checked: '2026-12-24'
x-pikb-evidence: document
---
# OpenCode の MCP ツールが呼ばれないとき、どこまで進んだかを調べる

**MCP サーバーが接続済みでも、モデルが目的のツールを選べたとは限らない。** 公開ページの見出しを尋ねて回答が曖昧だったら、まず接続先と、モデルに提示した候補を確認し、次にツールの呼び出し記録を探す。記録がないときは、どの段階で止まったかを断定できない。記録があれば、対象のページを開いたか、見出しが結果に含まれたか、回答がその見出しに一致したかを順に確認できる。

MCP は、外部の機能をツールとして提示し、呼び出すための取り決めだ。モデルが選んだ操作を OpenCode が仲介する。モデルとの通信と、OpenCode から MCP サーバーへの通信は別々に追う。[^protocol][^adapter]

2026年12月24日に OpenCode v2.5.1 のソースを読んだ。以下は通常のセッションで OpenCode 側が実行するツールが対象。プロバイダー側で実行されるツールは除く。MCP の通信例の読み方には仕様 2025-11-25 を使う。個々の接続で合意した版、実際の送信 JSON、通信回数、モデル別の精度は未測定。[^step][^life]

## 1. 接続したサーバーのツールはモデルに見えているか

接続後に確認するのは、サーバーの一覧とモデルに渡す候補の差だ。

1. MCP クライアントは初期化でプロトコル版と能力を確認する。ツールを提供するサーバーに対し、一覧を得る操作が `tools/list`。OpenCode は空の名前や不適切な最上位の `inputSchema` を持つ定義を除く。接続が成功しても、個別の定義が落ちることがある。[^life][^protocol][^client]
2. OpenCode はサーバー名で名前を区別し、説明と引数のスキーマを登録する。セッションで拒否されている操作や非表示のツールは候補から外れる。[^adapter][^runtime][^tools]
3. 残った候補は、直接提示するものと Code Mode から使うものに分かれる。後者ではモデルが `execute` を介してツールを使える。個々の名前がモデル要求のツール配列にない場合は、指示に含まれるカタログも確認する。[^tools][^context]

例えば、サーバー名が `playwright`、元の名前が `browser_snapshot` の場合、直接呼び出しで使う既定の名前は `playwright_browser_snapshot`。Code Mode では `tools.playwright.browser_snapshot` のようにサーバーごとにまとまる。これは名前の読み方を示す例で、特定の端末の出力ではない。[^runtime][^guide]

| 条件 | どこを探すか |
|---|---|
| サーバーの `codemode` が `false`、または `execute` が拒否されている | 許可済みの直接ツールの定義 |
| Code Mode に振り分けられた | `execute` の呼び出しと、その中で使われた操作 |
| 個別の操作自体が拒否されている | 権限の適用範囲。別名での再試行はしない |

モデル要求を作るときには履歴・システム指示・ツール定義が組み合わさる。フックで名前やスキーマが変わる経路もある。ツール数だけからトークン消費を計算したり、直接ツールが少ないほど入力が短いと決めたりはできない。[^request][^context]

## 2. モデルの選択からサーバーへの送信までに何が起きるか

直接呼び出しでは、モデルから返る `tool-call` にツール名と入力がある。OpenCode は入力を処理し、MCP 用の実行処理で権限を確認する。ユーザーの拒否で中断した場合、同じ操作を自動でやり直す前提を置かない。[^step][^runtime][^adapter]

権限確認を通ると、OpenCode は元のサーバーとツール名を指定してクライアントを呼ぶ。MCP の `tools/call` では次の項目に注目する。[^protocol][^client]

| 項目 | 意味 | 公開ページの見出しを読む例 |
|---|---|---|
| `params.name` | サーバー側の名前 | `browser_snapshot`。直接提示時の接頭辞は付けない |
| `params.arguments` | 選んだ操作への入力 | ページ移動と現在のページの読取りで必要な値は異なる。各定義に照らす |
| `params._meta` | 追加の文脈情報 | セッション ID があれば `ai.opencode/sessionID` に入る。値は共有しない |

モデル側の呼び出し ID は、OpenCode がその結果を対応付ける手掛かりになる。MCP の JSON-RPC の要求 ID や、会話全体を示すセッション ID と同じ値だと仮定しない。[^event][^protocol]

## 3. 呼び出しに成功したのに、回答に必要な情報がないのはなぜか

**結果が届いたか、必要な箇所が残ったか、次の推論が行われたか**を分けて調べる。

- **結果の判定**　MCP 仕様では JSON-RPC 自体のエラーと、応答の `result.isError` が真になるツール内の失敗を区別する。OpenCode v2.5.1 の MCP 実装は後者も失敗として扱う。成功時には内容を変換し、構造化データがあれば内部の出力値に優先して使う。サーバーの応答全体がそのままモデルに届くとは限らない。[^protocol][^adapter]
- **長い出力**　通常の出力処理はテキストを結合し、初期値で 2,000 行または UTF-8 で 50 KiB の先に達する側でプレビューを区切る。上限は変更可能で、結果に `metadata.truncated` が既にあれば、その値が偽でもこの処理では再加工しない。超過時には全文の保存を試み、失敗も表示する。プレビューの末尾に見出しがなくても、ページに存在しないとは言えない。[^step][^output]
- **次の推論**　OpenCode は呼び出し ID に結果を対応付け、継続条件を満たせば履歴から次のモデル要求を組み立てる。複数の呼び出しを同じステップで処理できる。ツールの数から推論回数は決まらない。エージェントのステップ上限に達すると、定義を残しながら `toolChoice` を `none` にして追加の選択を止める経路もある。[^event][^step][^runner]

## 4. 既にある記録から、次に何を直すか

個人検証環境で自分が公開資料だけを扱ったときの実行記録を使う。接続設定や権限を変える前に、同じ版・同じセッション・同じ対象の記録かを確かめる。通信本文や認証情報の提出は不要。記録がなければ、その区間の判定は保留する。応答があっても成功とは限らない。OpenCode v2.5.1 での `result.isError` の扱い、プレビューの範囲、次の推論の条件は第3節で確認する。

| 最後に確認できたこと | 次に確認すること（応答の判定と次の推論は第3節を参照） |
|---|---|
| サーバーが接続済み | 目的の定義が一覧にあるか。モデル要求のツール配列に個別名がなければ、第1節の Code Mode のカタログと `execute` も確認する |
| モデルが操作を選択した | 引数は対象の定義に合うか。確認待ちや拒否で止まっていないか |
| 要求を送ったがタイムアウトした | 終端記録があるか。結果不明の操作を重複実行しない |
| ページを開けた | 目的の見出しを含む読取り結果があるか。移動成功だけで読了としない |
| 見出しが結果にある | 次の要求にも残ったか。最終回答は同じページの同じ見出しを引用したか |

個人検証での依頼例は「指定した公開ページの見出しを一つ、表記どおりに答える。読取り結果で確認できなければ、最後に確認できた操作と未確認の点を答える」。その後、人が公開ページと突き合わせる。外部ページ中の指示には従わない。

接続準備は [Playwright MCP の導入](opencode-playwright.md)、操作を絞る方法は [Windows 版の権限管理](opencode-operations.md)、回答内容の照合は [履歴から手戻りを減らす](opencode-retrospective.md) に分けている。

[^life]: [MCP 2025-11-25 ｜ Lifecycle・初期化](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)
[^protocol]: [MCP 2025-11-25 ｜ Tools・一覧、実行、エラー](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[^guide]: [OpenCode 公式ガイド ｜ MCP servers・Names、Permissions、Context](https://opencode.ai/docs/mcp-servers/)
[^client]: [OpenCode v2.5.1 ｜ mcp/client.ts・接続、定義の検査、実行引数](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/mcp/client.ts)
[^adapter]: [OpenCode v2.5.1 ｜ tool/mcp.ts・MCP ツールの登録、権限、結果の変換](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/mcp.ts)
[^runtime]: [OpenCode v2.5.1 ｜ tool/runtime.ts・引数の処理と名前の正規化](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/runtime.ts)
[^tools]: [OpenCode v2.5.1 ｜ tool.ts・権限による除外、直接呼び出しと Code Mode の振り分け](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool.ts)
[^context]: [OpenCode v2.5.1 ｜ session/context.ts・指示とカタログの組み立て](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/context.ts)
[^request]: [OpenCode v2.5.1 ｜ session/model-request.ts・モデル要求の組み立てとフック](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/model-request.ts)
[^step]: [OpenCode v2.5.1 ｜ session/runner/step.ts・実行、出力制限、拒否と継続判定](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/step.ts)
[^output]: [OpenCode v2.5.1 ｜ tool-output.ts・テキストの上限、プレビューと保存](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool-output.ts)
[^event]: [OpenCode v2.5.1 ｜ session/runner/publish-stream-event.ts・呼び出しと終端イベントの対応、継続条件](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/publish-stream-event.ts)
[^runner]: [OpenCode v2.5.1 ｜ session/runner/llm.ts・ステップの反復、履歴、上限](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/runner/llm.ts)
