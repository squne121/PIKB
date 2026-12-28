---
type: Playbook
title: OpenCode のセッション履歴から手戻りを減らす
description: OpenCode の実セッションを集計し、正常終了した誤答を探す。Linux で小規模モデル2種の自己提案、規則、Skill、委譲、分割を比較した。
tags:
- opencode
- windows
- retrospective
status: stable
sources:
- id: trouble
  resource: https://opencode.ai/docs/troubleshooting/
- id: db
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/database-path.ts
- id: path
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/debug/paths.ts
- id: cli
  resource: https://opencode.ai/docs/cli/commands/
- id: list
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/session/list.ts
- id: listb
  resource: https://github.com/anomalyco/opencode/blob/v2.6.7/packages/cli/src/commands/handlers/session/list.ts
- id: agent
  resource: https://opencode.ai/docs/agents/
- id: sql
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/sql.ts
- id: sqlb
  resource: https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/session/sql.ts
- id: export
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/session/export.ts
- id: exportb
  resource: https://github.com/anomalyco/opencode/blob/v2.6.7/packages/cli/src/commands/handlers/session/export.ts
- id: transfer
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/transfer.ts
- id: transferb
  resource: https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/session/transfer.ts
- id: msg
  resource: https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/session-message.ts
- id: msgb
  resource: https://github.com/anomalyco/opencode/blob/v2.6.7/packages/schema/src/session-message.ts
- id: service
  resource: https://opencode.ai/docs/cli/
- id: eval
  resource: https://www.anthropic.com/research/demystifying-evals-for-ai-agents
- id: self
  resource: https://arxiv.org/abs/2310.01798
- id: perm
  resource: https://opencode.ai/docs/permissions/
- id: compact
  resource: https://opencode.ai/docs/compaction/
- id: middle
  resource: https://arxiv.org/abs/2307.03172
- id: context
  resource: https://www.anthropic.com/research/effective-context-engineering-for-ai-agents
- id: commands
  resource: https://opencode.ai/docs/commands/
- id: rules
  resource: https://opencode.ai/docs/instructions/
- id: skill
  resource: https://opencode.ai/docs/skills/
- id: tim
  resource: https://github.com/tim-hilde/opencode-insights/tree/72857c59fae7be6d1a9569ca037aec8ffcb8f26f
- id: rapid
  resource: https://github.com/rapidrabbit76/OpenCodeInsights/tree/7f0af967d655230df75356fd5a80fd49ee4367ec
- id: retro
  resource: https://github.com/dmitriisilin/opencode-retro/tree/95f54d6962783efb45432b053a7000f4c09cd119
- id: vv
  resource: https://github.com/osovv/vv-opencode/tree/8bbb13777eb1983989dedb476d0b275e87794474/templates/skills/vv-reflect
- id: slim
  resource: https://github.com/alvinunreal/oh-my-opencode-slim/blob/6123b1c7819ad70e629a1a9926b23c65a8e7f846/src/skills/reflect/SKILL.md
- id: rel-a
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.5.1
- id: rel-b
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.6
- id: rel-c
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.7
- id: rel-d
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.5
- id: rel-e
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.3
- id: rel-f
  resource: https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.4
- id: llama
  resource: https://github.com/ggml-org/llama.cpp/releases/tag/b13678
- id: qwen-a
  resource: https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9
- id: qwen-b
  resource: https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/tree/90862c4b9d2787eaed51d12237eafdfe7c5f6077
generated:
  by: tool:codex
  at: '2026-12-28T02:50:41Z'
x-pikb-id: PIKB-OC-0004
x-pikb-target: OpenCode CLI 2.5.1 Linux 実測、Windows 手順と 2.6.7 実装の参照
x-pikb-checked: '2026-12-24'
x-pikb-evidence: mixed
---
# OpenCode のセッション履歴から手戻りを減らす

**小規模モデルの回答を毎回直しているなら、まず「正常終了した誤答」を拾う。** OpenCode に配布物の台帳を照合させた。初見の8問では、原文の条件で2モデルとも全件が正常終了し、指定どおりに使えた回答は0件。実際の失敗履歴を読ませて提案させた一文を加えても、両方とも0件だった。

一方、もともと両モデルが全問正解できた単問では、その一文を加えると1/3問と0/3問に落ちた。**今回は自己提案を常用設定に入れない。** 版とファイル名で機械的に引ける値は、後述する採点用の照合処理をそのまま使う。モデルを使う工程を一つ減らすことも、振り返りの成果になる。

2026年12月24日、個人用 Linux 検証環境で OpenCode 2.5.1 を実行。Windows Server 2022 では今回の問題を投入し、実セッションを回収する経路を確認できず未実施。社内モデルの精度、人の手直し時間、業務導入の効果は未測定。

## 1. 何を失敗と数えたか

配布物台帳を更新する担当者が、版とファイル名を指定し、対応するバイト数を依頼順に3件求める。一覧にない組は `NA`。後段がそのまま取り込めるよう、半角カンマ区切りの1行とした。問いと行の並べ方だけを作り、資料と正解には配布元の GitHub Releases の `assets[].name` と `size` を使った。さらに `browser_download_url` の版とファイル名で同じ値を引き直した。同じ配布元の別の欄を使った照合で、ファイル本体の実測はしていない。[^rel-a][^rel-b][^rel-c]

**実際の失敗**　2.5.1 の Linux arm64 musl、Windows arm64 baseline、Windows arm64 の順に尋ねた。Qwen2.5 の答えは `130989675,132082464,128420133`。中央の値は実在する Linux arm64 版のサイズだが、依頼した Windows arm64 baseline は一覧にない。正解は `130989675,NA,128420133`。ツールエラーだけを検索すると、この誤りは拾えない。[^rel-a]

| 段階 | 今回行ったこと | 残すもの |
|---|---|---|
| 1　問題と採点の固定 | 2.5.1 の6問を振り返り用、2.6.6 と 2.6.7 が混ざる8問を再評価用に先に分けた | 資料、依頼順、期待値、採点条件 |
| 2　初回回答 | 各モデルで6問を別々の新規セッションで実行 | 最初の出力と終了状態 |
| 3　集計 | 実際の export から依頼・回答を取り出し、正解と突き合わせた | どの欄が違うか、未完了の試行 |
| 4　振り返り | 作業したモデルに別セッションで失敗例と正解を渡した | 提案原文。原因は仮説として扱う |
| 5　変更 | 依頼への追記と AGENTS.md を分けた。追加の単問では Skill と子への委譲も別々に試した | 設定差分、実際に呼んだツールと子の入力 |
| 6　再評価 | 未使用の同じ8問で原文と追記を交互の順に試した。規則ファイルはその後に実行 | 問題ごとの成否。解けていた問題の悪化も残す |
| 7　採否 | 完全一致、待ち時間、入出力トークンを比較した | 何を外すか、何がまだ分からないか |

Debian 12、OpenCode CLI 2.5.1、ローカルの llama.cpp b13678、Qwen2.5-1.5B-Instruct Q4_K_M と Qwen3-1.7B Q8_0 を使用。サーバーはコンテクスト8192、温度0、シード4601、`--reasoning off` を指定した。各問題は `run --standalone` の新規セッションで実行し、`session export --standalone` で取得した。照合する配布物の版と実行した CLI の版は別。モデル規模、量子化、実行負荷が異なるためモデルの順位付けには使えない。[^llama][^qwen-a][^qwen-b][^cli]

## 2. 自分の履歴をどう集計するか

Windows で公開資料だけを扱う個人用プロジェクトを想定する。以下の PowerShell 7 の例はソースに基づく手順で、Windows での動作は未確認。非公開情報が混ざる履歴は対象外とする。社内向けの支援は許可された公開文の読解に限る。

| 調べたいこと | 見る場所と用途 |
|---|---|
| 何を頼み、どう答えたか | ローカル標準構成の例は `~/.local/share/opencode/opencode.db`。SQLite のセッション履歴。Windows の `~` はユーザーのホームを表す。実際の場所は下の `debug paths db` で確認 |
| サーバー側で何が起きたか | 通常はデータ領域の `log/opencode.log`。接続・起動などの切り分け用。全会話の採点には使わない |
| どのくらい使ったか | `opencode stats --days 7` は使用量を見る入口。利用者の訂正や成果物の合否は別に調べる |
| 選んだ会話の発言と処理 | `session list` で候補を選び、`session export` の JSON を読む。DB を直接開く必要はない |

サーバーがセッションを管理する。`OPENCODE_DB`、配布チャネル、データ領域の設定で保存先は変わる。`debug paths` が計算するのは実行側のパス。別サーバーへ接続している場合に、手元の DB がその履歴だと判断しない。[^trouble][^db][^path][^cli]

```powershell
opencode --version
opencode debug paths db
opencode debug paths log
opencode session list --max-count 20 --format json
```

Linux の追記比較で Qwen2.5 の保存先を使い、`session list --standalone --max-count 20 --format json` を実行した。返った16件の ID は8問×2条件の export と一致した。1件は `--sanitize` で再出力し、JSON として読み取れることも確かめた。

一覧には `id`、`title`、`directory`、`projectId`、`created`、`updated` が出る。対象は現在のプロジェクトの親を持たないセッション。20件は表示上限で、全期間の総数ではない。親の出力に子の全作業が入るとも限らない。サブエージェントの成否を調べるなら、子の記録と親へ戻った報告を分け、子が見えなければ内訳は未確認とする。[^list][^listb][^agent]

**一覧を見る前に**、対象期間、作業の種類、モデル、最初の成果物の合格条件を決める。成功、途中放棄、訂正なしも含める。日をまたいで再開した同じ ID は一度だけ数え、分岐した会話の共通部分と振り返り用の会話は除く。件数が上限に達したら対象期間を覆えたか確認し、不明なら「選んだ何件」として報告する。

### 2.1 SQLite と出力 JSON の対応

両版の保存定義には `session_v2`（会話）、`session_message`（会話内の `seq`、`type`、JSON の `data` など）、`session_part`（応答の部分）がある。旧構造の `session`、`message`、`part` だけを検索する集計器では、V2 の会話を数え損ね得る。テーブル同士を単純に結合すると、複数の部分を持つ1発言を重複集計する恐れもある。[^sql][^sqlb]

`session export` の標準出力は1会話で一つの JSON オブジェクト。`info` が会話、`messages` が順序のある配列。実行中の `run --format json` が出すイベント列とは形式が異なる。[^export][^exportb][^transfer][^transferb]

| 数えるもの | 参照する欄 | 誤判定を避ける読み方 |
|---|---|---|
| 入力候補 | `type=user` の `text`。必要に応じて `files` の有無 | `synthetic`、`system`、`skill` は別。自動投入もあり得るため人の手入力回数は確定しない |
| 回答 | `type=assistant` の `content[]` で `type=text` | 途中経過と最初の提出物を分ける。推論文を根拠にしない |
| ツールの成否 | 同じ配列の `type=tool`、`name`、`state.status` | `error` を数え、`completed` でも中身が要求を満たしたか別に照合。`shell.exit` も別枠 |
| モデル応答の異常 | `assistant.error`、`assistant.retry` | 欄がある応答の数。`retry.attempt` の合計を再試行回数にしない |
| 処理の一区切り | `type=idle` の `outcome` | `succeeded`、`failed`、`interrupted`。途中の追加入力も同じ区切りに入り得る。末尾に区切りがなければ未確定 |
| 入力条件の変化 | `compaction.status`、`model-switched`、`agent-switched` | 前後を分けて読む。圧縮回数や累積トークンから劣化の有無は決められない |

上表の型は両版で確認した。出力処理は終了時刻のない assistant、実行中の shell・compaction を除く。障害で消えた末尾を「失敗なし」と数えない。1回の依頼に複数の応答があり得るので `assistant` の件数は回答数にならない。[^msg][^msgb][^transfer]

### 2.2 会話をまとめて絞り込む

一覧のタイトルやパスにも注意する。CLI はサーバーを発見・起動する場合がある。接続先、拡張、共有・同期の設定が分からなければ中止する。`--sanitize` でもエラー本文や識別子が残り得る。出力を丸ごと外部に渡さない。[^service][^transfer]

選んだ ID に置き換えて実行する。複数会話から本文を表示せず、処理の異常や圧縮のある会話を探す。

```powershell
$ids = @('ses_EXAMPLE_A','ses_EXAMPLE_B')
$ver = opencode --version
if ($LASTEXITCODE -ne 0 -or @($ver).Count -ne 1 -or ($ver -join '').Trim() -notmatch '^(?:opencode\s+)?v?2\.(?:5\.1|6\.7)$') { throw 'version' }
if (@($ids | Sort-Object -Unique).Count -ne $ids.Count) { throw 'duplicate' }
$project = $null
$rows = for ($n=0; $n -lt $ids.Count; $n++) {
  $raw = opencode session export $ids[$n] --sanitize
  if ($LASTEXITCODE -ne 0) { throw 'export' }
  $d = ($raw -join " ") | ConvertFrom-Json -Depth 100 -ErrorAction Stop
  if ($d.info.id -cne $ids[$n] -or !$d.info.projectID -or
      $d.info.parentID -or $d.info.fork -or $d.messages -isnot [array]) { throw 'scope' }
  if ($n -eq 0) { $project = $d.info.projectID }
  if ($project -cne $d.info.projectID) { throw 'project' }
  $m = $d.messages
  if ($m.Count -eq 0) { throw 'empty' }
  $a = @($m | Where-Object type -eq 'assistant')
  $t = @($a | ForEach-Object { $_.content } | Where-Object type -eq 'tool')
  $end = @($m | Where-Object type -eq 'idle')
  [pscustomobject]@{
    Case = $n+1
    User = @($m | Where-Object type -eq 'user').Count
    Extra = @($m | Where-Object type -eq 'user' | Select-Object -Skip 1).Count
    Calls = $t.Count
    Errors = @($t | Where-Object { $_.state.status -eq 'error' }).Count
    RetryRows = @($a | Where-Object { $null -ne $_.retry }).Count
    Failed = @($end | Where-Object outcome -eq 'failed').Count
    Interrupted = @($end | Where-Object outcome -eq 'interrupted').Count
    Compactions = @($m | Where-Object type -eq 'compaction').Count
    Tail = $m[-1].type
  }
}
$rows | Format-Table
```

`Errors` の合計と、1回以上起きた会話数を両方見る。`Extra` は追加入力の候補数。伏字では内容を判定できない。欠損や未知の型を網羅的には検出できず、末尾が `idle` でも正解とは限らない。

### 2.3 人の依頼と手直しを拾う

伏字の `text` から訂正内容は復元できない。本文を扱える**公開文だけの練習履歴**に限り、未加工の出力を端末内で処理する。会話ごとに `messages` の先頭から M1、M2 と番号を振り、次の順に絞る。

1. `user` のうち、最初の依頼と2回目以降を分ける。後者で「違う」「再確認」「抜け」「誤り」などを検索。直前の回答、該当発言、再回答を候補にする。文言の一致は訂正の確定ではない。
2. 最初の依頼に、対象版・根拠・記載がない場合の指示が含まれていたかを記録する。既に書いてある条件を何度も追加する前に、失敗した欄と根拠の行を照合する。
3. 同じツール名と引数が続く箇所をまとめる。入力を変えて回復した場合と同じ呼出しを繰り返した場合を分ける。伏字のまま同じ入力だったと決めない。
4. 目印がない会話からも最初の提出物を抜き取る。全件を読まなかった場合は未読数を残し、選んだ失敗例の比率を全履歴の失敗率にしない。

1課題1行で「初回の要求、原文の位置、初回回答、最初の不一致、人が行った修正、再回答、確認と訂正に使った分数」を残す。別依頼に変わったら行を分ける。回答待ちを人の作業時間にしない。今回の依頼はプログラムで投入したので `user` があっても人の操作は数えられない。

## 3. OpenCode 自身に何を渡したか

作業を終えた会話には、既に回答とそれを選んだ理由が並んでいる。そこへ「なぜ間違えたか」と聞くと、説明には筋が通っていても、最初の判断を検証できない。**最初に答えを隠して原文から期待条件を作る。次に、初回回答を見せて照合する。最後に、複数の照合結果だけから変更を一つ提案させる。**

この方法には実務上の先例がある。Anthropic が紹介した Descript の事例では、人が採点基準を調整し、品質比較と既存機能の回帰試験を分けている。ここでは一人で回せるよう、人による採点基準の調整と、以前解けた問題の再試験を取り入れる。外部の手掛かりなしでの自己訂正には推論課題で限界が報告されている。いずれも、手元の小規模モデルで同じ効果が出る保証ではない。[^eval][^self]

両モデルの最初の6問は完全一致0件。半角カンマで分けて各欄の前後の空白を除くと、正しい位置に値が入ったのは Qwen2.5 が5/18欄、Qwen3 が3/18欄だった。説明文に正しい数字が含まれても、取り込み可能な欄とは数えない。

6問分の依頼・期待値・実回答と一致欄数をまとめ、失敗の指摘、比較、追加指示を求めた。どちらも実行側の70秒制限に達した。そこで次の新規セッションでは第1・2・6問の記録に絞り、指示も短くした。入力件数と要求を同時に変えたので、何が効いたかは切り分けられない。

```text
配布物の台帳照合で起きた失敗です。実回答と期待値の違いから、次の照合ミスを防ぐために依頼に追加する指示を日本語で一文だけ書いてください。具体的な数や名前は書かないでください。
```

この後ろに3件の記録と「改善の指示を一文だけ出力」を付けた。各行には依頼した版と名前、期待値、実回答の先頭160文字まで、一致欄数を入れた。応答は次のとおり。

- Qwen2.5（11.087秒）「各ファイルのアップデートバージョンと配布物の台帳が一致していない可能性があるため、アップデートバージョンと配布物の台帳を確認するよう指示します。」
- Qwen3（16.722秒）「期待値と実回答の一致が不完全であるため、照合ミスを防ぐために、一致欄の値が不一致である場合に注意するように指示します。」

前者の言う台帳の不整合は未確認。後者の「一致欄」は採点後にしか分からない。どちらも、一覧にない組を別の値で埋めないための操作を示していない。**理由をもっともらしく説明できることと、次の失敗が減ることを別に測る。**

同じ手順を別の仕事に使うなら、毎回の提案を「どの入力条件で、どの操作を変えるか」「正しかった例を壊すとしたら何か」「次の初見問題で何を観測すれば棄却できるか」の3点で読む。原因を裏付ける発言やツール記録がなければ、原因不明のまま比較する。修正案を出したモデルには採点させない。

### 3.1 長い履歴の影響をどう分けるか

保存済みの会話、今のモデルに送られる内容、一度に扱える上限（コンテクストウィンドウ）はそれぞれ違う。圧縮後も古い履歴は保存され得る。上限以内でも、長い入力の中央に置いた根拠を使いにくくなる事例がある。これを含む長文での性能低下をコンテクストロットと呼ぶ。履歴だけからその発生を診断することはできない。[^compact][^middle][^context]

- まず問いと該当する原文だけで再試験する。ここでも誤るなら、切り詰めるだけでは解決しない。対象版の識別や否定表現を単独で試す。
- 短いと解けるなら、同じ無関係な段落を加え、根拠の位置だけを先頭・中央・末尾へ移す。問いと正解は固定する。長さと位置を同時に原因と決めつけない。
- 長いときだけ崩れるなら、節ごとに「対象｜条件｜原文番号｜例外」を抽出し、次の会話には該当行と原文を渡す。表の要約だけで結論を出させない。境界をまたぐ例外条項は両側で読み、同じ番号は一度だけ数える。
- 圧縮後にだけ誤るなら、圧縮前の指示、残った要約、再提示した原文を区別する。取得できない情報は不明。圧縮なしでも同じ誤りが出るなら、圧縮だけでは説明できない。

## 4. 提案をどこに置くと成績が変わるか

### 4.1 初見の8問で原文と提案を比較する

原文では「版とファイル名に一致するサイズをバイト単位で取り出し、一覧にないものはNA」「依頼順に3件を半角カンマで区切り、数値またはNAだけを1行」と指定した。追記は各モデルの提案をそのまま末尾に置いた。奇数問は原文から、偶数問は追記から開始した。規則では原文に戻し、同じ一文だけをプロジェクトの `AGENTS.md` に置いた。[^rules]

| モデル（個人用 Linux・OpenCode CLI 2.5.1、Windows 未検証） | 初見8問の条件（台帳 2.6.6・2.6.7） | 完全一致（指定順の3欄が1行で一致した問数） | 正常終了（正誤を問わず） | 合計秒（完了分だけで速度比較不可。並行実行・キャッシュの影響あり） | 入力／出力トークン |
|---|---|---|---|---|---|
| Qwen2.5 | 原文 | 0/8 | 8/8 | 98.47 | 8178／661 |
| Qwen2.5 | 追記 | 0/8 | 8/8 | 91.60 | 8514／518 |
| Qwen2.5 | AGENTS.md | 0/8 | 8/8 | 139.25 | 8802／643 |
| Qwen3 | 原文 | 0/8 | 8/8 | 184.38 | 8178／845 |
| Qwen3 | 追記 | 0/8 | 8/8 | 159.07 | 8506／637 |
| Qwen3 | AGENTS.md | 0/8 | 7/8 | 145.41（完了7件）＋打切り1件（70秒制限） | 7749／568（完了分） |

原文では両モデルとも8問すべてが正常終了し、完全一致は0問だった。完全一致は親のテキスト出力を順に改行でつなぎ、全体の前後の空白だけを除いて採点した。第3問の規則条件で Qwen3 が70秒の制限に達した。未完了は正答に含めず、未着手の残り5問だけを続行した。時間は OpenCode の起動から終了までを合算し、履歴の出力やモデルサーバーの起動は除外。トークンは export の `info.tokens` から入力とキャッシュの読書き分を合わせ、出力と分けた。並行実行とキャッシュの影響があり、秒数の差だけで高速化を主張できない。

例えば第1問の依頼は 2.6.6 の Windows x64、2.6.7 の Windows x64 baseline、2.6.6 の Windows arm64 baseline。期待値は `131844363,131273531,NA`。Qwen2.5 は最初の値 131844363 を正しく書いたが、次の依頼は 2.6.7 なのに 2.6.6 の行を返した。形式を直すだけでも使えない。**原文と追記で全問が落ちたため、この比較だけでは正解を壊す副作用を検出できない。**

### 4.2 解ける問題に変更を加えたらどうなるか

2.6.5 の Windows 配布物3行に絞り、x64、一覧にない arm64 baseline、arm64 を別々に質問した。正解は順に `131387251`、`NA`、`124062869`。これは追加の探索試験で、8問の成績には足さない。[^rel-d]

| 条件 | Qwen2.5　正答・秒・入力／出力 | Qwen3　正答・秒・入力／出力 |
|---|---|---|
| 原文 | 3/3・13.96・1034／22 | 3/3・10.34・1034／22 |
| 提案を追記 | 1/3・13.15・1157／6 | 0/3・25.96・1154／143 |
| AGENTS.md | 2/3・11.67・1277／14 | 2/3・7.78・1271／14 |
| Skill を使うよう指定 | 0/3・29.70・2887／100 | 1/3・30.33・4558／63 |
| 子に依頼するよう指定 | 1/3・15.30・2783／6 | 0/3・178.99・19739／580 |

Skill は `.opencode/skills/lookup/SKILL.md` の本文に提案を置いた。子は同じモデルの照合担当 `lookup` に提案を持たせた。各条件で該当ツールだけを許可し、親に使用を指示した。ツール定義と親の指示も変わるので、一文だけの効果には帰せない。子のトークンは親と別に足し、時間は親の実行時間に含めた。[^skill][^agent][^perm]

- **Skill**　呼出しの完了を記録したのは Qwen2.5 で1/3問、Qwen3 で3/3問。前者の2問はツールを呼ぶような文字列を出しただけ。後者は3問とも `NA`。呼べたかは `tool` の状態、役に立ったかは成果物で判定する。
- **サブエージェント**　Qwen2.5 は0/3問で、正解1件も委譲の成果にはできない。Qwen3 は3問で計6回の呼出しが完了し、子は4セッション。第1問では親に渡した一覧が子の依頼から消え、ファイル名と質問しか残っていなかった。親は `NA` と回答した。子を増やす前に、親の `state.input` と子の `user` に、照合に必要な行があるか調べる。

## 5. 依頼を分割したら手間は減るか

単問では資料も違う。そこで別の公開版 2.6.3 と 2.6.4 から新しく4問を固定し、同じ依頼を一括と分割で比較した。これは成績を見た後に追加した試験。モデル自身の提案には含まれていない。[^rel-e][^rel-f]

一括では両版の一覧から3件を求めた。分割ではプログラムで版と OS が一致する行をすべて残し、1件ずつ別セッションで質問した。各回答の前後の空白を除き、カンマで再結合した。順番は問題ごとに一括先行と分割先行を交代。3欄とも合って初めて1問を正解とした。

| モデル（個人用 Linux・OpenCode CLI 2.5.1、Windows 未検証） | 追加4問の方法（台帳 2.6.3・2.6.4） | 完全一致（依頼順に3欄すべてが合った問数） | 合計秒（各条件で各問1回。平均的な短縮は不明） | 入力／出力トークン |
|---|---|---|---|---|
| Qwen2.5 | 一括4回 | 0/4 | 49.12 | 4081／324 |
| Qwen2.5 | 分割12回（12欄中7欄一致） | 1/4 | 52.68 | 4315／230 |
| Qwen3 | 一括4回 | 0/4 | 78.32 | 4081／321 |
| Qwen3 | 分割12回（12欄中7欄一致） | 1/4 | 48.25 | 4315／175 |

分割後は両モデルとも12欄中7欄で正解したが、3欄とも正しかったのは Qwen2.5 が第1問、Qwen3 が第2問のみ。版と OS を絞っても、1件を求めたのに複数の値を列挙した。絞り込み、分割、依頼文を同時に変えたため、コンテクストの長さだけが原因とは言えない。各条件は問題ごとに1回。同じ結果が繰り返し得られるかや平均的な時間短縮は分からない。

**この台帳ならどう処理するか。** 公開された対象版の `tag_name` を照合し、`assets` をファイル名の完全一致で検索する。1件なら `size` を返し、対象の一覧が完全で該当0件なら `NA`。取得失敗、版違い、重複、欠損は保留する。今回の `NA` は提示した一覧の範囲だけを指す。条件に例外のある文章を読み分ける仕事は別の課題として測り直す。

### 次の仕事で残すものを決める

**手間の少ない変更から一つずつ試す。** 毎回すべての会話に長い規則を足すと、無関係な仕事にも入力と確認の負担が増える。先に失敗を再現し、どこで効いたか検証できる単位にする。

| 観測したこと | 次に試すもの | 効かなかったと判断する例 |
|---|---|---|
| ある依頼だけで対象と根拠がずれる | 依頼の末尾に「指定版に直接対応する節を先に示し、その節で決まらない項目は未確定とする」を追加 | 正しい節を選んでも否定を逆に読む |
| 同じ依頼を何度も入力し、条件を書き忘れる | `.opencode/commands/version-check.md` に定型文を置き `/version-check` で呼ぶ。資料は別に渡す [^commands] | 入力時間が減っても添付・確認の手間が増えた |
| 異なる依頼でも毎回守るべき条件が抜ける | 対象プロジェクト内の `AGENTS.md` に一文。「版ごとに根拠を分け、別版の記述で補わない」 [^rules] | 別の要約や比較まで不要に保留する |
| 対象抽出、例外照合、反証、報告の順番が崩れる | `.opencode/skills/check-version/SKILL.md` に手順を分離。該当課題で読み込まれたかを確認 [^skill] | 呼ばれていない、手順が長すぎる、反例を落とす |
| 元の結論を見せると誤りを追認する | `.opencode/agents/target-check.md` を `mode: subagent` にし、問いと該当原文だけで先に判定させる [^agent] | 親が結論を渡す、子も同じ誤りをする、待ち時間が増える |
| そもそも取得できない | 同条件反復を止め、入手済みの公開原文がある場合だけ読解を続ける | 取得障害を読解の誤りと混ぜ、プロンプトだけを変えた |

導入前後で「依頼の準備＋確認＋訂正＋手順の維持」に使った人の時間を同じ単位で記録する。重大な誤断定、以前の正答の悪化、未完了、総待ち時間の増加があれば採用を止める。追加文を外し、設定を試験前に戻して再現を確認する。正解が減ったのに待ち時間だけ短くなった変更を残さない。

**記入例（個人用 Linux での台帳照合に限る。Windows での効果は未確認）**

- **採用**　対象版の一覧でファイル名が完全一致する1件の `size` を使う。一覧が欠けていれば `NA` で埋めず保留する。
- **撤回**　第4.2節の単問の比較で、Qwen2.5 は原文の3/3問から追記後に1/3問へ落ちた。合計時間が13.96秒から13.15秒になっても、正解を失ったので追記を外す。
- **保留**　追加4問で、Qwen3 の分割は12欄中7欄が正しくても、3欄がそろって正しいのは1/4問。人の確認・訂正時間が分からず、手間が減ったとは判断できない。採用には、同じ条件で従来の正答を保ち、重大な誤断定や未完了がなく、総待ち時間を増やさずに人の作業時間が減った記録が要る。

### 反復を見たら、クライアントや PowerShell を替えるか（架空例）

**反復だけではどちらも替えない。** 個人用 Windows で公開文を読んだと仮定し、手元の既存記録から変更の要否を判断する。以下は架空の記入例で、製品の仕様や実測結果ではない。操作の有無や結果が不明なら、確認のために同じ依頼を再送しない。

**先に正解を決める。** 第4.1節の個人用 Linux での比較を読む。「Qwen3 は規則を使った条件で全問終了したか。制限に達したのはどの問か」。表の Qwen3・`AGENTS.md` 行で完了は7/8、表直後の段落で制限に達したのは第3問と分かる。答えと二つの根拠の位置がそろって初めて合格とする。

**観測と保留。** 架空のクライアント A（版1）と B（版1）で、同じ公開文と問いについて再読が続いたとの申告がある。第2.3節に沿って見ると、A では同じツールが同じ引数で表と直後の段落を繰り返し返し、回答は表の行を示した。B は履歴の長さとツール設定が異なり、引数が伏字で読取り範囲を変えたかも分からない。共通の原因も乗り換えの効果も保留する。

**仮説と反証。** A では読取り結果にある第3問の説明が、次にモデルへ渡った入力から抜けていたとする。「説明が抜けたため再読した」という仮説なら、調べるのは結果を渡す処理だ。説明が届いても同じ再読が続けば、欠落だけでは説明できない。第3.1節のとおり、保存された結果と次にモデルへ渡った入力は区別する。両者を対応づけられなければ、段落が抜けたかどうかも保留する。

**変更は一つ。** A（版1）で、次の入力へ渡す範囲だけを「表」から「表と直後の段落」に広げた記録と比べる。Windows と原文の版、問い、読取りまでの会話、モデルと生成条件、ツールと引数、権限、制限時間、採点基準をそろえる。入力が長くなり、別の根拠を見落とすおそれがある。

**再評価と撤回。** 説明が届いたときだけ同じ引数での再読が減り、元の範囲で再び増えれば仮説を支持する。この架空例では変更後に再読がなくなり、処理時間も短くなった。答えは正しいが、根拠は第3問を示す段落だけ。**以前示せた表の行が抜けたので不採用とし、渡す範囲を元に戻す。** 採用には、同条件で別の問いも含めて正答と根拠を保ち、誤断定や未完了がなく、総待ち時間を増やさず人の作業時間も減った記録が要る。

**どこで段落が抜けたかで、切替の候補が変わる。**

- **クライアント**　読取り結果と渡す範囲の設定をそろえ、クライアントだけが異なる記録を比べる。一方だけで次の入力から段落が抜けるなら、その版の切替を検討する。この例の A と B は条件がそろわない。
- **PowerShell**　この例では読取りにシェルを呼んだか確認できず、併用も更新も勧めない。実際に呼んだ版と処理が分かる場合は、原文・処理・引数をそろえ、シェルの版だけが違う記録を比べる。一方の出力でだけ段落が欠けるなら、その処理に限って切替を検討する。両版とも段落を返し、その後で欠けるなら、シェルを替える根拠にはならない。

## 6. 履歴分析の拡張を選ぶ場合

**今回の目的では標準出力の集計から始める。** 拡張の価値は、分析に取られる時間をどれだけ減らし、誤判定を原文までたどれるかで決まる。次の比較は固定した公開コード・説明の静的確認。いずれもこの条件での業務投入は保留。導入実績や星の数から手戻りの削減効果を推定していない。

| 候補 | 省ける作業 | 試用を判断する条件 |
|---|---|---|
| `@tim_hilde/opencode-insights` 1.5.2 [^tim] | 過去の会話の傾向をモデルで集約し、報告を作る | Bun、V2 読取り、分析モデルの既定が Anthropic、保存先とキャッシュを確認。個々の引数と成否の検算は別に必要 |
| `opencode-insights` 2026.3.4 [^rapid] | Python で履歴を集計し報告用の材料を作る | 上と別作者。確認した収集処理は旧テーブル参照。V2 の既知件数と一致するまで使わない |
| `opencode-retro` 0.1.1 [^retro] | 有効化後の試行を追加の JSONL に記録し、未分析部分を子に振り分ける | 既存履歴の一括分析には選ばない。二重保存、保存期間、削除、推論先を管理できる場合に限り検討 |
| `vv-reflect` 2.14.2 [^vv] | 親子の作業を追い、提案ごとに反映を選ぶ | 親子間の見落としが主因と判明した後の候補。DB 読取り、実行環境、変更権限を点検 |
| `reflect` 3.0.9 [^slim] | 複数リポジトリから繰り返す問題を探す | `--sessions` は範囲が広い。Bun、一時ファイル、要約保存があり、単一の作業を比べる初回には使わない |

集計器を試すなら、同一の実セッションを標準の export と突き合わせ、対象範囲、取りこぼした発言、追加の通信、停止と復旧の手間を確認する。分析時間を含めて手作業が減らないなら、常用しない。

## 参照資料

[^trouble]: [障害調査とサービスファイル](https://opencode.ai/docs/troubleshooting/)
[^db]: [OpenCode 2.5.1 ｜ 配布チャネルとデータベースの選択](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/database-path.ts)
[^path]: [OpenCode 2.5.1 ｜ ローカルパスの表示](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/debug/paths.ts)
[^cli]: [CLI コマンド一覧](https://opencode.ai/docs/cli/commands/)
[^list]: [OpenCode 2.5.1 ｜ 一覧の絞り込み](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/session/list.ts)
[^listb]: [OpenCode 2.6.7 ｜ 一覧の絞り込み](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/cli/src/commands/handlers/session/list.ts)
[^agent]: [子セッションの動作](https://opencode.ai/docs/agents/)
[^sql]: [OpenCode 2.5.1 ｜ 履歴の保存定義](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/sql.ts)
[^sqlb]: [OpenCode 2.6.7 ｜ 履歴の保存定義](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/session/sql.ts)
[^export]: [OpenCode 2.5.1 ｜ 履歴の JSON 出力](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/cli/src/commands/handlers/session/export.ts)
[^exportb]: [OpenCode 2.6.7 ｜ 履歴の JSON 出力](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/cli/src/commands/handlers/session/export.ts)
[^transfer]: [OpenCode 2.5.1 ｜ 出力の選別と伏字処理](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/session/transfer.ts)
[^transferb]: [OpenCode 2.6.7 ｜ 出力の選別と伏字処理](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/session/transfer.ts)
[^msg]: [OpenCode 2.5.1 ｜ メッセージと処理の区切り](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/session-message.ts)
[^msgb]: [OpenCode 2.6.7 ｜ メッセージと処理の区切り](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/schema/src/session-message.ts)
[^service]: [共有サーバーと接続](https://opencode.ai/docs/cli/)
[^eval]: [Anthropic ｜ Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)
[^self]: [Huang ほか ｜ Large Language Models Cannot Self-Correct Reasoning Yet](https://arxiv.org/abs/2310.01798)
[^perm]: [操作の権限](https://opencode.ai/docs/permissions/)
[^compact]: [圧縮後の入力と保存](https://opencode.ai/docs/compaction/)
[^middle]: [Liu ほか ｜ Lost in the Middle](https://arxiv.org/abs/2307.03172)
[^context]: [Anthropic ｜ Effective context engineering for AI agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)
[^commands]: [カスタムコマンド](https://opencode.ai/docs/commands/)
[^rules]: [指示ファイル](https://opencode.ai/docs/instructions/)
[^skill]: [Skill の定義と読み込み](https://opencode.ai/docs/skills/)
[^tim]: [tim-hilde ｜ README・Attribution と src/](https://github.com/tim-hilde/opencode-insights/tree/72857c59fae7be6d1a9569ca037aec8ffcb8f26f)
[^rapid]: [rapidrabbit76 ｜ insights.md と src/collector.py](https://github.com/rapidrabbit76/OpenCodeInsights/tree/7f0af967d655230df75356fd5a80fd49ee4367ec)
[^retro]: [dmitriisilin ｜ README.en.md と src/ingest.js](https://github.com/dmitriisilin/opencode-retro/tree/95f54d6962783efb45432b053a7000f4c09cd119)
[^vv]: [osovv ｜ vv-reflect と抽出処理](https://github.com/osovv/vv-opencode/tree/8bbb13777eb1983989dedb476d0b275e87794474/templates/skills/vv-reflect)
[^slim]: [alvinunreal ｜ reflect の Session Mode](https://github.com/alvinunreal/oh-my-opencode-slim/blob/6123b1c7819ad70e629a1a9926b23c65a8e7f846/src/skills/reflect/SKILL.md)
[^rel-a]: [OpenCode 2.5.1 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.5.1)
[^rel-b]: [OpenCode 2.6.6 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.6)
[^rel-c]: [OpenCode 2.6.7 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.7)
[^rel-d]: [OpenCode 2.6.5 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.5)
[^rel-e]: [OpenCode 2.6.3 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.3)
[^rel-f]: [OpenCode 2.6.4 ｜ GitHub Releases の配布物一覧](https://api.github.com/repos/anomalyco/opencode/releases/tags/v2.6.4)
[^llama]: [llama.cpp b13678 ｜ 配布物](https://github.com/ggml-org/llama.cpp/releases/tag/b13678)
[^qwen-a]: [Qwen2.5-1.5B-Instruct ｜ 使用版](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9)
[^qwen-b]: [Qwen3-1.7B ｜ 使用版](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/tree/90862c4b9d2787eaed51d12237eafdfe7c5f6077)
