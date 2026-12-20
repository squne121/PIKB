---
type: Playbook
title: SOS と sundiag から必要な証拠を探す
description: 既存の SOS と診断票から必要な項目を抽出し、再起動や採取時刻の違いを考慮して判断する。
tags:
- linux
- sos
- sundiag
- diagnostics
status: stable
sources:
- id: ol6
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html
- id: ol7
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html
- id: update
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/latest/x86_64/index.html
- id: uptrack
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/ksplice-user/ksplice-UsingtheuptrackupgradeCommandtoManageKspliceUpdates.html
- id: ahf
  resource: https://docs.oracle.com/en/engineered-systems/health-diagnostics/autonomous-health-framework/ahfug/tfactl-command-reference/tfactl-diagcollect.html
- id: back
  resource: https://access.redhat.com/security/updates/backporting
- id: sos
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/7/monitoring/monitoring-WorkingWiththesosreportCommand.html
- id: sosrh
  resource: https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/generating_sos_reports_for_technical_support/generating-an-sos-report-for-technical-support_generating-sos-reports-for-technical-support
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T13:50:39Z'
x-pikb-id: PIKB-OPS-0002
x-pikb-target: Oracle Linux 6・7 / RHEL 8 / Oracle AHF
x-pikb-checked: '2026-12-20'
x-pikb-evidence: document
---
# SOS と sundiag から必要な証拠を探す

**ファイルを作れない場合は、新規採取を行わない。** 既存資料の閲覧だけで回答できるかを先に調べる。画面表示も制限される場合は、許可された閲覧手段の範囲で止める。

```mermaid
flowchart TD
    A["対象と時刻をそろえる"] --> B["OS の記録を読む"]
    A --> C["診断票の根拠を読む"]
    B --> D["同じ対象の情報だけを照合"]
    C --> D
    D --> E["判定と不足を区別する"]
```

## 1. 考え方　どの情報が必要か

| 目的 | 先に探すもの | 代用できないもの |
|---|---|---|
| どの OS がいつ動いていたか | 採取対象と日時、`etc/oracle-release`、`sos_commands/kernel/uname_-a` | 装置全体のイメージ版、別ノードの情報 |
| ある機能がビルドされたか | 同じ版・アーキテクチャのカーネル設定 | CPU の仕様、同じ OS の別ビルド |
| 実際に使っていたか | 対象のマウント、利用アプリの仕様、同時点の状態 | パッケージの存在だけ |
| 修正が動作中か | 起動版、実効版、適用 ID と対応アドバイザリ | 最新の導入 RPM、過去の適用ログだけ |

複数ノードの保守では、計算ノード、ストレージセル、管理用コントローラーを別の採取対象として読む。診断を集約したホストが、全ての記録の発生元とは限らない。

## 2. 作業手順　既存のアーカイブを読む

許可された解析場所で人が操作する。次は既存の信頼できる tar をディスクへ展開せず、候補の名前だけ絞る例。圧縮解除に CPU と I/O を使う。取り扱いが不明なアーカイブ、破損、異常なサイズ、重複名があれば中止する。

```sh
A=./sosreport.tar.xz
tar -tf "$A" | grep -Ei 'uname|release|installed-rpms|mount_-l|ksplice-view|effective_kernel|sosreport|os-info'
```

一覧から同じルートの通常ファイルを選び、`F` を置き換える。`tar -tvf` の先頭が `-` であることを確認する。リンクや別のアーカイブをそのままテキストとして読まない。

```sh
F=sosreport-example/sos_commands/kernel/uname_-a
tar -tvf "$A" -- "$F"
tar -xOf "$A" -- "$F" | awk '$1=="Linux"{print $3}'
```

2行目はメタデータを表示する。3行目は標準出力に取り出してリリース欄だけ表示する。抽出失敗と「記録なし」を分ける。解析端末で実行した `uname` は採取元の証拠に使えない。

### Oracle Linux での収録例

公開 RPM 内の収集コードを確認した。収集対象は版・プラグイン・実行成否で変わる。[^ol6][^ol7][^update]

| sos | 確認したこと |
|---|---|
| 3.2-54.0.1.el6 | kernel と filesys の収集処理。後述の ksplice プラグインは見当たらない |
| 3.8-9.0.1.el7_8、3.9-4.0.1.el7_9 | `sos_commands/ksplice/ksplice-view`、`var/lib/uptrack/effective_kernel` が候補 |
| 上記3版 | `sos_commands/filesys/mount_-l` でマウントを照合。kernel プラグインには `/boot/config-*` の指定が見当たらない |

`installed-rpms` がリンクなら、アーカイブ内の `sos_commands/rpm/` にある実体を確認する。Uptrack のインストールだけでは個別の修正を判定できない。適用済み一覧の ID と修正説明が必要になる。[^uptrack]

## 3. 分析　sundiag と第三者の診断票

sundiag は対象別に収集する。AHF では SOS は独立した選択肢で、必ず同梱されるとは限らない。固定のファイル配置は前提にしない。既存の tar なら上の `A` を差し替えて `uname`、`os-info`、`imageinfo`、`sosreport` を探す。ZIP なら一覧は `unzip -Z1 diagnostic.zip` で確認する。アーカイブ中のスクリプトは実行しない。[^ahf]

第三者の診断票では、検出日、対象コンポーネント、製品識別方法、比較したパッケージ版、実行中の版、バックポートやライブパッチの考慮有無を順に見る。版の単純比較だけなら「要照合」とする。[^back]

### 3.1 採取時刻が異なる例

同一ノードについて、既存の資料から次の情報を読み取ったとする。時刻は UTC、記号 A と B は説明用。

```text
09:00  SOS       uname の起動版 A、導入済み RPM は A と B
09:30  OS 記録   再起動
09:45  診断票    最新 RPM B を検出、起動版の根拠なし
```

1. 09:00 の起動版は A。B は導入済みだが稼働を確認できない。Uptrack の記録がなければ実効版も保留。
2. 09:30 を境に起動が変わった。09:45 に A を引き継がず、B で起動したとも決めない。再起動後の起動記録や同時点の `uname` が必要。
3. 09:45 の通信相手を問われたら、RPM 一覧からは判断できない。[ExaWatcher の観測時刻と接続の照合](exawatcher-vulnerability.md) に進む。

## 4. 不足時の採取判断

**ここからは新規ファイルが発生する。** 採取が許可され、対象、時間帯、負荷、空き容量、出力先、保管期限、閲覧者が確定した場合に限る。対象機での任意のコマンド実行や出力を許可していない場合はここで終了する。

| 環境 | 人が採取を計画するときの確認 | 許可後の操作例 |
|---|---|---|
| Oracle Linux 6・7 の旧形式 | `rpm -q sos` と対象版のヘルプを確認。OL7 公式例では `sudo sosreport -l` がプラグイン一覧 | 旧形式の `sudo sosreport`。範囲限定が可能なら対象版の `-o` 指定を検討。OL7 公式例の保存先は `/tmp`。実際の出力先を優先 [^sos] |
| RHEL 8 など | 対象版で新形式を確認 | `sudo sos report`。通常 `/var/tmp` に出力される。旧版と混同しない [^sosrh] |
| Oracle AHF | `tfactl diagcollect -help` で利用版の対象・ノード・期間・出力範囲を確認 | 計算ノード向けは `-sundiagcompute`、セル向けは `-sundiagcell`、SOS は `-sosreport`。必要な選択肢だけを採取計画に含める [^ahf] |

オプション名だけでは対象範囲が確定しない。AHF のローカル実行が単一ノードだけの採取を意味するとは限らない。既定値のまま一括実行しない。採取後は終了状態、対象、期間、欠落、保管先を確認する。設定やログを含む元資料は外部サービスに渡さない。

[脆弱性の判断手順に戻る](vulnerability-assessment.md)

[^ol6]: [Oracle Linux 6 の sos 調査に使用した配布一覧](https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html)
[^ol7]: [Oracle Linux 7 の sos 調査に使用した配布一覧](https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html)
[^update]: [Oracle Linux 7 の更新パッケージ一覧](https://yum.oracle.com/repo/OracleLinux/OL7/latest/x86_64/index.html)
[^uptrack]: [Oracle Linux Ksplice User’s Guide ｜ Uptrack の照会コマンド](https://docs.oracle.com/en/operating-systems/oracle-linux/ksplice-user/ksplice-UsingtheuptrackupgradeCommandtoManageKspliceUpdates.html)
[^ahf]: [Oracle AHF コマンドリファレンスの収集対象](https://docs.oracle.com/en/engineered-systems/health-diagnostics/autonomous-health-framework/ahfug/tfactl-command-reference/tfactl-diagcollect.html)
[^back]: [Red Hat ｜ Security Backporting Practice](https://access.redhat.com/security/updates/backporting)
[^sos]: [Oracle Linux 7 ｜ Working With the sosreport Command](https://docs.oracle.com/en/operating-systems/oracle-linux/7/monitoring/monitoring-WorkingWiththesosreportCommand.html)
[^sosrh]: [Red Hat Enterprise Linux 8 ｜ Generating an sos report](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/generating_sos_reports_for_technical_support/generating-an-sos-report-for-technical-support_generating-sos-reports-for-technical-support)
