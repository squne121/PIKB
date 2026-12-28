---
type: Playbook
title: Windows 版 OpenCode の権限と更新確認を管理する
description: OpenCode 2.5.1 の更新確認とモデル一覧の自動取得を個別に管理する。設定ファイル、起動方法、権限、配布前の確認手順。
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
- id: release
  resource: https://github.com/anomalyco/opencode/releases/tag/v2.5.1
- id: update
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/services/updater.ts
- id: boot
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/server-process.ts
- id: catalog
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/models-dev.ts
- id: routes
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/server/src/routes.ts
- id: default
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/default.ts
- id: global
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/util/src/global.ts
- id: roots
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/util/src/global-roots.ts
- id: setlocal
  resource: https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/setlocal
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-28T02:50:41Z'
x-pikb-id: PIKB-OC-0002
x-pikb-target: Windows 版 OpenCode 2.5.1 / CLI・TUI
x-pikb-checked: '2026-12-21'
x-pikb-evidence: mixed
---
# Windows 版 OpenCode の権限と更新確認を管理する

**本体の更新確認とモデル一覧の自動取得は別々に設定します。** Windows 向けの配布例と検証結果は第3節にまとめました。

文章の整理だけなら、ツールを使わない構成から始める。作業用ファイルの作成やログの提出は前提にしない。OpenCode 自体が扱う履歴・設定・キャッシュやモデルへの送信を許容できない場所では起動しない。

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

## 3. Windows で更新確認とモデル一覧の自動取得を管理する

**OpenCode 2.5.1 の Windows 版 CLI を対象に、メンバーが同じ設定で TUI を起動する場合を考えます。** 本体の更新確認はユーザー共通の設定ファイルで止められます。公開モデル一覧の自動取得も止める場合は、同じ設定ファイルだけでは足りません。[^release][^config][^boot]

| 目的 | 設定する場所 | 範囲 |
|---|---|---|
| 本体の新しい版を起動時や定期的に確認しない | グローバル設定の `update` | CLI の自動確認。手動更新やパッケージ管理ツールは別 |
| 公開モデル一覧を自動取得しない | 起動するプロセスに `OPENCODE_DISABLE_MODELS_FETCH=1` を渡す | OpenCode のカタログ取得。内蔵・キャッシュ済みの候補は残り得る |
| 利用できるモデルや外部通信先を制限する | プロバイダーの構成、認可、ネットワークの制御 | 上の二つだけでは保証できない |

ここでの「モデル一覧」は `models.opencode.ai` から取得するカタログです。`/models` での候補の絞り込み、接続先によるモデル列挙、推論リクエスト、Web 検索とは経路が異なります。候補が画面に残るだけでは取得の有無を判断できません。[^catalog][^network]

### 3.1 本体の更新確認を止める

標準の配置先はユーザーごとの `%USERPROFILE%\.config\opencode\opencode.jsonc` です。構成ディレクトリを変更している場合は、実際の読込先を確認します。これは全プロジェクトに共通のユーザー設定です。[^roots][^global][^update]

```json
{
  "update": "disable"
}
```

既存ファイルがある場合は、最上位の `update` だけを追加または修正します。例でファイル全体を上書きすると、接続先や権限設定が失われます。別の設定例と組み合わせる場合も、最上位のオブジェクトは一つです。

- `"disable"` は更新確認を省略します。`"notify"` は確認して通知する既定値です。`"auto"` は自動インストールを許可します。[^config]
- 2.5.1 の更新処理はグローバル設定ディレクトリの `config.json`、`opencode.json`、`opencode.jsonc` の順に調べ、最後に認識できた値を採ります。プロジェクト直下だけの指定は効きません。管理用ディレクトリに置くだけでこの処理に効くとも判断できません。[^update]
- 自動確認を停止する場合は、配布担当者が更新情報とセキュリティ修正を確認し、試験済みの版を配り直す時期を決めます。

### 3.2 モデル一覧の自動取得を止める

2.5.1 のサーバー起動処理は環境変数を読み、カタログ取得の可否を決めます。`opencode.jsonc` に同名のキーを追加して無効にする設定は、この起動経路では確認できません。[^boot][^routes][^catalog]

**設定ファイルしか配布できない場合**は、3.1 で止められるのは本体の更新確認までです。モデル一覧の自動取得停止が必須なら、配布条件を満たすまで展開を保留します。

**起動用ファイルも配布できる場合**は、管理者が確認した `opencode.exe` と同じ保護されたフォルダーに次の `Start-OpenCode.cmd` を置きます。利用者は許可された作業フォルダーから、このファイルをフルパスで呼び出します。作業フォルダーは起動元のままです。

```bat
@echo off
setlocal EnableExtensions DisableDelayedExpansion
if not exist "%~dp0opencode.exe" exit /b 2
set "OPENCODE_DISABLE_MODELS_FETCH=1"
"%~dp0opencode.exe"
exit /b %errorlevel%
```

`setlocal` はバッチ内の変数変更を局所化します。ユーザーや端末の環境変数を永続変更せず、起動する子プロセスに値を渡せます。実行ファイルを直接起動した場合や、すでに起動していたサーバーには適用されません。起動用ファイルの利用は強制的な通信制限にはなりません。[^setlocal][^boot]

### 3.3 配布前に確かめること

1. **対象を固定する。** 公式配布元、版、CPU、実行ファイルのハッシュ、設定の読込先を確認します。Desktop 版、IDE 拡張、別サーバー接続は別の試験対象です。
2. **条件を比較する。** 個人の隔離した検証環境で、条件ごとに新しいプロセスと独立した設定・キャッシュを使います。認証情報や実データを入力せず、外部要求を拒否するローカルプロキシの記録と、許可されたネットワーク記録を照合します。
3. **宛先ごとに判定する。** 既定条件で要求を観測できた経路について、設定後の起動時と定期処理を比較します。対象版の実装上の間隔はモデル一覧が5分、本体の確認が10分です。起動後12分以上を試験の目安とし、キャッシュ、遅延、再試行を考慮します。[^catalog][^default]
4. **配布可否を判断する。** 起動失敗、観測経路不明、想定外の宛先、直接起動時との差異が未解決なら判定を保留します。戻す場合は変更前の設定値と起動経路を復元し、新しいプロセスで再確認します。

#### 観測例と限界

**Windows Server 2022**　上記の起動用ファイルによる抑止効果は未確認です。

**Linux での比較（2026年12月21日）**　隔離環境で公式 Linux x64 版 2.5.1 の TUI を疑似端末から起動し、各条件1回、約15秒の起動時の要求を比較しました。数字はローカル拒否プロキシで観測した要求件数です。外部サーバーへの到達や Windows での効果は分かりません。

| `update` の指定 | モデル一覧の取得停止 | `opencode.ai` | `models.opencode.ai` |
|---|---|---:|---:|
| 指定なし | なし | 1 | 3 |
| グローバルで `"disable"` | なし | 0 | 3 |
| グローバルで `"disable"` | あり | 0 | 0 |
| プロジェクトだけで `"disable"` | あり | 1 | 0 |

グローバル設定だけを変更した行では、モデル一覧の要求が残りました。両方が0件だった行でも、定期処理、プロキシを通らない経路、プラグイン、MCP、実モデル利用時の通信は未検証です。

## 4. 日常の使い分け

1. `/new` で目的が異なる作業を分ける。新しい会話が永続設定や既存履歴を消すわけではない。
2. `/models` と `/agents` で選択を確認する。問いを一つに絞り、公開された入力、出力形式、禁止操作を先に示す。[^tui]
3. 回答が届いたら、問いに答えているか、引用した原文がその結論を支えるかを確かめる。推測や確認していない行為が「実施済み」に変わっていないかを見る。
4. 権限要求、同じツールの繰り返し、入力にない固有名詞が出たら中断する。再開する前に、操作の有無と結果を確かめる。

- **公開文の読解中に応答が途切れたら**、まずツール操作の有無を確かめる。操作がなかったと確認できた場合に限り、接続先とモデルの選択、指示の内容、ツールの利用条件の順に見直す。新しい会話でツールを使わず、短い公開文について一問だけ試す。
- **操作の有無や結果が分からない場合**は、新しい会話でも同じ依頼を再送しない。同じセッションの既存記録で、対象の操作と終了時の結果を照合する。タイムアウトだけでは未実行と判断できない。結果を確認できなければ再実行を保留する。

**長引いたら、最後に何が進んだかを確かめます。** Windows 版 OpenCode 2.5.1 で個人が公開文を読む架空例です。同じ版・セッション・対象の既存記録を比べます。ツールの例は許可済みの MCP を OpenCode が直接呼び出す場合に限ります。[選択・送信・結果と次の推論の見分け方（第2〜4節）](opencode-mcp-flow.md)も参照してください。

| モデルの文・操作の提案（表示） | 推論基盤が返した終了理由 | OpenCode 側で確認できたこと | 利用者の判断 |
|---|---|---|---|
| 公開文の読取りを一度提案 | まだ不明 | 一つの要求で読取り済みの範囲が第1節から第3節まで広がった | **継続**。中断条件に該当せず、上限内なら時間がかかってもその要求を待つ。追加で送らない |
| 「確認します」が二度見え、答えは増えない | 記録なし | ツール操作がなかったと確認済み | **応答を中断**。再表示の可能性もあり、同じ文だけで生成や送信の回数は決められない |
| 同じ見出しの読取りを繰り返し提案 | 記録なし | 同じツール・対象・引数で二度送信し、同じ結果を受信。次の推論でも同じ操作が選ばれたが、今回は送信前 | **反復に気づいたら次の操作を中断**。前の結果に見出しがあるか確認する。引数が伏字なら同じ入力かは保留する |
| 見出しの読取りを提案 | 生成は正常終了 | ページを開き、読取り要求を送信後にタイムアウト | **再実行を保留**。ページを開けても見出しの取得は不明。読取り要求に対応する終了結果を確認できるまで、新しい会話でも再送しない |

終了理由はその回の生成についての情報です。記録がなければ推定しません。OpenCode 2.5.1 には、設定したステップ上限に達すると `toolChoice` を `none` にして追加のツール選択を止める経路があります（上記リンク先の第3節）。上限に達したら止めますが、それだけでループとは判定できません。上限の設定や接続の成功からは、文章や操作の反復を自動検出できるかも分かりません。

最後の例で、推論基盤との通信だけを見ても、OpenCode がその後に何を送ったかは分かりません。手元で要求と結果を照合できれば、この確認に中継（Gateway）の追加は不要です。追加すれば保守対象が増え、通信内容を扱う場所も増え得ます。記録が足りなければ判定を保留し、原因が分からないままクライアントやシェルを替えません。

## 5. 次に読む記事

- [公開資料をどこで切り出すか](opencode-context.md)　引用だけでは条件が足りないときは、原文の該当節に戻り、主語と例外、表なら列見出しと注記まで確認する。条件がそろわなければ判断を保留する。
- [別の読み手に再鑑を頼む](opencode-kiro.md)　先の回答を伏せ、同じ公開文と問いを渡す。読み手が自分の結論と根拠を記録してから、先の回答と比べる。
- [許可済みの MCP でどこまで進んだかを調べる](opencode-mcp-flow.md)　既存の記録で接続、ツールの選択、実行結果、回答への反映を順に追う。結果不明の操作は再送しない。
- [公開された CVE 記事を読み合わせる](opencode-cve-review.md)　ツールなしの使い方。
- [Playwright MCP で公開ページを確認する](opencode-playwright.md)　ブラウザーの利用自体が許可されている場合の別構成。

[^network]: [OpenCode ｜ network](https://opencode.ai/docs/network/)
[^config]: [OpenCode ｜ config](https://opencode.ai/docs/config/)
[^permissions]: [OpenCode ｜ permissions](https://opencode.ai/docs/permissions/)
[^mcp-servers]: [OpenCode ｜ mcp-servers](https://opencode.ai/docs/mcp-servers/)
[^agents]: [OpenCode ｜ agents](https://opencode.ai/docs/agents/)
[^tui]: [OpenCode ｜ TUI](https://opencode.ai/docs/cli/tui/)
[^release]: [OpenCode v2.5.1 公式配布物](https://github.com/anomalyco/opencode/releases/tag/v2.5.1)
[^update]: [v2.5.1 ｜ 設定の優先順位と更新判定](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/services/updater.ts)
[^boot]: [v2.5.1 ｜ サーバーの起動オプション](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/server-process.ts)
[^catalog]: [v2.5.1 ｜ カタログの取得とキャッシュ](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/models-dev.ts)
[^routes]: [v2.5.1 ｜ カタログ設定の受け渡し](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/server/src/routes.ts)
[^default]: [v2.5.1 ｜ TUI の更新確認](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/default.ts)
[^global]: [v2.5.1 ｜ 設定ディレクトリの選択](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/util/src/global.ts)
[^roots]: [v2.5.1 ｜ ホームからの既定パス](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/util/src/global-roots.ts)
[^setlocal]: [Microsoft Learn ｜ setlocal](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/setlocal)
