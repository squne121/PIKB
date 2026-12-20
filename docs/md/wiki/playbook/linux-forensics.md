---
type: Playbook
title: Linux のフォレンジック調査 ExaWatcher で過去の通信を追う
description: Netstat と Lsof の記録を読み分け、通信相手と PID を OS ログや旧 TFA の資料で照合する。
tags:
- linux
- exawatcher
- forensics
- network
status: stable
sources:
- id: ex
  resource: https://docs.oracle.com/en/engineered-systems/exadata-database-machine/sagug/system-diagnostics-data-gathering-sosreports-oracle-exawatcher.html
- id: sample
  resource: https://oraclefact.wordpress.com/2023/06/22/exawatcher-log/
- id: lsof
  resource: https://man7.org/linux/man-pages/man8/lsof.8.html
- id: nist
  resource: https://csrc.nist.gov/pubs/sp/800/86/final
- id: rfc
  resource: https://www.rfc-editor.org/rfc/rfc3227.html
- id: overview
  resource: https://docs.oracle.com/en/engineered-systems/exadata-database-machine/sagug/exawatcher.html
- id: layout
  resource: https://exadata-dba.blogspot.com/2014/01/exawatcher-in-x4-2-exadata.html
- id: netstat
  resource: https://man7.org/linux/man-pages/man8/netstat.8.html
- id: ss
  resource: https://man7.org/linux/man-pages/man8/ss.8.html
- id: ol
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/7/security/security-ImplementingOracleLinuxSecurity.html
- id: audit
  resource: https://man7.org/linux/man-pages/man8/ausearch.8.html
- id: last
  resource: https://man7.org/linux/man-pages/man1/last.1.html
- id: sar
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/monitor-resource-use.html
- id: ps
  resource: https://man7.org/linux/man-pages/man1/ps.1.html
- id: tfa
  resource: https://docs.oracle.com/cd/E57425_01/121/CWADD/GUID-1CF88DAB-DFDE-46E6-BA11-6182A7B7F537.htm
- id: extract
  resource: https://docs.oracle.com/en/engineered-systems/exadata-database-machine/dbmmn/gathering-exawatcher-results.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T13:19:02Z'
x-pikb-id: PIKB-OPS-0004
x-pikb-target: Oracle Linux 6・7 / ExaWatcher / Linux OS 層
x-pikb-checked: '2026-12-20'
x-pikb-evidence: document
---
# Linux のフォレンジック調査 ExaWatcher で過去の通信を追う

**過去の接続相手を知りたいときは、まず ExaWatcher の Lsof と Netstat の採取コマンドを確認する。** 公開例では Netstat が統計と待受を記録し、Lsof がインターネットソケットを記録していた。後者に相手先・状態・PID が残っていれば、採取時点の接続を調べられる。全通信を復元できる保証はない。[^ex][^sample][^lsof]

対象は Oracle Linux 6・7 系の OS 調査と Oracle Exadata の既存記録。2026年12月20日に公開資料を確認した。製品版ごとの採取内容は実データで要確認。例示データは架空で、侵害を再現する試験は行っていない。

## 1. 最初の判断

進行中の攻撃が疑われる場合は、担当のインシデント対応責任者に連絡する。被害拡大の防止と証拠保全の優先順位は人が決める。冗長構成では、切り離しや停止が他ノードやサービスに及ぼす影響も判断に含める。[^nist][^rfc]

| 状況 | 最初に行うこと | 避けること |
|---|---|---|
| 過去のアラートを調べる | 発生時刻、タイムゾーン、対象ノード、送受信の区別、アラートの検出根拠を確認 | 集約先の記録を全ノードに当てはめる |
| 接続やプロセスが今も残る可能性がある | 承認された担当者が揮発情報の保全と封じ込めを並行して判断 | 独断で再起動、プロセス終了、監査設定変更を行う |
| ログの上書きが近い | 担当者に対象・期間を絞った保全を依頼。既存の集中ログや通信記録も対象にする | 調査が終わるまで保全を待つ |
| 新規ファイルや画面出力が制限される | 許可済みの閲覧経路だけを使い、権限のある担当者に不足を伝える | 一時ファイルや外部サービスを代替の出力先に使う |

以下は許可を得た人が必要な箇所だけを読む例。結果ファイルを作らない。読み取りでも監査ログ、アクセス時刻、CPU・ディスク負荷に影響し得る。正式な証拠保全では原本を優先して保護し、承認された複製で解析する。調査対象のコマンドやログ自体が改変されている可能性も考慮する。

## 2. ExaWatcher の記録を探す

Oracle の資料では、ExaWatcher はサーバーごとに動作する。既定のグループ間隔は5秒だが、同資料の Lsof には最短120秒という制約がある。これは特定のノードで120秒ごとに取得されたという意味ではない。コマンド、保存先、採取の有効化、間隔、容量に設定差がある。保持日数も固定とみなさない。[^overview][^ex]

### 2.1 対象と保存先

既存の設定を参照できる場合の候補。先に設定の参照先と保管場所を確かめる。現行設定が発生時と同じとは限らない。設定には内部情報が含まれ得るので、画面表示が許可された範囲だけ確認する。

```sh
grep -inE 'ResultDir|ArchiveDir|SpaceLimit|Interval|Netstat|Lsof|PsExaWatcher' /opt/oracle.ExaWatcher/ExaWatcher.conf
```

`/opt/oracle.ExaWatcher/archive` は保存先の一例。実際の保存先に置き換え、対象時刻を含むファイルと前後のファイルを選ぶ。圧縮前の `.dat` や圧縮済みの `.dat.bz2` という公開例がある。別の保存先や形式、採取停止、ローテーションも考慮する。[^ex][^layout]

```sh
D=/opt/oracle.ExaWatcher/archive
find "$D" -maxdepth 2 -type d -print | grep -Ei '/(Netstat|Lsof|Ps|Top|Ss)[.]ExaWatcher$'
find "$D/Lsof.ExaWatcher" -maxdepth 1 -type f -name '*2026_12_20*' -print
```

2行目は候補名の探索。`Ss.ExaWatcher` の存在を前提にしない。3行目の日付は例。日付をまたぐ場合や命名規則が違う場合は条件を見直す。ファイル名の時刻は個々の観測時刻と区別する。

### 2.2 当時のコマンドを読む

対象の信頼できるファイルを一つ選ぶ。以下のファイル名は説明用。圧縮形式に合う行を一つだけ使う。`-c` は標準出力に展開する指定で、元の圧縮ファイルを置き換えない。全件走査は避ける。[^sample]

```sh
bzip2 -dc -- ./sample.dat.bz2 | sed -n '1,30p;30q'
```

```sh
sed -n '1,30p;30q' ./sample.dat
```

`Collection Command`、時刻の区切り、列見出しを探す。冒頭に見当たらなければ資料の形式を確かめる。次は選択した1ファイルで、見出しと関係しそうな行の**行番号**を確認する例。大きなファイルでは解凍に時間がかかる。コマンドの失敗や破損を検索結果ゼロと混同しない。

```sh
bzip2 -dc -- ./sample.dat.bz2 |
  grep -nE 'Collection (Command|Module)|(^|[ /])ss\s|ESTABLISHED|ESTAB\s|LISTEN' |
  head -n 30
```

行番号が分かったら、例えば `bzip2 -dc -- ./sample.dat.bz2 | sed -n '80,120p;120q'` で前後を読む。日付と時刻の行が含まれるまで開始位置を戻す。`head` や `sed` による早期終了で上流が中断されることがある。これらは抜粋用であり、完全性の試験にはならない。

## 3. どの記録で何が分かるか

Oracle は Netstat を “Current network connection statistics.” と説明している。実際のコマンドまではこの記述で確定しない。次の表の先頭4行は、公開された採取例と各コマンドの仕様を照合したもの。[^ex][^sample][^netstat][^lsof]

| 当時の収集内容 | 読み取れること | これだけでは分からないこと |
|---|---|---|
| `netstat -a -i -n` | NIC ごとの統計。`-i` がインターフェース表示を選ぶ | `-a` があっても通信相手の一覧にはならない |
| `netstat -s` | TCP などの累積統計。同一起動中の差分を参考にする | 個別の宛先、ユーザー、プロセス |
| `netstat -n -p -l` | 待受アドレス・ポート、権限等により PID とプログラム | 過去に接続してきた相手、確立済み通信の一覧 |
| `lsof -i` を含む Lsof | 記録されたプロセス、PID、ユーザー、FD、通信端点、TCP 状態 | 採取の合間だけの接続、通信内容、送信バイト数 |
| `ss` または別形式の `netstat` | 実際のオプションと列を確認。TCP の両端と ESTAB または ESTABLISHED があれば採取時の接続が分かる | ツールがインストールされているだけでは過去の実行・保存を証明できない [^ss] |
| Ps、Top | PID、親 PID、ユーザー、開始時刻、CPU 負荷など収録された項目 | 同じ PID の別時刻のプロセスが同一である保証はない |

**過去の ss**　確認した公式の収集表と公開例では、全接続を示す `ss` の標準保存は確認できなかった。個別の追加採取や別ツールが記録していれば利用できる。現在の `ss` から過去の通信を復元することはできない。

**Lsof の注意点**　`-i` はネットワークソケットを選択する。`-U` の出力は UNIX ドメインソケットで、外部 IP 通信の記録ではない。`+L1` の出力はリンク数がゼロの開いたファイルの手掛かり。更新中の置換や一時ファイルでも起こるので単独で侵害とは判定しない。名前解決済みの宛先が残る場合、現在の DNS を当時の IP の証明に使わない。[^lsof]

## 4. 通信をプロセスに結び付ける

例として、アラートが 10時02分14秒 UTC に発生した場合を考える。以下は読み方を示す架空の抜粋で、実ファイルの書式を保証しない。

```text
10:02:00  Netstat    0.0.0.0:8443  LISTEN  2150/demo
10:02:10  Lsof       demo 2150 lab 9u IPv4 TCP 192.0.2.10:51032->198.51.100.7:443 (ESTABLISHED)
10:02:12  Ps         PID 2150  PPID 2100  USER lab  COMMAND demo
10:02:14  FW         TCP 192.0.2.10:51032 -> 198.51.100.7:443  ALLOW
```

1. 同じノード・同じ起動・同じ時間帯かを確認し、生の時刻表記と UTC との差を保持する。NTP の補正や機器間の時計ずれも考慮する。
2. Lsof で PID 2150 が観測時点で持っていた通信端点を読む。Ps の所有者、親 PID、開始時刻も突き合わせて PID 再利用を除外する。
3. ファイアウォールやフロー記録の送信元・宛先 IP、両ポート、プロトコルを照合する。NAT やプロキシがあれば変換前後を区別する。接続の開始方向はソケット行の矢印だけで断定しない。
4. この例で確認できるのは、採取時点の接続と同じ端点を示す許可記録。8443 の待受とこの通信の因果関係、送信内容、攻撃成功、情報流出の有無は未確認。443 番だけで HTTPS とも断定できない。

**見つからない場合**　仮に Lsof の観測が 10時00分と10時02分だけなら、10時01分に数秒で終了した接続はどちらにも残らない。アラート時刻を挟む実際の二つの採取時刻と収集エラーを確認し、通信なしと結論しない。

## 5. OS のログと照合する

既存の集中ログや保全済み資料から、発生前後の数分に絞って読み始める。以下は候補。ログ転送、保存先、ローテーション、監査ルール、権限によって有無が変わる。[^ol][^audit][^last]

| 調べたいこと | 主な資料 | 見るポイント |
|---|---|---|
| ログイン・権限利用 | `/var/log/secure` と世代ファイル、`wtmp`、`btmp` | 認証成功・失敗、接続元、アカウント、sudo、セッション。認証成功だけでは本人性を保証しない |
| 操作と実行主体 | `/var/log/audit/audit.log` とローテーション分 | 同じ時刻・イベント番号の SYSCALL、EXECVE、PATH 等をまとめ、auid と実効ユーザーを分ける。事前のルールで収集された範囲に限る |
| 起動・サービス・定期処理 | `/var/log/messages`、`/var/log/cron`、利用可能なら journal | 再起動、時計変更、サービスの停止・起動、監査の空白。OL7 で journal が揮発保存なら再起動前の記録が残らない |
| 通信量・負荷 | ExaWatcher、sysstat の `/var/log/sa/saDD` | インターフェース転送量、エラー、CPU・I/O の前後差。特定の相手に送った量とは区別する [^sar] |
| 変更の痕跡 | 承認済みの構成基準と、保全済みのサービス定義・定期実行設定・パッケージ履歴 | 変更管理記録との一致、所有者、時刻。更新日時だけで実行や改変者は確定できない |

次は人が必要に応じて選ぶ例。履歴の表示に権限が必要な場合がある。`12345` は対象イベントの番号に置き換え、同一ノード・起動・時刻の記録かも確認する。`ausearch` は対象のログ量に応じた I/O が発生し、引数等に機微情報を含み得る。

```sh
last -n 10
lastb -n 10
ausearch -a 12345
```

OL7 で journal が利用できる場合に限り、次は対象ホストのローカル時刻で指定する例。OL6 の前提にはしない。

```sh
journalctl --since '2026-12-20 10:00:00' --until '2026-12-20 10:05:00' --no-pager
```

## 6. 今も残っている情報を確認する

進行中ならこの節の必要性を初動時点で判断する。以下は許可された運用者向けの例。プロセスやソケットが多い場合は出力量に注意する。PID を表示できない権限や別のネットワーク名前空間では不完全になる。調査のためにツールを追加導入しない。[^ss][^netstat][^ps]

```sh
date '+%Y-%m-%d %H:%M:%S %z'
uptime
who
ss -ntp
ss -lntup
```

`ss` を利用できない場合の候補。`-a` で待受と非待受を含める。UDP では TCP のような接続確立を推定できない。

```sh
netstat -antup
```

確認済みの対象 PID に絞る。プロセスが消えた場合や PID が再利用された場合、別のプロセスの情報を補完に使わない。引数や環境変数の一括出力は避ける。

```sh
ps -p 2150 -o pid,ppid,user,lstart,etime,comm
readlink /proc/2150/exe
```

稼働中メモリーの取得、ディスクの複製、通信内容の採取は専門担当の判断が必要な別作業。侵害が疑われるホストの出力を単独で信用せず、ネットワーク装置・認証基盤・集中ログとも照合する。

## 7. 旧 TFA と証拠の保全

Oracle Clusterware 12.1 の資料には以下の照会がある。実際の導入版のヘルプと実行権限を確認し、必要なものに限る。クラスタにまたがる状態の表示や管理ログの発生に注意する。[^tfa]

| 照会例 | 読み方 |
|---|---|
| `tfactl print status` | TFA の版と状態。クラスタ内のノードに関する情報を含む |
| `tfactl print directories` | ログやトレースの監視先。各ログの全期間が保存されているという意味ではない |
| `tfactl print repository` | 既存の収集物を探すための保管場所と使用量 |
| `tfactl print actions` | 収集などの処理履歴。12.1 資料の既定の表示範囲は直近1時間 |

TFA の稼働だけを理由に過去のソケット一覧が保存されていると判断しない。既存の [SOS・診断アーカイブ](diagnostic-evidence.md) も採取対象と時刻を確認して併用する。`GetExaWatcherResults.sh` は圧縮ファイルを新規作成する。閲覧だけの手順には含めない。[^extract]

証拠として扱うときは、承認された保管先と手続きで、採取者・時刻と時差・対象・採取方法・原本と複製の区別・ハッシュ・受け渡し履歴を管理する。ハッシュが示すのは取得後の同一性で、取得前に改変されていないことまでは保証しない。外部サイトや生成 AI に実データを渡さない。[^nist][^rfc]

**回答例**　「対象時刻付近の Lsof に相手先と PID の記録あり。同じ時間帯の Ps と通信機器ログは整合。通信の開始主体、送信内容、侵害の有無は未確定。前後の採取間隔内に完結した通信は評価できない。」

[^ex]: [Oracle Exadata ｜ 収集項目と ExaWatcher の設定](https://docs.oracle.com/en/engineered-systems/exadata-database-machine/sagug/system-diagnostics-data-gathering-sosreports-oracle-exawatcher.html)
[^sample]: [OracleFact 公開例 ｜ Netstat・Lsof・Ps の Collection Command（第三者資料）](https://oraclefact.wordpress.com/2023/06/22/exawatcher-log/)
[^lsof]: [lsof マニュアル ｜ -i、-U、+L1](https://man7.org/linux/man-pages/man8/lsof.8.html)
[^nist]: [NIST SP 800-86 ｜ インシデント対応とフォレンジック](https://csrc.nist.gov/pubs/sp/800/86/final)
[^rfc]: [IETF RFC 3227 ｜ 証拠の収集、揮発性と保管](https://www.rfc-editor.org/rfc/rfc3227.html)
[^overview]: [Oracle Exadata ｜ サーバーごとの統計収集](https://docs.oracle.com/en/engineered-systems/exadata-database-machine/sagug/exawatcher.html)
[^layout]: [ExaWatcher のアーカイブ配置例（第三者資料、2014年）](https://exadata-dba.blogspot.com/2014/01/exawatcher-in-x4-2-exadata.html)
[^netstat]: [netstat マニュアル ｜ インターフェース、統計、待受](https://man7.org/linux/man-pages/man8/netstat.8.html)
[^ss]: [ss マニュアル ｜ ソケット状態と表示対象](https://man7.org/linux/man-pages/man8/ss.8.html)
[^ol]: [Oracle Linux 7 ｜ 監査ログとシステムログ](https://docs.oracle.com/en/operating-systems/oracle-linux/7/security/security-ImplementingOracleLinuxSecurity.html)
[^audit]: [ausearch マニュアル ｜ イベント番号](https://man7.org/linux/man-pages/man8/ausearch.8.html)
[^last]: [last マニュアル ｜ wtmp](https://man7.org/linux/man-pages/man1/last.1.html)
[^sar]: [Oracle Linux 6 ｜ システムリソースの監視と sar](https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/monitor-resource-use.html)
[^ps]: [ps マニュアル ｜ 表示項目](https://man7.org/linux/man-pages/man1/ps.1.html)
[^tfa]: [Oracle Clusterware 12.1 ｜ tfactl print 表 J-12](https://docs.oracle.com/cd/E57425_01/121/CWADD/GUID-1CF88DAB-DFDE-46E6-BA11-6182A7B7F537.htm)
[^extract]: [Oracle Exadata ｜ Gathering ExaWatcher Results](https://docs.oracle.com/en/engineered-systems/exadata-database-machine/dbmmn/gathering-exawatcher-results.html)
