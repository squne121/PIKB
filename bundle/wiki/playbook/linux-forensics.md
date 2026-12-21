---
type: Playbook
title: RHEL・Oracle Linux のフォレンジック調査
description: 認証・監査ログの保全と時系列分析。通信の初動確認から重いプロセス照合を切り離し、必要な場合だけ PID を調べる。
tags:
- linux
- forensics
- security
status: stable
sources:
- id: ir
  resource: https://csrc.nist.gov/pubs/sp/800/61/r3/final
- id: nist
  resource: https://csrc.nist.gov/pubs/sp/800/86/final
- id: rfc
  resource: https://www.rfc-editor.org/rfc/rfc3227.html
- id: ol
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/7/security/security-ImplementingOracleLinuxSecurity.html
- id: rhlog
  resource: https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/10/html/risk_reduction_and_recovery_operations/troubleshooting-problems-by-using-log-files
- id: audit-fields
  resource: https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/7/html/security_guide/sec-understanding_audit_log_files
- id: last
  resource: https://man7.org/linux/man-pages/man1/last.1.html
- id: journal
  resource: https://man7.org/linux/man-pages/man1/journalctl.1.html
- id: ss
  resource: https://man7.org/linux/man-pages/man8/ss.8.html
- id: netstat
  resource: https://man7.org/linux/man-pages/man8/netstat.8.html
- id: ps
  resource: https://man7.org/linux/man-pages/man1/ps.1.html
- id: audit
  resource: https://man7.org/linux/man-pages/man8/ausearch.8.html
- id: ss-code
  resource: https://github.com/iproute2/iproute2/blob/v4.11.0/misc/ss.c
- id: fd
  resource: https://man7.org/linux/man-pages/man5/proc_pid_fd.5.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-21T00:36:32Z'
x-pikb-id: PIKB-OPS-0004
x-pikb-target: RHEL・Oracle Linux を中心とする Linux OS 層
x-pikb-checked: '2026-12-21'
x-pikb-evidence: mixed
---
# RHEL・Oracle Linux のフォレンジック調査

**最初に保全するのは、調べたい時刻の記録と、今しか確認できない状態です。** 不審なログインを例に、認証、権限の利用、プロセス、通信、変更の痕跡を時刻で突き合わせます。攻撃が進行中なら責任者へ直ちに連絡し、全資料の回収を待たずに封じ込めの要否を判断します。[^ir][^nist][^rfc]

対象は Red Hat Enterprise Linux（RHEL）と Oracle Linux を中心とする Linux サーバー。6・7 系の旧環境で使えるテキストログも扱います。追加の監視製品は不要です。記録の有無・形式・権限は環境ごとに異なります。確認日 2026年12月21日。第2節の合成通信試験と第4節の架空の事例を区別します。

```mermaid
flowchart TD
    A["初動連絡と優先度の判断"] --> B["既存記録を保全"]
    A --> C["揮発情報の要否判断"]
    B --> D["複製で時刻と主体を照合"]
    C --> D
    D --> E["確認事項と限界を報告"]
```

## 1. 考え方　どの記録で何を調べるか

「ログインが成功した」「権限を使った」「外部と通信した」「侵害があった」は別々の判断です。発生時刻と対象ホストを決め、次の表から問いに合う記録を選びます。パスは代表例です。ローカルに残っていないときは、許可された転送先や既存の保全資料を確認します。[^ol][^rhlog][^audit-fields][^last]

| 問い | 既存記録の候補 | 読む欄と限界 |
|---|---|---|
| 誰の認証が通ったか | `/var/log/secure` と世代ファイル、認証基盤、`wtmp`・`btmp` | 時刻、アカウント、接続元、認証方式、セッション。本人が操作した証明にはならない |
| 何が実行されたか | `/var/log/audit/audit.log`、権限利用記録、サービスのログ | イベント番号、ログイン時の識別子、実効権限、実行ファイル。監査が有効だった範囲に限る |
| どこへ通信したか | 保存済みソケット一覧、通信機器や接続先の記録 | 両端の IP・ポート、プロトコル、状態、時刻。現在の一覧で終了済み接続は復元できない |
| 何が変わったか | `/var/log/messages`、`/var/log/cron`、サービス定義、パッケージ更新履歴 | 承認済みの構成や変更予定と照合。更新日時だけで実行者は決められない |
| 起動や時計に変化があったか | 起動記録、時刻同期ログ、存在すればシステムジャーナル | 起動境界、時差、時計の補正、保存期間。再起動をまたぐ PID の一致は根拠にならない |

6 系ではまずテキストの世代ファイルを調べます。7 系以降はジャーナルが使える場合もあります。`/run/log/journal` の揮発記録と `/var/log/journal` の永続記録を区別し、発生時の保存設定を確認します。事後に設定を変えても過去の空白は埋まりません。[^journal][^rhlog]

## 2. 作業手順　初動と保全

進行中の攻撃が疑われる場合は、担当のインシデント対応責任者に連絡する。被害拡大の防止と証拠保全の優先順位は人が決める。冗長構成では、切り離しや停止が他ノードやサービスに及ぼす影響も判断に含める。[^nist][^rfc]

| 状況 | 最初に行うこと | 避けること |
|---|---|---|
| 過去のアラートを調べる | 発生時刻、タイムゾーン、対象ノード、送受信の区別、アラートの検出根拠を確認 | 集約先の記録を全ノードに当てはめる |
| 接続やプロセスが今も残る可能性がある | 承認された担当者が揮発情報の保全と封じ込めを並行して判断 | 独断で再起動、プロセス終了、監査設定変更を行う |
| ログの上書きが近い | 担当者に対象・期間を絞った保全を依頼。既存の集中ログや通信記録も対象にする | 調査が終わるまで保全を待つ |
| 新規ファイルや画面出力が制限される | 許可済みの閲覧経路だけを使い、権限のある担当者に不足を伝える | 一時ファイルや外部サービスを代替の出力先に使う |

以下は許可を得た人が必要な箇所だけを読む例。結果ファイルを作らない。読み取りでも監査ログ、アクセス時刻、CPU・ディスク負荷に影響し得る。正式な証拠保全では原本を優先して保護し、承認された複製で解析する。調査対象のコマンドやログ自体が改変されている可能性も考慮する。

証拠として扱うときは、承認された保管先と手続きで、採取者・時刻と時差・対象・採取方法・原本と複製の区別・ハッシュ・受け渡し履歴を管理する。ハッシュが示すのは取得後の同一性で、取得前に改変されていないことまでは保証しない。外部サイトや生成 AI に実データを渡さない。[^nist][^rfc]

### 2.1 初動　通信だけを確認する

**最初は `-p` を付けません。** 通信相手や待受の確認が目的なら、この節で終えます。プロセスの特定が必要な場合だけ 2.2 に進みます。接続が短時間で消える可能性と、調査の負荷を担当者が初動で判断してください。

既存記録で足りない場合に、許可された人が必要な行だけを選びます。時刻と時差、対象ホスト、ネットワーク名前空間をそろえます。調査先へのファイル出力やツールの追加は不要です。多数のソケットがある場合は一覧表示自体も重くなるため、相手が分かる場合は先に絞ります。[^ss]

```sh
date '+%Y-%m-%d %H:%M:%S %z'
uptime
who
```

| 確認したいこと | 選ぶコマンド | 読み方 |
|---|---|---|
| 既知の相手との TCP 接続 | `ss -nt dst 198.51.100.7:443` | 例の IP とポートを相手側の値に置換。接続を開始した側は分からない |
| TCP の非待受ソケット | `ss -nt` | ESTAB はその時点の確立状態。両端の IP とポートを対で読む |
| TCP の待受と UDP の受信口 | `ss -lntu` | TCP の LISTEN は待受。UDP の UNCONN は TCP の接続確立とは意味が異なる |
| `ss` が使えない場合の TCP 一覧 | `netstat -ant` | 待受も含む。プロセス表示は省く [^netstat] |

`uptime` は起動からの経過、`who` は記録されたログインを示します。表示制限や負荷に抵触する場合はここで止め、許可済みの記録に戻ります。接続が表示されても、その時点では PID・通信内容・転送量は未確認です。

### 2.2 任意　通信をプロセスに結び付ける

**候補の PID が分かる場合**　既存の監査記録などで候補があり、同じ接続がまだ残っているなら、対象のソケットとその PID だけを照合します。以下は PID 2150、ファイル記述子（FD）4 の例です。実際の値に置き換えてください。[^ss][^fd][^ps]

```sh
ss -nte dst 198.51.100.7:443
ps -p 2150 -o pid,ppid,user,lstart,etime,comm
readlink /proc/2150/fd/4
readlink /proc/2150/exe
```

1. `-e` の出力で、対象の両端と状態を再確認し、`ino:6577` のようなソケットの inode 番号を読みます。最初の `ss -nt` と再照会は別時点です。
2. FD が既知なら `readlink` の `socket:[6577]` と照合します。FD が不明なら、許可と負荷を確認した上で `ls -ln /proc/2150/fd/ | grep -F 'socket:[6577]'` のように候補 PID 内だけを検索できます。FD が多いプロセスではこの操作も重くなります。
3. 番号が一致したら、観測時点でその PID が当該ソケットを持っていたことを支持します。開始時刻と実行ファイルも確認します。FD の共有・再利用や観測間の切断があり得るため、接続を作った主体や過去の所有者までは断定できません。

**候補の PID が分からない場合**　所有者が判断に不可欠で、負荷が許容される場合に限り、次の照会を検討します。繰り返し実行は避けます。

```sh
ss -ntp dst 198.51.100.7:443
```

`-p` はソケットを使用しているプロセスを調べます。上流 iproute2 v4.11.0 では、`-p` の処理で `user_ent_hash_build()` が複数の `/proc/各PID/fd/` を走査し、その後に接続条件を解析します。宛先指定や後段の `grep` で表示を減らしても、この走査の負荷が減るとは限りません。配布版の実装差があります。[^ss-code]

**判定を保留する場合**　接続消失、番号の再利用、権限不足、名前空間の違い、照会を省略した場合は「所有プロセス未確認」とします。過去の接続を現在の PID で補わず、同時刻の既存記録を探します。

**合成通信による確認（2026年12月21日）**　外部 NIC なしの [QEMU 検証環境](qemu-socket-lab.md) で、ループバック接続の相手 `127.0.0.1:18443` を指定しました。`ss -nt` は両端の ESTAB を PID なしで表示し、`ss -lntu` は待受を表示しました。表は `ss -nte` と既知の FD の照合結果です。最後に検証用の `-p` 表示でも確認しました。

| Oracle Linux 系の公開 RPM | `ss -nte` | FD 4 の参照先 | `-p` で確認した PID |
|---|---|---|---|
| 6 系 iproute 2.6.32-54.0.1.el6 | `ino:6577` | `socket:[6577]` | 56 |
| 7 系 iproute 4.11.0-30.el7 | `ino:6563` | `socket:[6563]` | 78 |

数値は今回の試験に限ります。実機の所要時間や短縮率は測定していません。メモリー取得、ディスク複製、通信内容の採取は専門担当が判断します。

## 3. 作業手順　保全済みの複製を読む

次の例は人が許可された解析環境で使うものです。`./copy` は既にある複製のルートを表します。対象ホスト・採取日時・タイムゾーンと通常ファイルの所在を確認し、不審なリンクをたどらないでください。記録の表示にも機密性と I/O の制約があります。該当するものだけを選びます。

### 3.1 認証とサービスの時刻を絞る

```sh
L=./copy/var/log
grep -nF -- '203.0.113.8 ' "$L/secure"
grep -nE 'Dec +20 10:0([0-5]):' "$L/messages"
```

先頭の数字は行番号です。最初の検索はアドレスの後ろに空白がある表記、次は従来の月名形式で10時00分から05分台までを探します。年や時差がない行では、前後の世代と収集期間を照合します。ISO 形式、ホスト名、圧縮ファイル、日付境界は別に扱います。読み取りエラーと一致なしを区別してください。

### 3.2 監査イベントを一組で読む

```sh
grep -nF -- 'msg=audit(1797760918.123:12345)' ./copy/var/log/audit/audit.log
```

括弧内を既知の監査記録の値に置き換えます。時刻とイベント番号が一致する行をまとめ、`SYSCALL`、`EXECVE`、`PATH` などの対応を確認します。監査記録がない場合は、認証やアプリケーションの記録だけでどこまで言えるかを示します。[^audit-fields]

### 3.3 対応する解析ツールがある場合

```sh
last -f ./copy/var/log/wtmp -n 10
lastb -f ./copy/var/log/btmp -n 10
ausearch -if ./copy/var/log/audit/audit.log -a 12345
```

`-f` や `-if` で複製側を指定し、解析端末自身の履歴の混入を防ぎます。直近10件は形式の確認用です。古い事象は世代や範囲を見直します。監査の番号だけで絞ったら、元の時刻と起動区間も照合します。権限とバイナリ形式の互換性を確認してください。[^last][^audit]

保存済みのジャーナルがあり、解析側が次の引数に対応するときだけ、対象の journal ファイル群を含むディレクトリを指定します。下記は UTC での例です。[^journal]

```sh
TZ=UTC journalctl --directory=./copy/journal-host --since '2026-12-20 10:00:00' --until '2026-12-20 10:05:00' --no-pager
```

## 4. 分析　ログイン後に何が起きたか

次は同一ホストで、時刻を UTC にそろえた架空の要約です。上の監査時刻はこの例の10時01分58秒台に当たります。元の時刻と変換根拠も残します。

```text
10:01:40  認証  sshd[2100]  Accepted publickey for lab from 203.0.113.8 port 51000
10:01:41  監査  USER_START  pid=2100  acct=lab  auid=1001  ses=42
10:01:58  監査  SYSCALL  event=12345  auid=1001  ses=42  euid=0  pid=2210  success=yes
10:01:58  監査  EXECVE   event=12345  a0=demo-check
10:02:10  通信  192.0.2.10:51032 → 198.51.100.7:443  ESTAB  PID 未確認
10:02:12  追加照合  同じ両端の ESTAB  ino:4321  /proc/2150/fd/4 が socket:[4321]
```

1. **認証とセッション**　認証プロセスの PID 2100、利用者、時刻は整合します。公開鍵での認証が成功した記録だけでは、正当な本人の利用かは分かりません。
2. **実行と権限**　`auid=1001` はログイン時の識別子、`euid=0` は実行時の実効権限です。`ses=42` と監査イベントを追い、`exe`、対象システムコールと許可された作業を照合します。引数 `a0` だけでは実体を確定できず、`success=yes` はプログラム全体の成功を保証しません。[^audit-fields]
3. **通信との関係**　初動で分かるのは両端と状態です。2秒後の照合で確認した PID 2150 は、実行の PID 2210 と異なります。親子関係、プロセスの開始時刻、セッションを結び付けられなければ関係は保留です。逆に同じ PID でも、開始が通信観測より後なら再利用や時計ずれを疑います。
4. **別の証拠で確かめる**　通信記録と IP、両ポート、プロトコル、時刻を合わせます。アドレス変換やプロキシを考慮します。443 番や確立状態から通信内容・情報流出を断定できません。

## 5. 報告　事実と未確認事項を分ける

| 区分 | この例での報告 |
|---|---|
| 確認済み | アカウント lab の認証成功と同じセッション番号の特権実行記録がある。別の PID の TCP 接続も観測された |
| 未確認 | 操作者の本人性、業務上の正当性、実行と通信の因果関係、送信内容、侵害の有無 |
| 次の判断材料 | 発生時の変更承認、監査イベント全体と親子関係、通信経路と接続先の独立した記録 |
| 調査の限界 | 保存期間外、記録対象外、観測の合間の事象は判定できない |

確認できた時間帯、欠けた記録、どの情報で結論が変わるかを責任者へ伝えます。侵害の認定、隔離・停止・復旧は担当者の判断です。

[関連手順　任意の補足として製品別の観測記録を使う](exawatcher-vulnerability.md)

[^ir]: [NIST SP 800-61 Rev. 3 ｜ インシデント対応](https://csrc.nist.gov/pubs/sp/800/61/r3/final)
[^nist]: [NIST SP 800-86 ｜ インシデント対応とフォレンジック](https://csrc.nist.gov/pubs/sp/800/86/final)
[^rfc]: [IETF RFC 3227 ｜ 証拠の収集、揮発性と保管](https://www.rfc-editor.org/rfc/rfc3227.html)
[^ol]: [Oracle Linux 7 ｜ 監査ログとシステムログ](https://docs.oracle.com/en/operating-systems/oracle-linux/7/security/security-ImplementingOracleLinuxSecurity.html)
[^rhlog]: [Red Hat Enterprise Linux ｜ ログの種類・保存先と journal](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/10/html/risk_reduction_and_recovery_operations/troubleshooting-problems-by-using-log-files)
[^audit-fields]: [Red Hat Enterprise Linux 7 ｜ 監査レコードの読み方](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/7/html/security_guide/sec-understanding_audit_log_files)
[^last]: [last マニュアル ｜ wtmp](https://man7.org/linux/man-pages/man1/last.1.html)
[^journal]: [journalctl マニュアル ｜ 異なる保存先の照会](https://man7.org/linux/man-pages/man1/journalctl.1.html)
[^ss]: [ss マニュアル ｜ ソケット状態と表示対象](https://man7.org/linux/man-pages/man8/ss.8.html)
[^netstat]: [netstat マニュアル ｜ インターフェース、統計、待受](https://man7.org/linux/man-pages/man8/netstat.8.html)
[^ps]: [ps マニュアル ｜ 表示項目](https://man7.org/linux/man-pages/man1/ps.1.html)
[^audit]: [ausearch マニュアル ｜ イベント番号](https://man7.org/linux/man-pages/man8/ausearch.8.html)
[^ss-code]: [iproute2 v4.11.0 ｜ ss のオプション処理と user_ent_hash_build](https://github.com/iproute2/iproute2/blob/v4.11.0/misc/ss.c)
[^fd]: [proc_pid_fd マニュアル ｜ FD とソケットの inode](https://man7.org/linux/man-pages/man5/proc_pid_fd.5.html)
