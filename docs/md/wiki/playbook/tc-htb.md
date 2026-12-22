---
type: Playbook
title: tc と HTB で宛先別に帯域を制御する
description: 同じ /24 の中で特定の /32 を優先する。u32 の pref・order と HTB の帯域配分を分けて確認し、rc.local または systemd で起動時に復元する。
tags:
- linux
- network
status: stable
sources:
- id: u32
  resource: https://man7.org/linux/man-pages/man8/tc-u32.8.html
- id: htb
  resource: https://man7.org/linux/man-pages/man8/tc-htb.8.html
- id: tc
  resource: https://man7.org/linux/man-pages/man8/tc.8.html
- id: pref
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_api.c#L158-L226
- id: walk
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_api.c#L1820-L1842
- id: node
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_u32.c
- id: tree
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_htb.c#L206-L267
- id: iproute
  resource: https://github.com/iproute2/iproute2/blob/v6.15.0/tc/f_u32.c#L1206-L1213
- id: alias
  resource: https://github.com/iproute2/iproute2/blob/v6.15.0/tc/tc_filter.c#L141-L148
- id: rc
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/ol_svcscripts.html
- id: ol7
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/7/osmanage/osmanage-WorkingWithSystemServices.html
- id: systemd
  resource: https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html
- id: online
  resource: https://systemd.io/NETWORK_ONLINE/
- id: gen
  resource: https://man7.org/linux/man-pages/man8/systemd-rc-local-generator.8.html
- id: rpm6
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index.html
- id: rpm7
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/UEKR4/archive/x86_64/index.html
- id: key
  resource: https://linux.oracle.com/security/gpg/
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-22T03:33:39Z'
x-pikb-id: PIKB-OPS-0008
x-pikb-target: Linux / tc / HTB / u32
x-pikb-checked: '2026-12-22'
x-pikb-evidence: mixed
---
# tc と HTB で宛先別に帯域を制御する

**同じ送信先に `/24` と `/32` が一致しても、u32 は自動で `/32` を優先しない。** たとえば `192.0.2.42` だけを 200 Mbit/s に制限するなら、まずその宛先を専用のクラスに振り分ける。そこに届かない限り、専用クラスの `ceil` を下げても効かない。[^u32][^tree]

| いまの設定 | 選ぶ方法 |
|---|---|
| 新しく組む、または優先度を振り直せる | `/32` を `pref 10`、`/24` を `pref 20` にする。第3節の例を使う |
| `/24` がすでに `prio 1` | 第2節で同じバケットの空き番号を調べ、より小さい `order` を指定する。`prio 0` は使わない |
| 親のフィルターですでに別の葉へ振り分けている | 親の分岐を見直す。子の `order` を小さくしても、その子まで届かない |

対象は Linux の送信側 HTB、IPv4、ソフトウェアの u32 で、通常の終端規則が有効な葉クラスを選ぶ場合。資料確認・合成試験は 2026-12-22。検証した版と限界は第5節に示す。

## 1. 優先順位をどこで決めるか

`tc` はカーネルの送信待ち行列を設定する。ここではインターフェースに HTB のキュー規律（qdisc）を置く。フィルターがパケットの行き先を選び、HTB が各クラスから送り出す量を調整する。受信量を直接制限する構成には使えない。[^tc][^htb]

| 設定 | 決めること | 読み方 |
|---|---|---|
| `filter ... pref` または `prio` | どのフィルターを先に調べるか | 同じ取付先・チェーンの対象プロトコルで小さい順。両者は同じ指定 |
| `u32 order` | 同じ u32 バケット内での照合順 | ノード番号の小さい順。別の表や親とは比較しない |
| `flowid 1:10` | 一致時の行き先 | `classid 1:10` のクラスを指す。番号の大小に優先度はない |
| `class ... htb prio` | 競合時にどのクラスを先に扱うか | 小さい値を優先する。宛先の照合順は変わらない |

`parent 1:` はルート qdisc、`parent 1:1` はその下のクラスを指す。**親側の規則より子側の `order` が小さくてもよい。** 親が内部クラスを選んだときだけ、そのクラスのフィルターへ進む。親が葉を選ぶとそこで分類が終わる。第3節の例ではルートから直接、葉へ送る。[^alias][^pref][^walk][^node][^tree]

既存のパケット優先度（`skb->priority`）でクラスを選んでいる場合や、`link` で別表に進む u32、再分類する action、ハードウェア処理がある場合は、単純な番号順だけでは決められない。先に実際の経路をたどる。

## 2. 既存の prio 1 を残して例外を追加する

### 2.1 先に読むもの

作業者は、保存済みの設定スクリプト、起動定義、同じ時刻・ネットワーク名前空間の `tc` 出力を優先する。設定ファイルだけでは適用済みか分からない。不足する場合は、許可された環境で次を照会する。いずれも設定を変更しない。経路は送信元、ポリシールーティング、転送の有無で変わる。

```sh
uname -r
tc -V
ip route get 192.0.2.42
tc -s -d qdisc show dev dummy0
tc -s -d class show dev dummy0
tc -s -d filter show dev dummy0 parent 1:
tc -s -d filter show dev dummy0 parent 1:1
```

`dummy0` は隔離試験用の仮想デバイス。実際の出力先、root の種類・ハンドル、親子関係、既定クラス、全規則、起動時の設定元を照合する。別の管理ツールと競合する、復元手段がない、管理接続を失うおそれがある場合は変更を止める。以下の変更は作業者が承認済みの時間帯に、対象の名前空間で root または必要な `CAP_NET_ADMIN` を持つ権限で行う。

### 2.2 fh と order を読み合わせる

次は表示を短くした例。既存の `/24` が `1:20` に入り、専用の葉 `1:10` はすでに存在し、その帯域も親の予算内に収まっているものとする。

```text
filter protocol ip pref 1 u32 fh 800: ht divisor 1
filter protocol ip pref 1 u32 fh 800::800 order 2048 key ht 800 bkt 0 flowid 1:20
  match c0000200/ffffff00 at 16
```

`c0000200` は 192.0.2.0、`ffffff00` は /24、`at 16` は IPv4 ヘッダー先頭から宛先までのバイト数。`fh 800::800` の末尾は十六進の `800` で、十進の `order 2048` と同じ。先頭の `800` は表の ID。自動採番の値を固定とみなさない。[^u32][^iproute]

同じ `parent 1:`、`protocol ip`、`pref 1` の既定表（`divisor 1`、バケット 0）で、100 が空いていて、先行する他の規則にも遮られない場合だけ、次の1件を追加する。

```sh
tc filter add dev dummy0 parent 1: protocol ip pref 1 u32 order 100 match ip dst 192.0.2.42/32 flowid 1:10
tc -s -d filter show dev dummy0 parent 1:
```

`fh 800::64 order 100` と `match c000022a/ffffffff at 16` が `/24` より前にあることを確認する。`800::100` は十進の 256。追加時は `order` と `handle` の片方だけを使う。既存が `order 1` なら、それより小さい正の番号はない。確認した UEK ではフィルター新規追加時の `prio 0` は自動割当で、`order 0` も先頭指定にならない。空きがなければ変更枠を取り、優先度を振り直す。[^pref][^node][^iproute]

**恒久化も同じ設定元で行う。** 既存の `/24` と専用クラスの作成後に例外を加え、再起動後にも順序を照合する。第3節の新設スクリプトを追加で流すと root が競合する。

### 2.3 例外だけを戻す

起動定義から追加行を取り除く。現在の表示で `pref`、表、バケット、完全な `fh`、宛先、`flowid` が追加した規則と今も一致すると確認できた場合だけ、次のように削除する。下のハンドルはこの例専用。特定できないときは削除しない。

```sh
tc filter del dev dummy0 parent 1: protocol ip pref 1 handle 800::64 u32
tc filter show dev dummy0 parent 1:
```

`/24` が残り、次の .42 宛ての送信が `1:20` に戻ることを確認する。ハンドルを省いた一括削除や root の削除は、他の宛先まで巻き込む。

## 3. 新設する場合の HTB と 200 Mbit/s

次は**専用の検証用インターフェースに最初から作る例**。第2節の既存構成とは別の選択肢である。親を 500 Mbit/s と仮定する。親に収まるように子の `rate` を 200 + 200 + 100 に配分した。[^htb]

| 葉 | 対象 | rate | ceil |
|---|---|---:|---:|
| `1:10` | 192.0.2.42 専用 | 200 | 200 |
| `1:20` | 192.0.2.0/24 の残り全体 | 200 | 300 |
| `1:30` | 未一致の通信全体 | 100 | 500 |

単位は Mbit/s。`rate` は親の帯域から確保する配分、`ceil` は余剰を借りた場合の上限。専用クラス全体の上限を 200 Mbit/s にする指定は **`rate 200mbit ceil 200mbit`**。`200Mbit` も同じ意味で、毎秒 25 MB 相当。バイト毎秒を表す `200mbps` と区別する。瞬間的なバースト、ヘッダー、下流の混雑があるため、アプリの転送速度が常時この値になるわけではない。[^tc]

`/usr/local/sbin/tc-dummy0` として保存する例を示す。起動時に root で読むファイルと親ディレクトリは管理者だけが変更できるようにする。事前に経路と既存設定を照合し、HTB・u32 が利用でき、他に管理者の設定がない状態で使う。

```sh
#!/bin/sh
set -eu
PATH=/usr/sbin:/sbin:/usr/bin:/bin
export PATH
dev=dummy0
ip link show dev "$dev" >/dev/null
tc qdisc add dev "$dev" root handle 1: htb default 30 r2q 500
tc class add dev "$dev" parent 1: classid 1:1 htb rate 500mbit ceil 500mbit
tc class add dev "$dev" parent 1:1 classid 1:10 htb rate 200mbit ceil 200mbit
tc class add dev "$dev" parent 1:1 classid 1:20 htb rate 200mbit ceil 300mbit
tc class add dev "$dev" parent 1:1 classid 1:30 htb rate 100mbit ceil 500mbit
tc filter add dev "$dev" parent 1: protocol ip pref 10 u32 match ip dst 192.0.2.42/32 flowid 1:10
tc filter add dev "$dev" parent 1: protocol ip pref 20 u32 match ip dst 192.0.2.0/24 flowid 1:20
```

`default 30` は未一致を葉 `1:30` へ渡す。IPv6 などもこの既定クラスの影響を受ける。既定の葉がないと直接送信に回り得る。`r2q 500` は例の速度に合わせて1巡の送信量（quantum）を調整する値で、200 Mbit/s の葉なら 25,000,000 ÷ 500 = 50,000 バイトが目安。照合順とは独立している。[^tree][^htb]

**途中失敗で自動的には元に戻らない。** この例は既存 root を消さず、同じ設定の再実行では `add` の失敗で停止する。作成途中は未分類の通信が生じ得る。通信開始前か保守時間内に実行し、失敗時は残った階層を照合して第4節の手順で戻す。

## 4. 起動時に復元する

カーネルに設定した状態は再起動後に作り直す。次のどちらか一方を選ぶ。対象デバイス自体は別途、起動時に先に作成されることが条件。適用までの通信も制限したい場合は送信サービスの起動順と失敗時の停止条件も設計する。

### 4.1 rc.local を使う場合

Oracle Linux 6 の手順では `/etc/rc.local` に起動時の処理を追加できる。リンク先、既存の処理、実行権限を確認し、末尾に `exit 0` があるならその手前に以下を入れる。スクリプト全体の再実行は他の起動処理も呼び出すので避ける。[^rc]

```sh
/bin/sh /usr/local/sbin/tc-dummy0 || logger -t tc-dummy0 "HTB setup failed"
```

失敗をシステムログへ残す例で、後続の `logger` が成功すると行全体も成功し得る。ログと実設定を照合する。systemd の互換機能を使う場合はディストリビューション所定のパス、実行ビット、`rc-local.service` を確認する。`network.target` の後でも対象デバイスの準備完了は保証されない。[^gen]

### 4.2 systemd のサービスファイルを使う場合

起動結果を個別に追いたい場合は、`/etc/systemd/system/tc-dummy0.service` を用意する。Oracle Linux 7 などでの構成例。[^ol7][^systemd]

```ini
[Unit]
Description=Apply HTB to dummy0 at boot
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/bin/sh /usr/local/sbin/tc-dummy0
RemainAfterExit=yes

[Install]
WantedBy=multi-user.target
```

`network-online.target` が何を待つかはネットワーク管理サービスと待機設定に依存する。特定のデバイスを保証する仕組みではない。名前が存在しないとスクリプトは失敗する。起動後のデバイス再作成も検出しない。[^online]

次はまだ手動適用していない初回用。管理者が起動し、第5節の照合に成功してから自動起動を有効にする。

```sh
systemctl daemon-reload
systemctl start tc-dummy0.service
systemctl status tc-dummy0.service
journalctl -b -u tc-dummy0.service
```

```sh
systemctl enable tc-dummy0.service
systemctl is-enabled tc-dummy0.service
```

`active (exited)` が示すのは起動処理の成功。現在も設定が残っているかは `tc` で調べる。手動で適用済みなら同じ設定を重ねて開始しない。次回の計画再起動後にサービス、ログ、階層、振り分けを再確認する。

### 4.3 新設を取り消す場合

`rc.local` の追加行を戻すか、専用 unit なら `systemctl disable tc-dummy0.service` と `systemctl stop tc-dummy0.service` を行う。この例は `ExecStop` を定義していないので停止しても qdisc は残る。`restart` での上書きもできない。[^systemd]

**第3節で作成した専用の root 全体を破棄できるときだけ**、対象と所有者を再照合して `tc qdisc del dev dummy0 root` を使う。配下のクラス・規則・滞留パケットも失われ、帯域制限が外れる。既存構成の復旧には変更前の管理定義を使う。単に削除しても以前の独自設定は復元されない。最後に第2節の照会を繰り返す。

## 5. 分類の確認と合成試験の結果

比較するのは送信前後の `tc -s class show dev dummy0` にある**葉ごとの Sent の差分**。親の集計も増えるので二重に足さない。静かな検証環境で宛先を1つずつ変える。既存資料が累積値1回分だけなら、特定の宛先がどこへ入ったかは確定できない。

| 条件 | 送信先 | 増えた葉と差分 |
|---|---|---|
| 第3節の pref 10・20 | 192.0.2.42 | `1:10` に 98 B |
| 同上 | 192.0.2.43 | `1:20` に 98 B |
| 同上 | 198.51.100.2 | `1:30` に 98 B |
| 同一 pref 1、/24 が 2048、/32 が 3000 | 192.0.2.42 | `1:20` に 98 B |
| /32 だけを order 100 で作り直す | 192.0.2.42 | `1:10` に 98 B |
| 同上 | 192.0.2.43 | `1:20` に 98 B |
| /32 だけを削除 | 192.0.2.42 | `1:20` に 98 B |

**実測条件**　2026-12-22、QEMU 7.2.22、外部 NIC なし。Oracle の公開 `kernel-uek` x86_64 RPM から各カーネルと対応する dummy・sch_htb・cls_u32 モジュールを使用した。両 RPM の署名を Oracle 公開鍵と照合した。[^rpm6][^rpm7][^key]

- `4.1.12-94.8.4.el6uek.x86_64`
- `4.1.12-124.42.4.el7uek.x86_64`

両方とも最小の初期 RAM ディスク上で同じ iproute2 6.1.0 を使用。dummy0 に 198.51.100.1/24 を置き、192.0.2.0/24 への経路も dummy0 へ向けた。各構成の初回は新設直後の対象葉を 0 B として比較した。各回 ICMP Echo Request を1個送信し、応答の有無は判定に使わなかった。表の結果は両版で共通。別の通信で既定クラスに 70 B が記録された回もあり、総量だけで誤分類と判断できない。

**確認できたのは分類と例外の解除まで。** 200 Mbit/s の持続負荷、物理回線、旧 OS 付属版の tc、rc.local と systemd による再起動時の復元は未実測。帯域上限を評価する場合は、許可された隔離環境で十分な送信需要がある区間を選び、対象葉の増加バイト数 × 8 ÷ 経過秒数を比較する。送信需要が小さいだけでも上限を下回る。

期待と違う場合は、送信経路、先に一致した規則、選ばれた葉、既定クラスの順で調べる。記録には時刻、カーネルと tc の版、取付先、pref・fh・order・flowid、葉の前後差、再起動後の結果と未確認点を残す。

[^u32]: [tc-u32(8) ｜ HANDLE・order・EXAMPLES](https://man7.org/linux/man-pages/man8/tc-u32.8.html)
[^htb]: [tc-htb(8) ｜ CLASSIFICATION・QDISC・CLASSES](https://man7.org/linux/man-pages/man8/tc-htb.8.html)
[^tc]: [tc(8) ｜ PARAMETERS・TC COMMANDS](https://man7.org/linux/man-pages/man8/tc.8.html)
[^pref]: [Oracle UEK v4.1.12-124.42.4 ｜ cls_api.c の優先度と自動採番](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_api.c#L158-L226)
[^walk]: [Oracle UEK ｜ sch_api.c の tc_classify_compat](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_api.c#L1820-L1842)
[^node]: [Oracle UEK ｜ cls_u32.c の u32_classify・gen_new_kid・ノード挿入](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_u32.c)
[^tree]: [Oracle UEK ｜ sch_htb.c の htb_classify](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_htb.c#L206-L267)
[^iproute]: [iproute2 v6.15.0 ｜ f_u32.c の order と handle](https://github.com/iproute2/iproute2/blob/v6.15.0/tc/f_u32.c#L1206-L1213)
[^alias]: [iproute2 v6.15.0 ｜ tc_filter.c の preference と priority](https://github.com/iproute2/iproute2/blob/v6.15.0/tc/tc_filter.c#L141-L148)
[^rc]: [Oracle Linux 6 ｜ About Service Scripts](https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/ol_svcscripts.html)
[^ol7]: [Oracle Linux 7 ｜ Working With System Services](https://docs.oracle.com/en/operating-systems/oracle-linux/7/osmanage/osmanage-WorkingWithSystemServices.html)
[^systemd]: [systemd.service ｜ Type・RemainAfterExit・ExecStop](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html)
[^online]: [systemd ｜ Network Configuration Synchronization Points](https://systemd.io/NETWORK_ONLINE/)
[^gen]: [systemd-rc-local-generator(8) ｜ DESCRIPTION](https://man7.org/linux/man-pages/man8/systemd-rc-local-generator.8.html)
[^rpm6]: [Oracle Linux 6 UEKR4 Archive ｜ x86_64](https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index.html)
[^rpm7]: [Oracle Linux 7 UEKR4 Archive ｜ x86_64](https://yum.oracle.com/repo/OracleLinux/OL7/UEKR4/archive/x86_64/index.html)
[^key]: [Oracle ｜ Release GPG Signing Keys](https://linux.oracle.com/security/gpg/)
