---
type: Playbook
title: Windows に OpenCode CLI を導入して最初の応答を確認する
description: 単体版の選択、PowerShell での版確認、モデル選択と応答試験を分けて進める。
tags:
- opencode
- windows
- setup
status: stable
sources:
- id: oc
  resource: https://opencode.ai/docs/
- id: config
  resource: https://opencode.ai/docs/config/
- id: providers
  resource: https://opencode.ai/docs/providers/
- id: models
  resource: https://opencode.ai/docs/models/
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T13:19:01Z'
x-pikb-id: PIKB-OC-0001
x-pikb-target: OpenCode V2 / Windows / PowerShell
x-pikb-checked: '2026-12-20'
x-pikb-evidence: document
---
# Windows に OpenCode CLI を導入して最初の応答を確認する

**導入作業はファイルと設定を変更する。** 既に導入済みなら、再インストールを省き [日常運用](opencode-operations.md) から始める。保存や通信を許可できない端末には導入しない。

対象は Windows 用 OpenCode V2 の CLI。2026年12月20日に公式資料を確認した。Windows 実機での試験は未実施。[^oc]

## 1. 配布物を選ぶ

まず PowerShell で既存のコマンドと OS のアーキテクチャを確認する。既に利用中の版があれば、入れ替えの要否を判断する。

```powershell
Get-Command opencode -All -ErrorAction SilentlyContinue
$runtime = [System.Runtime.InteropServices.RuntimeInformation]
$runtime::OSArchitecture
```

公式 Intro の単体 CLI ダウンロード欄で、Windows の該当する配布物を選ぶ。デスクトップアプリと CLI は別の配布物。[^oc]

| OS と CPU | 選ぶ配布物 |
|---|---|
| X64 で AVX2 対応 | Windows x64 |
| X64 で AVX2 非対応 | Windows x64 baseline |
| Arm64 | Windows ARM64 |

OS アーキテクチャの表示だけでは AVX2 対応は分からない。CPU 仕様と仮想環境で利用可能な機能を照合する。配布元と版を確認して許可された場所に展開し、実行ファイルのあるディレクトリで次を確認する。PATH の恒久変更や管理者としての起動は前提にしない。

```powershell
.\opencode.exe --version
.\opencode.exe --help
```

期待するのは選んだ実行ファイルと版が対応し、ヘルプが読めること。ここではまだモデル接続やツールの利用可否を判断できない。

## 2. 会話を始める前に

1. 公開資料だけを扱う個人用の検証場所を選ぶ。親階層の指示、設定、既存プラグインや MCP が読み込まれ得る。信頼できないプロジェクトで起動しない。[^config]
2. [日常運用のツール制限例](opencode-operations.md) を確認する。最初の応答試験では MCP を接続しない。
3. 初回接続先、保存される資格情報、履歴、課金、ネットワーク利用を確認する。承認されたプロバイダーがなければ版確認で終了する。

## 3. 初回応答を確認する

公開資料だけの検証場所で PowerShell を開き、配置先をフルパスで指定して起動する。次のパスは例。実際の配置先に置き換える。

```powershell
& 'C:\Tools\OpenCode\opencode.exe'
```

初回接続が必要な場合だけ TUI の `/connect` で選択する。キーは認証画面で扱い、会話本文に書かない。`/models` で目的の接続先とモデルを確認する。[^providers][^models]

```text
ツールを使わずに、次の文を一文に要約してください。
「今日は版を確認した。接続試験は明日行う。」
```

**CLI の版が表示されただけでは、モデルへの接続は未確認だ。** 接続先とモデルを選ぶところまでは準備に当たる。選んだモデルから今回の問いに応答が返り始めたら、そのやり取りでの接続は確認できる。応答の一部しか読めなければ、回答全体の受取りは未確認とする。

回答を最後まで受け取ったら、元の文と照合する。「今日は版を確認した」「接続試験は明日の予定」の両方を一文で伝え、余計なツール要求がなければ、この要約の目的を達成した。「接続試験も済んだ」と答えたら、応答は得られても要約は誤りだ。すべての通信先の安全性を確認したことにはならない。

## 4. つまずいたとき

| 症状 | 最初に切り分けるもの |
|---|---|
| 版が違う | 配置先を直接指定した場合と PATH 経由を比較 |
| モデルが出ない | 接続先、認証、利用権限、設定の優先順位 |
| 応答の途中で止まる | ツール操作がないと確認できた場合だけ、接続先とモデルの選択を見直し、ツールなしで短い公開文について一問だけ試す。表示の途切れだけで接続失敗と決めない |
| 操作の結果が分からない | 同じ依頼を再送しない。既存の記録で該当する操作がどう終わったかを確かめ、分からなければ保留する |
| 想定外の操作が始まる | 中断し、エージェントと実効権限を確認。追加許可を与えない |

戻す場合は作業を終了し、導入した経路と版を特定して、その配布物だけを対象にする。設定、認証情報、会話履歴の扱いは別に確認し、既存の設定ディレクトリを一括削除しない。

[^oc]: [OpenCode ｜ インストールと配布ファイル](https://opencode.ai/docs/)
[^config]: [OpenCode ｜ config](https://opencode.ai/docs/config/)
[^providers]: [OpenCode ｜ providers](https://opencode.ai/docs/providers/)
[^models]: [OpenCode ｜ models](https://opencode.ai/docs/models/)
