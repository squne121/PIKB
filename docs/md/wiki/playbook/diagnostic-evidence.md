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
- id: bash
  resource: https://www.gnu.org/software/bash/manual/bash.pdf
- id: tar
  resource: https://www.gnu.org/software/tar/manual/tar.pdf
- id: grep
  resource: https://www.gnu.org/software/grep/manual/grep.pdf
- id: awk
  resource: https://www.gnu.org/software/gawk/manual/gawk.pdf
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

信頼できる通常のテキストを、対話用 Bash、GNU tar、GNU grep、awk で読む。次の例は段階ごとに人が確認し、停止条件があれば後続の操作を行わない。括弧内では `set +e` を使い、パイプライン直後の `PIPESTATUS` で両方の終了値を保存する。警告、終了値の表示欠落、想定外の形式や失敗があれば、表示済みの部分出力を破棄し、判定を保留する。[^bash][^tar][^grep]

### 候補を探す

```bash
A=./sosreport.tar.xz
```

```bash
(
  set +e
  tar -tf "$A" | grep -Ei 'uname|release|installed-rpms|mount_-l|ksplice-view|effective_kernel|sosreport|os-info|imageinfo'
  rc=("${PIPESTATUS[@]}")
  printf '\ntar=%s grep=%s\n' "${rc[0]}" "${rc[1]}"
  if (( rc[0] != 0 || rc[1] >= 2 )); then
    printf '%s\n' '判定保留。部分出力を使わない' >&2
    exit 2
  fi
)
```

tar が 0、grep が 0 のときだけ候補を調べる。tar が 0 で grep が 1 なら検索した名前に一致なし。tar が非ゼロ、または grep が 2 以上なら失敗。両方の診断を確認する。

一覧の grep は候補の絞り込みに使う。一致なしだけで未収録とは決めない。警告も失敗もない全件一覧（`tar -tf "$A"` の直後に `echo "$?"` で 0 を確認）で対象がなければ、このアーカイブには未収録と記録する。指定名での読み取り失敗だけなら原因は未確定。

### 一つの通常ファイルを選ぶ

同じ採取ルートにある `uname -a` の実名に `F` を置き換える。たとえば、アーカイブに `F` と `F/extra` があると、GNU tar の既定の照合では `F` だけを指定しても両方が選ばれ得る。照会で `F` の1件に絞れても、抽出時に既定の照合に戻すと `F/extra` の内容が混ざり得る。同じアーカイブを変更せず、メタデータ照会と内容抽出の両方で `--no-recursion` を名前より前に置く。既定の名前照合を変える設定（`TAR_OPTIONS` など）がある場合や、解析端末の `tar --help` でこのオプションを確認できない場合は進めない。

```bash
F=sosreport-example/sos_commands/kernel/uname_-a
meta_rc=0
tar --no-recursion -tvf "$A" -- "$F" || meta_rc=$?
printf 'tar=%s\n' "$meta_rc"
```

**件数は `tar -tvf` のメンバー行だけを数える。** 末尾の `tar=…` は件数から除き、終了値を必ず別に確認する。正常例はメンバー1行と `tar=0` の計2行。同名重複の例はメンバー2行と `tar=0` の計3行で、終了値が 0 でも先へ進まない。

tar の終了値が 0 で警告がなく、メンバーが **1件だけ** の場合に、その名前が `F` と完全一致し、先頭が `-` の通常ファイルで、サイズが 0 より大きく妥当なことを確認してから抽出する。終了表示の欠落・非ゼロ終了・警告・一覧の欠損や書式異常があれば、部分出力を使わず停止する。対象の欠落・重複・リンク・空ファイル・想定外の階層・由来不明の再梱包でも判定を保留する。

### 採取元のカーネルリリースを読む

```bash
(
  set +e
  tar --no-recursion -xOf "$A" -- "$F" | awk '$1=="Linux" && NF>=3 {print $3; n++} END {printf "rows=%d matches=%d\n",NR,n+0}'
  rc=("${PIPESTATUS[@]}")
  printf '\ntar=%s awk=%s\n' "${rc[0]}" "${rc[1]}"
  if (( rc[0] != 0 || rc[1] != 0 )); then
    printf '%s\n' '判定保留。部分出力を使わない' >&2
    exit 2
  fi
)
```

tar と awk が共に 0 の場合だけ行数を読む。どちらかが非ゼロなら部分出力を破棄する。awk は該当行がなくても正常終了し得る。[^awk]

`rows` は空行を含む入力の総行数、`matches` は第1欄が `Linux` で3欄以上ある行の数。表示された第3欄と件数だけで起動版を決めない。

- `rows=1 matches=1` のときだけ、同じ採取資料の同じ `F` の原行を許可された範囲で照合する。採取コマンドが `uname -a` で、原行にリリース以降のカーネルのビルド情報やマシンの種類などが続き、通常の Linux の出力と確認できた場合だけ、第3欄を採取時点の起動版候補とする。
- `Linux host ONLY` のように3欄しかない行も `rows=1 matches=1` になる。書式が不十分な場合や原行を確認できない場合は、表示内容が妥当そうでも保留する。
- 正常な1行に非該当行や空行が1行加わると `rows=2 matches=1` になる。総行数と一致数のどちらかが 1 以外の場合や、件数表示が欠けた場合も保留する。`matches=0` は条件に合う行なし。未導入や未収録の根拠には使えない。

解析端末で実行した `uname` は採取元の証拠に使えない。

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

> **引継ぎ例（架空・同一ノード・時刻はすべて UTC）**　09:45 の起動版と修正の反映状況を調べる。A、B は説明用の版名。
>
> **確認済み**　09:00 の SOS で、RPM 一覧から導入版 A・B、`uname` から起動版 A を確認。B の稼働は確認できず、同時点の Uptrack 記録がないため実効版は保留。OS 記録に 09:30 の再起動がある。
>
> **保留**　09:45 の診断票で分かるのは、導入済みの最新 RPM が B という点まで。再起動前の A は引き継げず、B で起動した根拠もない。09:45 の起動版・実効版と個別の修正反映は保留。
>
> **次に見る既存資料**　同一ノードの起動ログで 09:45 を含む起動区間とそのカーネル版を確認する。09:45 の SOS があれば、`uname -a` の原行でも起動版を照合できる。起動版だけ判明しても、実効版とライブパッチの反映は保留。同じ起動区間の 09:45 時点に対応する Uptrack 記録で実効版を確認し、適用済み ID を対象アドバイザリと照合する。
>
> **終了条件**　新規採取や出力が許可されていなければ、既存資料の照合で終了する。今回は「09:45 の起動版を示す記録と同時点の Uptrack 記録が不足」として保留を引き継ぐ。

09:45 の通信相手を問われたら、RPM 一覧からは判断できない。[ExaWatcher の観測時刻と接続の照合](exawatcher-vulnerability.md) に進む。

## 4. 不足時の採取判断

**以降の採取では新規ファイルが発生する。** 対象機でのコマンド実行や出力が許可されていない場合は、既存資料で確認できた範囲と保留理由を示してここで終了する。採取に進めるのは、採取が許可され、対象、時間帯、負荷、空き容量、出力先、保管期限、閲覧者が確定した場合に限る。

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
[^bash]: [GNU Bash ｜ PIPESTATUS](https://www.gnu.org/software/bash/manual/bash.pdf)
[^tar]: [GNU tar ｜ 名前の照合と再帰](https://www.gnu.org/software/tar/manual/tar.pdf)
[^grep]: [GNU grep ｜ 終了値](https://www.gnu.org/software/grep/manual/grep.pdf)
[^awk]: [GNU awk ｜ 終了値](https://www.gnu.org/software/gawk/manual/gawk.pdf)
