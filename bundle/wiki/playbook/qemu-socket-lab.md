---
type: Playbook
title: QEMU 検証記 旧版の ss で PID が見つからない理由
description: TCP 接続を一つ作り、ss・netstat・lsof の表示を比較。旧書式とコマンドの取り違えを実測で切り分ける。
tags:
- linux
- network
- maintenance
status: stable
sources:
- id: qemu
  resource: https://www.qemu.org/docs/master/system/linuxboot.html
- id: six
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html
- id: seven
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html
- id: ss
  resource: https://man7.org/linux/man-pages/man8/ss.8.html
- id: net
  resource: https://man7.org/linux/man-pages/man8/netstat.8.html
- id: lsof
  resource: https://man7.org/linux/man-pages/man8/lsof.8.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-24T00:38:10Z'
x-pikb-id: PIKB-OPS-0006
x-pikb-target: Oracle Linux 6・7 系の公開 RPM / QEMU 7.2.22 TCG
x-pikb-checked: '2026-12-21'
x-pikb-evidence: mixed
---
# QEMU 検証記 旧版の ss で PID が見つからない理由

**旧版の ss では、PID が表示されていても `pid=` という文字列がないことがある。** さらに、TCP 接続を一つ作っただけで ESTAB が二行になった。同じ VM の中で接続の両端を観測したためだ。

試験日 2026年12月20日。2026年12月24日に保存済みの出力を再確認した。公開 RPM のコマンドを QEMU ゲストで実行し、ゲスト内で開いたループバック接続の表示を比較した。結果が示すのは、この構成での表示形式と行数まで。別のホストの接続や障害の有無は判定できない。

```mermaid
flowchart TD
    A["ゲスト内で TCP 接続を作る"] --> B["両端の状態を見る"]
    A --> C["所有者と FD を見る"]
    B --> D["端点とプロセスを照合する"]
    C --> D
    D --> E["検索で漏れる条件を記す"]
```

## 1. 考え方　検索でゼロ件になる二つの理由

ログに `pid=` がないとき「所有者が取得できなかった」と「別の書式で記録された」はどちらも候補になる。同じ TCP 接続について、別のコマンドでも所有プロセスとファイル記述子（FD）を読めれば、両者を区別できる。[^ss][^lsof]

この試験では起動するカーネルとユーザー空間をセットで変えた。表示の違いをカーネルだけに帰属させない。配布物のソースにある `misc/ss.c` の書式と引数順も照合した。

## 2. 試験条件　最小構成を用意する

QEMU 7.2.22 の TCG で x86_64 の仮想 CPU 1個、メモリ 512 MiB。UEK R4 のカーネルと最小 initramfs を直接起動した。外部 NIC、共有フォルダ、永続ディスクは付けず、通信にはループバックだけを使った。OS 全体の初期状態や製品固有の設定は再現していない。[^qemu]

| 実行ファイルの提供元 | OL6 系の試験 | OL7 系の試験 |
|---|---|---|
| iproute（ss） | 2.6.32-54.0.1.el6 | 4.11.0-30.el7 |
| net-tools（netstat） | 1.60-114.el6 | 2.0-0.25.20131004git.el7 |
| lsof | 4.82-5.el6 | 4.87-6.el7 |
| ps | procps 3.2.8 | procps-ng 3.3.10 |

配布元の署名と収録先を確かめ、必要な共有ライブラリもそろえた。手順は [公開 RPM の調べ方](rpm-research.md) を参照。記載したパッケージは比較対象の例で、同じ OS 系列の全環境に共通する版ではない。[^six][^seven]

## 3. 作業手順　待受と確立済みの接続を同時に作る

1. 隔離したゲストの初期化でループバックを有効化し、試験用に `inet_diag` と `tcp_diag` を明示的にロード。実際の環境の既定ロード状態を確認する試験には使えない。
2. 小さな試験プログラム labpair が `127.0.0.1:18443` だけで待受を開始。同じプロセスから接続し、受け付けたソケットと待受を保持した。送信データは不要。
3. ゲストの管理者権限で次のコマンドを順に実行。`/tools` は試験用の配置先。最後の `p` には起動した labpair の PID が入る。ログの照合後にゲストを終了した。

```sh
/tools/ss -ntp
/tools/netstat -n -p -l
/tools/netstat -antup
/tools/lsof -nP -iTCP
/tools/lsof +c0 -w +L -b -R -i
/tools/ps -p "$p" -o pid,ppid,user,lstart,etime,comm
```

### 3.1 一度失敗した理由

最初の試験では `netstat` と `ps` が `-p` を受け付けなかった。エラーの先頭に BusyBox と表示されていた。初期化用シェルがそちらの実装を選んでいたため、対象の実行ファイルを絶対パスで指定した。

次に OL7 系の `ps` が `libdw.so.1` を読み込めず終了した。依存ライブラリを隔離イメージに追加して再試験した。どちらもカーネルの機能不足を示すエラーではなかった。修正後は各環境で2回ずつ試験に成功した。

## 4. 実測　同じ FD を三つの表示で読む

以下は各環境の2回目の記録。空白を詰め、接続元側の一行を抜粋した。PID と一時ポートは起動ごとに変わり得る。

```text
OL6 系の ss
ESTAB 0 0 127.0.0.1:56422 127.0.0.1:18443 users:(("labpair",56,4))

OL7 系の ss
ESTAB 0 0 127.0.0.1:40286 127.0.0.1:18443 users:(("labpair",pid=78,fd=4))

OL6 系の netstat -antup
tcp 0 0 127.0.0.1:56422 127.0.0.1:18443 ESTABLISHED 56/labpair

OL6 系の lsof -nP -iTCP
labpair 56 root 4u IPv4 6577 0t0 TCP 127.0.0.1:56422->127.0.0.1:18443 (ESTABLISHED)
```

OL6 系の `56,4` は PID 56 と FD 4。`netstat` は PID 56 を、`lsof` は同じ PID と FD 4 を示した。`4u` の u は読み書き用を表す。OL7 系で同じ役割の FD は `fd=4` と表示された。[^lsof]

| 観測方法 | 両ゲストでの結果 | 読み方 |
|---|---|---|
| ss -ntp | ESTAB が2行 | 接続元と受け付け側で IP とポートの組が逆になる |
| netstat -n -p -l | TCP の LISTEN が1行、ESTABLISHED は0行 | `-l` が待受だけを選ぶ。確立済み接続があっても見えない [^net] |
| netstat -antup | LISTEN が1行、ESTABLISHED が2行 | 待受 FD 3、接続元 FD 4、受け付け側 FD 5 を lsof と照合 |
| lsof -nP -iTCP | LISTEN が1行、ESTABLISHED が2行 | 端点を数値で読める |
| lsof の名前解決を許した例 | `localhost:18443` と表示 | IP 文字列だけの検索では漏れる |

## 5. 分析　既存ログの読み方を変える

**所有者を調べるとき**は、まず当時のコマンド、見出し、同じ時刻の端点を探す。次にプロセス名、PID、FD を読む。旧書式への対応が必要なら、`pid=` の有無だけを抽出条件にしない。

**接続を数えるとき**は、行が表す単位を確認する。今回の二行は両端が同じホストにある一つの接続。別ホストとの通信や複数時刻にまたがる記録を一律に2で割ることはできない。

**記録が見つからないとき**は、待受限定、名前解決、採取間隔、権限、別の名前空間を点検する。この試験はソケット表示の比較に限る。実際に採取ツールがどの引数で動いたかは [ExaWatcher の記録と照合する手順](exawatcher-vulnerability.md) で確認する。

[^qemu]: [QEMU ｜ Direct Linux Boot](https://www.qemu.org/docs/master/system/linuxboot.html)
[^six]: [Oracle Linux 6 ｜ 公開配布物の一覧](https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html)
[^seven]: [Oracle Linux 7 ｜ 公開配布物の一覧](https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html)
[^ss]: [ss マニュアル ｜ プロセスの表示](https://man7.org/linux/man-pages/man8/ss.8.html)
[^net]: [netstat マニュアル ｜ 待受と全ソケット](https://man7.org/linux/man-pages/man8/netstat.8.html)
[^lsof]: [lsof マニュアル ｜ FD と名前解決](https://man7.org/linux/man-pages/man8/lsof.8.html)
