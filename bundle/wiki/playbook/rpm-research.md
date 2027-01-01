---
type: Playbook
title: 公開 RPM で機能の有無を調べる
description: インストールせずに署名・収録ファイル・ソースを確認し、配布物の事実と実行時の状態を分ける。
tags:
- linux
- rpm
- maintenance
status: stable
sources:
- id: yum
  resource: https://yum.oracle.com/
- id: key
  resource: https://linux.oracle.com/security/gpg/
- id: verify
  resource: https://man7.org/linux/man-pages/man8/rpmkeys.8.html
- id: query
  resource: https://man7.org/linux/man-pages/man8/rpm.8.html
- id: backport
  resource: https://access.redhat.com/security/updates/backporting
- id: live
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/ksplice-user/ksplice-UsingtheuptrackupgradeCommandtoManageKspliceUpdates.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-26T12:26:38Z'
x-pikb-id: PIKB-OPS-0005
x-pikb-target: Linux / RPM / Oracle Linux 6・7 の配布例
x-pikb-checked: '2026-12-21'
x-pikb-evidence: mixed
---
# 公開 RPM で機能の有無を調べる

**「この版に ss は入っているか」なら、対象の RPM を照会すれば答えられる。「当時どの接続を記録したか」には、実際の採取記録が要る。** 最初に問いを分けておくと、調査のためだけに古い OS を起動する必要があるか判断できる。

資料と照会例の確認日は 2026年12月21日。例は Oracle Linux 6・7 系の x86_64 用公開 RPM。手順の前半は、他の RPM 配布製品でも適用する版と配布元を確認して使える。

```mermaid
flowchart TD
    A["知りたい機能と版を決める"] --> B["配布元の説明を読む"]
    A --> C["署名と収録物を確認"]
    B --> D["実行時の確認が要るか判断"]
    C --> D
    D --> E["結論と未確認事項を記す"]
```

## 1. 考え方　どこまで証明できるか

| 問い | 先に見るもの | 答えられないこと |
|---|---|---|
| このコマンドを配布しているか | 対象のバイナリ RPM のファイル一覧 | どのホストに導入されたか |
| 特定の表示形式を実装しているか | 対応するソース RPM、パッチとビルド条件 | どの条件でその形式が出力されたか |
| 機能を組み込んだか | 同一ビルドのカーネル設定とモジュールの収録先 | ロード済みか、機能を利用中か |
| 修正されているか | 配布元の修正情報と稼働版、適用済み更新 | 適用前の被害の有無 |

例えばカーネル設定の `=m` はモジュールとしてビルドする指定。別パッケージへの分割や最小構成向けの収録差もある。逆に `=y` なら組み込みなので、対応するモジュールファイルがなくても矛盾しない。

## 2. 作業手順　対象の配布物を選ぶ

1. 製品、OS 系列、アーキテクチャ、パッケージ名、Epoch があればその値、Version、Release、配布チャネルをそろえる。名前が同じでも初期メディアと更新チャネルの内容は異なり得る。Oracle Linux では公式の Yum Server から探す。[^yum]
2. 一般配布版と製品専用版、初期導入用と更新用を分ける。旧版を見つけられないときは近い版を「比較用」と記載する。
3. 配布元の URL、確認日、ファイル名、ハッシュを控える。同一ファイルを再度選ぶためのハッシュと、配布元を確かめる署名は役割が異なる。

### 2.1 署名を確かめる

以下は調査用の隔離環境に、公開 RPM と、公式の指紋に照合済みの公開鍵を登録した専用 RPM データベースがある場合の例。一般ユーザーで照会する。パッケージをインストールしない。検証用 DB やキャッシュが更新される可能性があるので、保守中のホストでは行わない。[^key][^verify]

```sh
P=./iproute-4.11.0-30.el7.x86_64.rpm
DB="$PWD/rpmdb"
sha256sum "$P"
rpmkeys --dbpath "$DB" --checksig --verbose "$P"
```

署名とダイジェストの両方を読む。`NOKEY`、署名なし、署名失敗、想定外の鍵、検証不能のいずれかならいったん中止。鍵の短い ID だけで信頼せず、公式に掲載された指紋と照合する。検証を無効化して先に進めない。

### 2.2 パッケージと収録先を調べる

版の照会、一覧の取得、名前の検索は、各処理の直後に成否を確認します。版の照会に失敗しても検索結果が出る場合があり、一覧取得に失敗してもエラーの表示自体は成功し得ます。最後の結果だけで全体の成功を判断しないでください。先頭の照会には Epoch が含まれません。必要な版情報が欠けた場合、処理に失敗した場合、検索の不一致とエラーを区別できない場合は保留します。不一致から分かるのは、この一覧に条件と一致するパスが見つからなかったことまでです。

上と同じシェルで、署名確認後に実行する。`-p` はファイルを照会対象にする指定。`-l` で一覧を取得する。失敗と「一覧にない」を分けるため、先に照会の成否を確かめる。[^query]

```sh
rpm --dbpath "$DB" -qp --qf '%{NAME} %{VERSION}-%{RELEASE} %{ARCH} %{SOURCERPM}\n' "$P"
if files=$(rpm --dbpath "$DB" -qpl "$P"); then
  printf '%s\n' "$files" | grep -E '/ss$'
else
  printf '%s\n' 'RPM query failed'
fi
```

実測した出力の抜粋。実験では専用に展開した RPM ツールと調査用のファイルパスを使用した。

```text
iproute 4.11.0-30.el7 x86_64 iproute-4.11.0-30.el7.src.rpm
/usr/sbin/ss
```

最後のフィールドは対応するソース RPM の名前。入手できた場合はその署名も確認し、隔離した場所で spec ファイルのソース、パッチ、条件分岐、ファイル一覧を読む。配布物のスクリプトをそのまま実行しない。

## 3. 分析　収録と動作を分けて判定する

上の例で確定したのは、この配布物が `/usr/sbin/ss` を含むこと。次のように問いを一段ずつ進める。

| 次の問い | 次に必要な証拠 | 判定例 |
|---|---|---|
| 旧版でも PID は `pid=` 表記か | ソースの書式と同条件での表示 | 値が位置だけで表される版もある。[QEMU での比較](qemu-socket-lab.md) を参照 |
| 当時その版を使ったか | 同じ時点の RPM 一覧、実行パス、採取引数 | 別の実行ファイルを選んでいたら、RPM の版だけでは保留 |
| 過去の接続を記録したか | 同一時刻の採取対象と実際の出力 | 待受だけを採取した記録では確立済み接続を判定できない |

**反例**　ある機能が一覧にない理由は、パッケージの分割、別名、異なるアーキテクチャでも説明できる。確認した一つの RPM に収録されていないことを、製品全体の非搭載に広げない。

## 4. 報告　再調査に残す情報

「配布元と版 → 確認したファイルと欄 → 判断 → 残る条件」の順に書く。例は「公開 iproute RPM に ss が収録されていた。採取に使われたかは未確認。既存資料で実行パス、引数、日時を確認する」。

**調査記録のどこまでを公開するか。** 配布元の公開ページから同じ版をたどれる場合に限り、照合に必要な URL やハッシュを示す。取得時だけ使える一時 URL、限定配布物の識別情報や内部一覧は手元に残す。例えば「この版の RPM のファイル一覧では指定名を検出できなかった」と書き、別パッケージ、別名、別のアーキテクチャまで調べたかを添える。

CVE の判定では修正のバックポートを確認する。上流の版番号の大小だけで決めない。Ksplice Uptrack が関係する場合は、起動版、`uptrack-uname -r` の実効版、`uptrack-show` の適用済み ID と修正説明を分けて見る。[^backport][^live]

[既存の診断資料を調べる](diagnostic-evidence.md) ・ [脆弱性の判断手順](vulnerability-assessment.md)

[^yum]: [Oracle Linux Yum Server ｜ 配布元とリポジトリ](https://yum.oracle.com/)
[^key]: [Oracle ｜ 公開鍵と指紋の確認](https://linux.oracle.com/security/gpg/)
[^verify]: [rpmkeys マニュアル ｜ 署名の検査](https://man7.org/linux/man-pages/man8/rpmkeys.8.html)
[^query]: [rpm マニュアル ｜ パッケージの照会](https://man7.org/linux/man-pages/man8/rpm.8.html)
[^backport]: [Red Hat ｜ Security Backporting Practice](https://access.redhat.com/security/updates/backporting)
[^live]: [Oracle Ksplice ｜ Uptrack コマンドと実効版](https://docs.oracle.com/en/operating-systems/oracle-linux/ksplice-user/ksplice-UsingtheuptrackupgradeCommandtoManageKspliceUpdates.html)
