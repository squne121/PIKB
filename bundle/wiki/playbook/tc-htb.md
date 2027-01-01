---
type: Playbook
title: tc と HTB で宛先別に帯域を制御する
description: OL6.9 の tc で /24 より /32 を優先する。帯域を測らずに別の宛先を含むフィルターの照合順を確認する方法、一時設定、rc.local
  への直書きと再起動後の実測を示す。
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
- id: classes
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_htb.c#L1559-L1581
- id: buckets
  resource: https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_api.c#L651-L717
- id: rc
  resource: https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/ol_svcscripts.html
- id: rpm6
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index.html
- id: rpm7
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/UEKR4/archive/x86_64/index.html
- id: key
  resource: https://linux.oracle.com/security/gpg/
- id: ol69
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html
- id: olsrc
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index_src.html
- id: ueksrc
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index_src.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-26T12:26:38Z'
x-pikb-id: PIKB-OPS-0008
x-pikb-target: Oracle Linux 6.9 / iproute2-ss091226 / HTB / u32
x-pikb-checked: '2026-12-23'
x-pikb-evidence: mixed
---
# tc と HTB で宛先別に帯域を制御する

**同じ送信先に `/24` と `/32` が一致しても、u32 は自動で `/32` を優先しない。** たとえば `192.0.2.42` だけを 200 Mbit/s に制限するなら、まずその宛先を専用のクラスに振り分ける。そこに届かない限り、専用クラスの `ceil` を下げても効かない。[^u32][^tree]

**照合順だけなら、帯域測定も試験通信も不要。** 同じ u32 バケットの通常の終端規則は、`tc filter show` の上から順に調べ、最初に一致した規則で葉クラスが決まる。間に別の宛先があってもよい。`tc class show` の表示位置は照合順を示さない。第2.3節と第2.4節に確認例を示す。[^node][^classes]

Oracle Linux 6.9 の公開版 `iproute2-ss091226` を使った QEMU 試験では、同じ `prio 1` で `/24` に `order 2048`、`/32` に `order 100` を指定した。**一時追加だけなら次回起動で消え、`/etc/rc.local` に直接書くと復元された。** 200 Mbit/s の専用クラスで、TCP の受信実効速度は約191 Mbit/s だった。[^ol69]

| いまの設定 | 選ぶ方法 |
|---|---|
| 優先度を振り直せる | `/32` を `pref 10`、`/24` を `pref 20` に分けてもよい。既存の `prio 1` を残したまま `10` を足すと逆効果 |
| `/24` がすでに `prio 1` | 第2節で同じバケットの空き番号を調べ、より小さい `order` を指定する。`prio 0` は使わない |
| 親のフィルターですでに別の葉へ振り分けている | 親の分岐を見直す。子の `order` を小さくしても、その子まで届かない |

対象は Linux の送信側 HTB、IPv4、ソフトウェアの u32 で、通常の終端規則が有効な葉クラスを選ぶ場合。帯域と起動の試験は 2026-12-22、表示順と照合順の試験は 2026-12-23。検証した版と限界は第6節と第7節に示す。

## 1. 優先順位をどこで決めるか

`tc` はカーネルの送信待ち行列を設定する。ここではインターフェースに HTB のキュー規律（qdisc）を置く。フィルターがパケットの行き先を選び、HTB が各クラスから送り出す量を調整する。受信量を直接制限する構成には使えない。[^tc][^htb]

| 設定 | 決めること | 読み方 |
|---|---|---|
| `filter ... pref` または `prio` | どのフィルターを先に調べるか | 同じ取付先・チェーンの対象プロトコルで小さい順。両者は同じ指定 |
| `u32 order` | 同じ u32 バケット内での照合順 | ノード番号の小さい順。別の表や親とは比較しない |
| `flowid 1:10` | 一致時の行き先 | `classid 1:10` のクラスを指す。番号の大小に優先度はない |
| `class ... htb prio` | 競合時にどのクラスを先に扱うか | 小さい値を優先する。宛先の照合順は変わらない |

`parent 1:` はルート qdisc、`parent 1:1` はその下のクラスを指す。**親側の規則より子側の `order` が小さくてもよい。** 親が内部クラスを選んだときだけ、そのクラスのフィルターへ進む。親が葉を選ぶとそこで分類が終わる。第3節の例ではルートから直接、葉へ送る。[^olsrc][^pref][^walk][^node][^tree]

既存のパケット優先度（`skb->priority`）でクラスを選んでいる場合や、`link` で別表に進む u32、再分類する action、ハードウェア処理がある場合は、単純な番号順だけでは決められない。先に実際の経路をたどる。

## 2. 変更前に設定と空き番号を確認する

### 2.1 送信経路と起動設定

例では `veth0` から送る 192.0.2.42 だけを `1:10`、同じネットワークの .43 などを `1:20` に入れる。アドレスとデバイス名は隔離試験用。最初に既存の構成記録、起動設定、同じ時刻・名前空間の出力を読む。不足する場合は作業者が対象側で次を確認する。ファイル内容に非公開情報がある場合は画面や記録の扱いにも注意する。

以下の照会には起動設定の全行表示が含まれる。**全行を表示できない場合は、このブロックをまとめて実行しない。** 閲覧できる既存記録に戻り、変更に必要な範囲を確認できなければ作業を止める。

この後のブロックでは `printf` が次の操作や出力項目を標準出力に示す。`&&` は前のコマンドの終了値が 0 のときだけ次へ進む。**表示内容が正しいかは人が確認する。** 照会と変更は分けて実行する。途中まで成功した変更は自動で戻らない。

```sh
printf '%s\n' '【起動中のカーネル】' &&
uname -r &&
printf '%s\n' '【ip の版】' &&
/sbin/ip -V &&
printf '%s\n' '【tc の版】' &&
/sbin/tc -V &&
printf '%s\n' '【宛先 .42 への送信経路】' &&
/sbin/ip route get 192.0.2.42 &&
printf '%s\n' '【対照 .43 への送信経路】' &&
/sbin/ip route get 192.0.2.43 &&
printf '%s\n' '【起動時のリンクと実行権限】' &&
ls -l /etc/rc.local /etc/rc.d/rc.local /etc/rc3.d/S99local &&
printf '%s\n' '【rc.local の実体】' &&
readlink -f /etc/rc.local &&
printf '%s\n' '【S99local の実体】' &&
readlink -f /etc/rc3.d/S99local &&
printf '%s\n' '【rc.local の現在の内容】' &&
cat /etc/rc.d/rc.local
```

実際の送信元・経路と作業対象が一致することを確認する。ポリシールーティングや転送があると、単純な `ip route get` と実際の経路が異なる場合がある。例はランレベル3。別のランレベルでは起動リンクの場所を読み替える。

`ip -V` と `tc -V` はそれぞれ `ip utility, iproute2-ss091226`、`tc utility, iproute2-ss091226` と表示された。この文字列だけでは RPM のリリースまで特定できない。通常の RPM 管理環境では、次の照会でファイルの所有パッケージを補う。最小ゲストでは配布 RPM を外側で確認した。

```sh
printf '%s\n' '【ip と tc を提供した RPM】' &&
rpm -qf /sbin/ip /sbin/tc
```

### 2.2 現在の HTB と u32

まず root のハンドルを確認する。以下は HTB が `1:`、親クラスが `1:1` の例。他のハンドルが表示された場合は対象を見直す。新設で管理者設定がない場合は第3.2節へ進む。

```sh
printf '%s\n' '【送信キューと既定クラス】' &&
/sbin/tc -s -d qdisc show dev veth0 &&
printf '%s\n' '【クラス階層・rate・ceil・Sent】' &&
/sbin/tc -s -d class show dev veth0 &&
printf '%s\n' '【ルートの pref・fh・order・flowid・match】' &&
/sbin/tc -s -d filter show dev veth0 parent 1: &&
printf '%s\n' '【親クラス 1:1 に付いたフィルター】' &&
/sbin/tc -s -d filter show dev veth0 parent 1:1
```

変更前の例を抜粋する。旧版では 200 Mbit/s が `200000Kbit` と表示される。

```text
class htb 1:10 parent 1:1 prio 0 quantum 50000 rate 200000Kbit ceil 200000Kbit
filter protocol ip pref 1 u32 fh 800: ht divisor 1
filter protocol ip pref 1 u32 fh 800::800 order 2048 key ht 800 bkt 0 flowid 1:20
  match c0000200/ffffff00 at 16
```

- `class` 行の `prio 0` は HTB の配分用。フィルターの `prio 1` は `pref 1` と表示される。
- `c0000200/ffffff00 at 16` は IPv4 ヘッダーの宛先 192.0.2.0/24。`fh 800::800` の先頭は表 ID、末尾は十六進の 800 で十進の 2048。表 ID は自動採番で変わり得る。[^u32][^olsrc]
- 同じ取付先、プロトコル、優先度、表、バケットで `order 100` が未使用で、他の規則にも先に取られないことを確認する。十進の 100 は十六進の 64。`800::100` は十進の 256 に当たる。
- 既存の `/24` が `order 1` なら、より小さい正の番号はない。`prio 0` はフィルター新規追加時の自動割当、`order 0` は明示的な先頭指定にならない。順序を設計し直す。[^pref][^node][^olsrc]

**中止条件**　既存の規則の所有者や起動設定元が不明、別の管理処理と競合、対象や復旧方法が未確定、管理接続を失うおそれがある場合は変更しない。専用の葉が欠けている場合もフィルターだけを追加しない。以降は承認された変更枠で作業者が実施する。tc 変更には対象のネットワーク名前空間での `CAP_NET_ADMIN`、起動設定の編集には管理権限が必要。

### 2.3 帯域を測らずに表示順で照合順を確認する

**確認するのは、対象の通信が両方の規則に一致するとき、どちらを先に調べるか。** 第2.2節で送信デバイス、HTB の取付先と葉クラスを確認し、同じ時点の並べ替えていない出力を使う。統計付きの出力でもよい。表示がなければ作業者が次の参照コマンドを実行する。試験通信は不要。

```sh
printf '%s\n' '【ルートの宛先規則を表示順に確認】' &&
/sbin/tc filter show dev veth0 parent 1:
```

次は第7節の QEMU で、`/24` を先に登録してから `/32` を追加し、送信前に取得した出力。

```text
filter protocol ip pref 1 u32
filter protocol ip pref 1 u32 fh 800: ht divisor 1
filter protocol ip pref 1 u32 fh 800::64 order 100 key ht 800 bkt 0 flowid 1:10
  match c000022a/ffffffff at 16
filter protocol ip pref 1 u32 fh 800::800 order 2048 key ht 800 bkt 0 flowid 1:20
  match c0000200/ffffff00 at 16
```

1. 先頭2行はフィルターの種類と表の情報。続く `flowid` の行とその下の `match` を一組として読む。
2. 両方とも同じ `parent 1:` の `protocol ip pref 1`、`ht 800 bkt 0` にある。対象に先に一致する別規則や別表への分岐がなく、どちらも直接、葉を選ぶことを確認する。
3. **合格**　上の組は `c000022a/ffffffff at 16`（192.0.2.42/32）で `1:10`、下の組は `c0000200/ffffff00 at 16`（192.0.2.0/24）で `1:20`。この並びなら .42 は上で決まり、.43 は上に一致せず下で決まる。
4. **不合格**　同じ条件で `/24` が上なら .42 も先に `1:20` で決まる。`/32` の行が存在するだけでは合格にできない。

**判定を保留する場合**　取付先やバケットが違う、`link` や再分類がある、別の処理でクラスを先に指定している場合は、一覧全体の上下だけでは決められない。第1節に戻って経路を確認する。表示順で分かるのは現在の規則の照合順まで。過去にその通信が流れたか、設定した帯域が出るかは別に確認する。[^node][^tree]

### 2.4 別ネットワークの規則が間にある場合

**個別ホストとそれを含むネットワークの行は、隣り合う必要がない。** 第2.2節と第2.3節の出力を使い、間にある規則も含めて対象宛先を上から照合する。別のクラスを指していても、対象の通信に一致する規則を読み飛ばしてはいけない。

次は第7.2節の追加試験 M13 の表示例。A（192.0.2.0/24）、B（198.51.100.0/24）、A′（A 内の 192.0.2.42/32）の順で登録した。全規則が `parent 1:` の IPv4 宛先だけを条件とし、同じ親 `1:1` の下にある別々の葉を選ぶ。以下は `tc filter show` から表の見出しを除いた部分。

```text
filter protocol ip pref 1 u32 fh 800::64 order 100 key ht 800 bkt 0 flowid 1:10
  match c000022a/ffffffff at 16
filter protocol ip pref 1 u32 fh 800::3e8 order 1000 key ht 800 bkt 0 flowid 1:11
  match c6336400/ffffff00 at 16
filter protocol ip pref 1 u32 fh 800::800 order 2048 key ht 800 bkt 0 flowid 1:20
  match c0000200/ffffff00 at 16
```

上から A′、B、A の順。B の `c6336400/ffffff00 at 16` は 198.51.100.0/24 なので、A のどの宛先にも一致しない。

| 送信先 | 調べる順と結果 | 選ぶ葉 |
|---|---|---|
| 192.0.2.42 | A′ で一致。B と A は調べない | 1:10 |
| 192.0.2.43 | A′ と B は不一致。A で一致 | 1:20 |
| 198.51.100.42 | A′ は不一致。B で一致 | 1:11 |

同じ試験の `tc class show` を各行の先頭だけに絞ると、次の順だった。

```text
class htb 1:11 parent 1:1
class htb 1:1 root
class htb 1:10 parent 1:1
class htb 1:20 parent 1:1
class htb 1:30 parent 1:1
class htb 1:40 parent 1:1
```

B の葉 `1:11` は親 `1:1` よりも上に表示された。この UEK の HTB は内部のハッシュ表をたどってクラスを列挙する。**フィルターの `flowid` とクラス ID を対応させ、親子関係は `parent` で確認する。** この例の `1:30` は既定の葉、`1:40` は予備の葉で、表示位置から優先度は分からない。[^classes][^buckets]

## 3. 一時設定を適用する

第2.2節末の変更枠・権限・中止条件と、第5節の戻し方を先に確認する。

### 3.1 既存の /24 に /32 だけ追加する

第2節の例と一致し、葉 `1:10` が専用に確保されている場合の操作。カーネルの状態が直ちに変わる。設定ファイルには書き込まれない。

```sh
printf '%s\n' '【/32 を order 100 で 1:10 に分類】' &&
/sbin/tc filter add dev veth0 parent 1: protocol ip prio 1 u32 order 100 match ip dst 192.0.2.42/32 flowid 1:10 &&
printf '%s\n' '【追加直後の照合順と宛先】' &&
/sbin/tc -s -d filter show dev veth0 parent 1:
```

**追加後の照会だけが失敗した場合も、再追加しない。** 追加した規則が残っている可能性がある。第2.2節で現行の規則を確認できるまで変更を止める。

次のように `order 100` が `2048` より前にあることを確認する。出力の統計欄は省略した。実際の `fh` を切り戻し用に記録する。

```text
filter protocol ip pref 1 u32 fh 800::64 order 100 key ht 800 bkt 0 flowid 1:10
  match c000022a/ffffffff at 16
filter protocol ip pref 1 u32 fh 800::800 order 2048 key ht 800 bkt 0 flowid 1:20
  match c0000200/ffffff00 at 16
```

### 3.2 HTB から新設する場合

第2.2節から直接ここへ進んだ場合も、同節末の変更枠・権限・中止条件と第5節の復旧方法を先に確認する。

**既存の HTB に次の一式を重ねない。** 変更前が既定状態で、この設定が送信側全体を専有できる場合だけ使う。既存の独自 qdisc を削除して開始しない。通信開始前または保守時間内に行う。途中で失敗した場合は部分的な設定が残るので、第2.2節で残存状態を確認する。

| クラス | 対象 | rate | ceil |
|---|---|---:|---:|
| `1:1` | 親全体 | 500 | 500 |
| `1:10` | .42 専用 | 200 | 200 |
| `1:20` | /24 の残り全体 | 200 | 300 |
| `1:30` | 未一致の通信全体 | 100 | 500 |

単位は Mbit/s。`rate` は親から割り当てる帯域、`ceil` は余剰を借りるときの上限。子の配分は 200 + 200 + 100 = 500。200 Mbit/s は `200mbit` または `200Mbit`。この版の `200mbps` は毎秒 200 MB、すなわち 1,600 Mbit/s と解釈される。[^htb][^olsrc]

下のブロックは一時適用でも第4節の直書きでも使う。末尾の `||` は途中で失敗したときだけ標準エラーに警告を出す。警告を出す `printf` 自体が成功し得るため、成否は後続の照会で判定する。

```sh
printf '%s\n' '【送信側 veth0 に HTB を作成】' &&
/sbin/tc qdisc add dev veth0 root handle 1: htb default 30 r2q 500 &&
printf '%s\n' '【親 1:1 を 500 Mbit/s に設定】' &&
/sbin/tc class add dev veth0 parent 1: classid 1:1 htb rate 500mbit ceil 500mbit &&
printf '%s\n' '【専用の葉 1:10 を 200 Mbit/s に設定】' &&
/sbin/tc class add dev veth0 parent 1:1 classid 1:10 htb rate 200mbit ceil 200mbit &&
printf '%s\n' '【残りの /24 用に葉 1:20 を作成】' &&
/sbin/tc class add dev veth0 parent 1:1 classid 1:20 htb rate 200mbit ceil 300mbit &&
printf '%s\n' '【未一致用に葉 1:30 を作成】' &&
/sbin/tc class add dev veth0 parent 1:1 classid 1:30 htb rate 100mbit ceil 500mbit &&
printf '%s\n' '【/24 を order 2048 で 1:20 に分類】' &&
/sbin/tc filter add dev veth0 parent 1: protocol ip prio 1 u32 order 2048 match ip dst 192.0.2.0/24 flowid 1:20 &&
printf '%s\n' '【/32 を order 100 で 1:10 に分類】' &&
/sbin/tc filter add dev veth0 parent 1: protocol ip prio 1 u32 order 100 match ip dst 192.0.2.42/32 flowid 1:10 ||
printf '%s\n' '【失敗】veth0 の帯域設定を確認してください' >&2
```

`default 30` は未一致を葉 `1:30` に入れる。IPv6 などもこの影響を受ける。既定の葉がないと直接送信に回り得る。`r2q 500` はクラスが1巡に送れる量の計算に使う。200 Mbit/s の葉なら 25,000,000 ÷ 500 = 50,000 バイトが目安。[^tree][^htb]

### 3.3 適用直後の確認

第2.2節の照会を再実行して階層・規則・既定クラスを照合する。**照合順の確認は第2.3節の合格条件を満たせば完了する。** 別の宛先が混在する場合は第2.4節のように間の規則も確認する。

実際の振り分けも確認する場合は、宛先ごとの通信を区別できる既存の統計を優先する。必要に応じて次の照会で通信前後の差を取る。

```sh
printf '%s\n' '【起動後の経過秒数（第1欄）】' &&
cat /proc/uptime &&
printf '%s\n' '【各クラスの累積送信量 Sent】' &&
/sbin/tc -s class show dev veth0
```

.42 で `1:10`、.43 で `1:20`、範囲外で `1:30` の `Sent` が主に増えることを確認する。親も増えるので加算しない。ARP などで既定クラスが同時に少し増える場合がある。複数の通信が混ざる場合や累積値が1回しかない場合、特定の宛先の分類は断定できない。

**複数の規則が同じ葉を指す場合、葉の `Sent` だけでは一致した規則を特定できない。** 統計付きの表示がある場合は、通常の終端規則の `flowid` 行にある `rule hit`（評価）と `success`（一致）の増分を区別する。評価されても不一致なら次へ進む。規則別統計がないときは、表示順の確認と一致実績の確認を分けて記録する。[^node]

## 4. rc.local に直接書いて恒久化する

### 4.1 書き込む場所と範囲

OL6 では `/etc/rc.local` に初期化処理を追加できる。確認した RPM では `/etc/rc.local` と `/etc/rc3.d/S99local` は両方とも `/etc/rc.d/rc.local` を指していた。ランレベル3で `/etc/rc.d/rc` が実行可能な `S99local` を呼ぶ。リンク先を二重に編集しない。[^rc][^ol69]

第2.2節末の承認と管理権限を確認し、中止条件に該当する場合は編集しない。

作業者が変更前の内容・所有者・モード・必要なセキュリティ属性を既存の変更管理手順で保全する。第2.1節でリンク先が一致し、起動時にデバイスとモジュールが準備済みになることを確認できた場合に、既存のファイルを編集する。別のコマンドファイルは作らない。


```sh
printf '%s\n' '【起動時の設定を直接編集】' &&
vi /etc/rc.d/rc.local
```

- **既存の /24 がある場合**　起動設定側にも専用の葉があるか確認する。作成済みの qdisc・クラス・/24 は残し、その作成に成功した後で次の2行を実行するように組み込む。既存の `exit` より前に置く。
- **一から新設する場合**　第3.2節のブロック全体を1回だけ書く。下の2行は含まれているため、重ねて追加しない。既存のシェバンや他の初期化処理は維持する。


```sh
printf '%s\n' '【/32 を order 100 で 1:10 に分類】' &&
/sbin/tc filter add dev veth0 parent 1: protocol ip prio 1 u32 order 100 match ip dst 192.0.2.42/32 flowid 1:10
```

上は単独の追加部分。第3.2節と同じ連結にする場合は、直前の `/24` 行を `&&` で終え、上の `/32` 行の後ろに失敗時の `||` と警告を置く。既存の失敗処理の後ろに無条件でつなぐと、基本設定の失敗時にも例外だけが実行される。第3.2節の完成形と照合する。

### 4.2 保存後と次回起動後の確認

保存後も第2.1節と同じく、起動設定の全行表示が許されなければ以下をまとめて実行しない。閲覧できる既存記録で必要な照合ができなければ、反映を保留する。

```sh
printf '%s\n' '【rc.local の構文検査（正常時は出力なし）】' &&
/bin/bash -n /etc/rc.d/rc.local &&
printf '%s\n' '【編集後の所有者と実行権限】' &&
ls -l /etc/rc.d/rc.local &&
printf '%s\n' '【編集後のファイルの SHA-256】' &&
sha256sum /etc/rc.d/rc.local &&
printf '%s\n' '【保存した起動設定】' &&
cat /etc/rc.d/rc.local &&
printf '%s\n' '【現在のフィルター（ファイル編集だけでは変化しない）】' &&
/sbin/tc filter show dev veth0 parent 1:
```

構文検査はシェルの文法だけを確認する。tc の引数やデバイスの存在までは検査しない。変更前との差分が意図した範囲だけで、実行権限が保たれ、重複行や到達できない行がないことを確認する。構文、差分、所有者、モード、必要なセキュリティ属性に異常があれば反映を止める。他の変更と競合していれば上書きしない。異常があり、他の変更と競合しないことを確認できた場合に限り、承認された手順で保全した内容と属性に戻し、再照合する。

**ファイルの保存だけでは今の分類は変わらない。** 一時適用済みなら再追加しない。未適用なら第3節で該当する手順だけを実行する。

`rc.local` 全体の手動再実行は他の起動処理も動かすので避ける。次の計画再起動後に第2.1節、第4.2節の照会、第2.2節の照会を順に繰り返す。保存時と SHA-256 が一致し、対象の `/32` が1件だけ存在して `/24` より上にあることを第2.3節の条件で確認する。実際の振り分けも確認する場合は、第3.3節で .42 と .43 が別々の葉に入ることを確かめる。再起動前の累積値は引き継がず、起動後の新しい前後差を取る。

ファイルが同じでも規則がなければ、起動リンク、実行ビット、先行行の失敗、デバイス作成の時刻、後から設定を上書きする処理を調べる。標準出力の見出しは実行直前に出るため、成功の証拠にはならない。起動時の表示が必ずログに残るとも限らない。

## 5. 追加した規則を戻す

**撤回時は第4.2節と第3.3節の確認方法を使い、合格条件は変更前の状態に合わせる。** 恒久化済みなら、他の変更との競合がないことを確認し、起動ファイルの該当部分を連結記号と警告も含めて元に戻す。第4.2節で変更前の内容と属性に照らして確認する。ファイルを戻しても現在の規則は残り得る。

現在のカーネルからも外すときは、第2.2節で `parent`、`pref`、表、バケット、完全な `fh`、宛先、`flowid` が一致するか確認する。**次は追加した規則が今も `800::64` のときだけ**使う。すでに消えていれば削除しない。ハンドルを省いて他の規則を巻き込まない。

```sh
printf '%s\n' '【今回の /32 だけを削除】' &&
/sbin/tc filter del dev veth0 parent 1: protocol ip prio 1 handle 800::64 u32 &&
printf '%s\n' '【/24 の残存と /32 の消失】' &&
/sbin/tc filter show dev veth0 parent 1:
```

変更前に対象の `/24` だけがあった例では、現行規則を戻した直後と次回の計画起動後に、第2.2節の照会で `/24` が残り、今回の `/32` がないことを確認する。追加時の「1件」を満たすために再追加しない。設定上は .42 も .43 も `1:20` に戻る。実際の振り分けは第3.3節の方法で確認し、通信が混在した累積値だけなら判断を保留する。

新設全体を撤去する場合は、その root をこの設定だけが所有し、配下の規則と滞留パケットの破棄、帯域制限の解除を許容できる場合に限り、作業者が変更前の管理定義に戻す。`/32` だけを戻す作業で root を削除しない。

## 6. OL6.9 の iproute で実効帯域と再起動を検証する

### 6.1 実測結果

2026-12-22、同じ仮想ディスクで仮想マシンを4回起動した。各回とも電源を落としてから次の起動を行い、起動 ID が変わったことを確認した。**一時追加は消え、直書きした設定は復元され、直書きを戻すと元の分類に戻った。** 表の速度はすべて Mbit/s。

| 起動と操作 | 送信先 | 主に増えた葉 | tc の送信量から算出 | TCP 受信実効速度 |
|---|---|---|---:|---:|
| 1回目・/24 のみ | .42 | `1:20` | 295.5 | 285.1 |
| /32 を一時追加 | .42 | `1:10` | 197.9 | 190.3 |
| 追加中の対照 | .43 | `1:20` | 295.7 | 284.8 |
| /32 だけ削除 | .42 | `1:20` | 296.8 | 285.2 |
| 2回目・一時再追加は消失 | .42 | `1:20` | 295.1 | 285.3 |
| 3回目・直書きから復元、3試行 | .42 | `1:10` | 197.9～198.9 | 190.5～191.1 |
| 復元後の対照 | .43 | `1:20` | 294.5 | 283.5 |
| 復元後の範囲外 | 198.51.100.2 | `1:30` | 484.5 | 466.8 |
| 4回目・起動設定を元に戻した後 | .42 | `1:20` | 292.1 | 282.6 |

1回目は削除試験後に `/32` をもう一度追加し、存在を確認してから電源を切った。2回目は `/24` だけで起動し、計測後に第3.2節の設定を `rc.local` に保存した。編集直後にはまだ `/32` はなかった。3回目は手動追加なしで `order 100` が先頭に現れた。測定後に保存内容を元に戻し、4回目の起動で消失を確認した。

### 6.2 何を測ったか

送信側の `veth0` と別ネットワーク名前空間の受信側を仮想 Ethernet で接続し、宛先を1つずつ切り替えた。各試行で TCP 接続を1本作り、待ち時間を入れずに連続送信した。復元後の .42 は各8秒を3回、ほかは各5～6秒を1回ずつ測った。

- **送信側**　葉の `Sent` 増加バイト数 × 8 ÷ 経過秒数 ÷ 1,000,000。測定前後に `/proc/uptime` の第1欄を読み、接続や照会も含む区間で概算した。復元後の初回は 200,910,090 バイト × 8 ÷ 8.12 秒 ÷ 1,000,000で約197.9 Mbit/s。
- **受信側**　最初の約1秒を除き、アプリが受け取った TCP データのバイト数を単調時計の経過時間で割った。復元後の初回は 168,500,616 バイト × 8 ÷ 7.058801 秒 ÷ 1,000,000 で約191.0 Mbit/s。

HTB が数えるパケットとアプリが読むデータでは、ヘッダーの扱いも測定区間も異なる。差をそのままパケット損失と解釈しない。単独送信時は親に余裕があり、`1:20` は `rate 200mbit` を超えて `ceil 300mbit` に近づいた。専用の `1:10` は `rate` と `ceil` が共に 200 Mbit/s で、余剰があっても同じようには伸びなかった。

### 6.3 対象版、起動経路、限界

Oracle Linux 6 Update 9 の公開配布物と UEK の署名を Oracle 公開鍵で確認した。QEMU 7.2.22、x86_64、外部 NIC なしの最小ゲストを使用した。[^ol69][^rpm6][^key]

| 項目 | 検証した版・条件 |
|---|---|
| カーネル | `4.1.12-94.8.4.el6uek.x86_64` と同じ RPM の HTB・u32・veth |
| ip と tc | `iproute-2.6.32-54.0.1.el6.x86_64`、両方とも `iproute2-ss091226` |
| 起動 | `upstart-0.6.5-16.el6`、`initscripts-9.03.58-1.0.1.el6`、ランレベル3 |
| 起動設定 | 永続ディスク上の `/etc/rc.d/rc.local`。保存後と次回起動時の SHA-256 を照合 |

試験では初期 RAM ディスクでデバイスとモジュールを事前に準備し、`rc.sysinit` は試験用の最小処理に置き換えた。以降は配布版の Upstart、`rcS.conf`、`rc.conf`、`/etc/rc.d/rc`、`S99local` を経由した。起動後の測定には専用の試験処理を用いた。帯域設定は `rc.local` 内で完結する。

通常インストールの全起動処理、物理 NIC の準備タイミング、並行通信時の配分、長時間の性能や特定システムでの動作は未確認。起動時にデバイスがまだ存在しない場合や、後続処理で再作成される場合は同じ結果を保証できない。

旧版の解釈は OL6.9 のソース RPM に含まれる `tc/f_u32.c`、`tc/tc_filter.c`、`tc/tc_util.c` と実行結果を照合した。カーネル側の参照リンクは比較用の UEK 公開コミットで、対象の OL6 ソース RPM 内の `cls_api.c`、`cls_u32.c`、`sch_api.c`、`sch_htb.c` と各ファイルが一致した。[^olsrc][^ueksrc]

**別試験で確認したのは分類だけ。** 帯域と起動の結果には含めない。主試験を追試する場合は上表の条件を使う。次の2版は、分類の比較を再現する場合に限って参照する。

前回の別試験では iproute2 6.1.0 と UEK 2版（上記と `4.1.12-124.42.4.el7uek.x86_64`）を使用した。同一バケットの `/24` が 2048 のとき、`/32` が 3000 なら `/24` 側、100 なら専用の葉に入った。この比較は分類のみで、上表の帯域と起動試験は OL6 用の版だけで行った。[^rpm7]

## 7. QEMU で表示順と実際の照合順を比較する

### 7.1 初回16試行で個別ホストとネットワークを比較する

**4構成すべてで、両規則に一致する .42 は上に表示された規則で決まり、下の規則の評価回数は増えなかった。** 登録順だけを逆にしても結果は変わらなかった。

2026-12-23、第6.3節と同じ UEK `4.1.12-94.8.4.el6uek.x86_64` と OL6.9 の `iproute-2.6.32-54.0.1.el6.x86_64`（`iproute2-ss091226`）を使用した。外部 NIC と永続ディスクを持たない QEMU 7.2.22 の最小ゲストで、送信側の veth0 と別のネットワーク名前空間の受信側を接続した。各構成で HTB を作り直し、`parent 1:`、`protocol ip pref 1`、`ht 800 bkt 0`、`/24` の `order 2048` を固定した。

| 登録した順 | /32 の order | 送信前の表示順 | .42 の送信先クラス | .43 の送信先クラス |
|---|---:|---|---|---|
| /24 → /32 | 100 | /32 → /24 | 1:10 | 1:20 |
| /24 → /32 | 3000 | /24 → /32 | 1:20 | 1:20 |
| /32 → /24 | 100 | /32 → /24 | 1:10 | 1:20 |
| /32 → /24 | 3000 | /24 → /32 | 1:20 | 1:20 |

まず `tc filter show` で表示順を記録し、検証用に .42 と .43 へ別々に UDP を各3パケット送った。各送信の前後で `tc -s -d filter show` の規則ごとの `rule hit`（評価回数）と `success`（終端規則への一致回数）、`tc -s class show` の葉ごとの `Sent` のパケット数を比較した。次の値は1試行当たりの増分。[^node]

| 表示順と宛先 | 上の規則の評価／一致 | 下の規則の評価／一致 | 1:10／1:20 の送信数 |
|---|---:|---:|---:|
| /32 → /24、.42 | 3／3 | 0／0 | 3／0 |
| /32 → /24、.43 | 3／0 | 3／3 | 0／3 |
| /24 → /32、.42 または .43 | 3／3 | 0／0 | 0／3 |

.43 は `/32` に一致しない対照。上の規則で評価だけが増え、下で一致する場合も確認できた。ゲストを2回起動し、各回4構成×2宛先、計16試行で予想と一致した。受信側では計48パケットを確認した。実効帯域は測定していない。

この UEK では一覧を返す `u32_walk()` とパケットを調べる `u32_classify()` が、同じバケットの先頭から同じ順に規則をたどる。[^node]

### 7.2 追加84試行で別ネットワークと共有葉を確認する

2026-12-23、第7.1節と同じ版の最小ゲストで、第2.4節の A、A′、B を使った。初回16試行とは別に、M1～M12 をゲストの2回の起動で繰り返し、M13～M14 も別の2回の起動で繰り返した。合計4起動、14構成 × 3宛先 × 2回で84試行。各構成で HTB を作り直し、送信前の表示を記録した。追加試験は親を 500 Mbit/s、各葉の `rate` と `ceil` をともに 100 Mbit/s とした。第3節の帯域設定とは異なる。1試行で1宛先に UDP を3パケット送り、規則ごとの評価・一致と葉ごとの送信数を前後差で確認した。受信は計252パケットだった。

**全84試行で、表示順に上から調べて最初に一致した規則が指す葉だけで送信数が増えた。** M1～M6 は同じ `pref 1`、`ht 800 bkt 0` で A の `order` を 2048 に固定した。次の表は 192.0.2.42 の結果。192.0.2.43 は全6通りで A、198.51.100.42 は全6通りで B に一致した。

| 試験 | 表示順 | A′ の order | B の order | 192.0.2.42 の一致先 |
|---|---|---:|---:|---|
| M1 | A′ → B → A | 100 | 1000 | A′ → 1:10 |
| M2 | B → A′ → A | 100 | 50 | A′ → 1:10 |
| M3 | A′ → A → B | 100 | 3000 | A′ → 1:10 |
| M4 | A → B → A′ | 3000 | 2500 | A → 1:20 |
| M5 | B → A → A′ | 3000 | 50 | A → 1:20 |
| M6 | A → A′ → B | 3000 | 3500 | A → 1:20 |

M7～M9 では M1 から規則の登録順、葉の作成順、予備の葉の有無を一つずつ変えた。規則の表示順も振り分け先も変わらなかった。M1～M9 で B が選ぶ葉は `1:40`。次の M10～M14 は、M1 の A′ → B → A の並びを基に条件を変えた。

| 試験 | 変更した条件 | 確認できたこと |
|---|---|---|
| M10 | A と B が葉 1:20 を共有 | 192.0.2.43 は A、198.51.100.42 は B に一致した。どちらも 1:20 の送信数が増えた |
| M11 | A′ と A が葉 1:20 を共有 | 192.0.2.42 は A′、192.0.2.43 は A に一致した。同じ葉の統計だけでは両者を区別できない |
| M12 | B は pref 1・order 3500、A′ と A は pref 2・order 100 と 2048 | B → A′ → A の順。B は ht 801、ほかは ht 800。異なる pref の order をまとめて並べ替えると誤る |
| M13・M14 | B の葉を 1:11 とし、M14 は M13 と逆順で葉を作成 | クラスの表示は先頭から 1:11 → 1:1 → 1:10 と 1:11 → 1:10 → 1:1。規則はどちらも A′ → B → A |

第2.4節の M13 では、別ネットワークの B も途中で評価された。次の数値は1試行ごとの `rule hit` と `success` の増分。192.0.2.43 では B が3回評価され、1回も一致せず A に進んだ。

| 送信先 | A′ 評価／一致 | B 評価／一致 | A 評価／一致 | 送信数が3増えた葉 |
|---|---:|---:|---:|---|
| 192.0.2.42 | 3／3 | 0／0 | 0／0 | 1:10 |
| 192.0.2.43 | 3／0 | 3／0 | 3／3 | 1:20 |
| 198.51.100.42 | 3／0 | 3／3 | 0／0 | 1:11 |

第7節の両試験は分類の確認に限る。第6節の実効帯域は別の構成で測った値であり、ここでの速度は未測定。M12 は異なる `pref` の比較で、`link` で別表へ移る場合や複数バケットを選び分ける場合、再分類、物理 NIC、業務実機への適用は未検証。

[^u32]: [tc-u32(8) ｜ HANDLE・order・EXAMPLES](https://man7.org/linux/man-pages/man8/tc-u32.8.html)
[^htb]: [tc-htb(8) ｜ CLASSIFICATION・QDISC・CLASSES](https://man7.org/linux/man-pages/man8/tc-htb.8.html)
[^tc]: [tc(8) ｜ PARAMETERS・TC COMMANDS](https://man7.org/linux/man-pages/man8/tc.8.html)
[^pref]: [Oracle UEK v4.1.12-124.42.4 ｜ cls_api.c の優先度と自動採番](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_api.c#L158-L226)
[^walk]: [Oracle UEK ｜ sch_api.c の tc_classify_compat](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_api.c#L1820-L1842)
[^node]: [Oracle UEK ｜ cls_u32.c の u32_walk・u32_classify・gen_new_kid・ノード挿入](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/cls_u32.c)
[^tree]: [Oracle UEK ｜ sch_htb.c の htb_classify](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_htb.c#L206-L267)
[^classes]: [Oracle UEK ｜ sch_htb.c の htb_walk とクラスの列挙](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_htb.c#L1559-L1581)
[^buckets]: [Oracle UEK ｜ sch_api.c のクラス表への登録と拡張](https://github.com/oracle/linux-uek/blob/410cb03b4231163e79069df54459e98a71b3585c/net/sched/sch_api.c#L651-L717)
[^rc]: [Oracle Linux 6 ｜ About Service Scripts](https://docs.oracle.com/en/operating-systems/oracle-linux/6/admin/ol_svcscripts.html)
[^rpm6]: [Oracle Linux 6 UEKR4 Archive ｜ x86_64](https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index.html)
[^rpm7]: [Oracle Linux 7 UEKR4 Archive ｜ x86_64](https://yum.oracle.com/repo/OracleLinux/OL7/UEKR4/archive/x86_64/index.html)
[^key]: [Oracle ｜ Release GPG Signing Keys](https://linux.oracle.com/security/gpg/)
[^ol69]: [Oracle Linux 6 Update 9 ｜ iproute・initscripts・upstart の配布一覧](https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html)
[^olsrc]: [Oracle Linux 6 Update 9 ｜ iproute-2.6.32-54.0.1.el6.src.rpm の掲載先](https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index_src.html)
[^ueksrc]: [Oracle UEK Release 4 Archive ｜ kernel-uek-4.1.12-94.8.4.el6uek.src.rpm の掲載先](https://yum.oracle.com/repo/OracleLinux/OL6/UEKR4/archive/x86_64/index_src.html)
