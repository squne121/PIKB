---
type: Playbook
title: Linux カーネルのビット幅と XFS の利用状況を調べる
description: 実機、sos report、製品別の診断資料から稼働カーネルと対象パスの情報を照合する。
tags:
- linux
- xfs
- security
status: stable
sources:
- id: kernel
  resource: https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/kernel.py
- id: filesys
  resource: https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/filesys.py
- id: redhat
  resource: https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/generating_sos_reports_for_technical_support/generating-an-sos-report-for-technical-support_generating-sos-reports-for-technical-support
- id: linux
  resource: https://lists.openwall.net/linux-cve-announce/2026/12/16/274
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T11:23:13Z'
x-pikb-id: PIKB-SEC-0001
x-pikb-target: Linux / RPM 系 / XFS / sos report
x-pikb-checked: '2026-12-20'
x-pikb-evidence: document
---
# Linux カーネルのビット幅と XFS の利用状況を調べる

**稼働中のカーネル、修正の有無、対象パスのファイルシステムを別々に確認する。** 例として [CVE-2026-146172](../reference/cve-2026-146172.md) を扱う。32ビット互換処理や固定幅の整数に起因する別の問題には、この判定を流用しない。[^linux]

資料確認日 2026年12月20日。以下は照会手順であり、実機での採取結果ではない。

## 1. 実機で稼働版とビット幅を確認する

対象ホストの通常のシェルで一行ずつ照会する。設定変更、再起動、ファイルの書き込み試験は行わない。起動ファイルが見えないコンテナや、コマンドを利用できない専用機ではこの手順を中断する。

```sh
uname -r
uname -m
grep -E '^(CONFIG_64BIT|CONFIG_X86_64|CONFIG_X86_32|CONFIG_XFS_FS)=' "/boot/config-$(uname -r)"
rpm -qf "/boot/vmlinuz-$(uname -r)"
```

| 観測 | 読み方 |
|---|---|
| x86_64 と CONFIG_64BIT=y が一致 | 64ビットカーネル。今回のビット幅条件から外れる |
| i686 などと CONFIG_X86_32=y が一致 | 32ビットとして配布元の影響版と修正情報を調べる |
| 設定がない、記録が食い違う | 保留。対応する配布パッケージ、別の起動記録で補う |
| CONFIG_XFS_FS=m または y | XFS を利用できる設定。対象パスが XFS かは別途確認 |

インストール済みの最新 RPM が起動中とは限らない。上記の所有パッケージ、配布元の修正情報、適用中のライブパッチを照合する。ユーザー空間のビット幅や CPU の対応機能だけでは決めない。

## 2. 対象パスのファイルシステムを確認する

既存のローカルパスを指定する。下記のルートディレクトリは例。別のマウント上のデータなら、そのデータのパスに置き換える。パスの参照が自動マウントを起こす環境では既存のマウント記録を先に使う。

```sh
findmnt -T / -n -o TARGET,FSTYPE
```

FSTYPE が xfs なら、このパスで報告経路を検討する。他の形式なら当該パスで XFS の条件は確認できない。古い版でオプションが使えない場合は /proc/self/mountinfo で、対象パスを含む最も深いマウントと区切り記号の後の形式を読む。マウント名前空間の違いに注意する。

## 3. 既存の sos report を調べる

採取時点の状態を示す診断資料を使う。対象ホストと採取日時を確認し、更新や再起動後の現状と混同しない。アーカイブの内容や実際の値を外部へ転送しない。[^redhat]

許可された場所で展開済みのレポートのルートに移動し、ファイル名の候補を調べる。次の例はファイルの中身やリンク先を実行しない。

```sh
find . \( -type f -o -type l \) \( -name 'uname*' -o -name 'config-*' -o -name 'mount*' -o -name 'findmnt*' -o -name 'installed-rpms*' \) -print
```

| 探す記録の例 | 読み取る内容 |
|---|---|
| uname、sos_commands/kernel/uname* | uname -a のリリース、アーキテクチャ。先頭のホスト名は転記不要 |
| boot/config-* | uname と同じリリースの CONFIG_64BIT、CONFIG_X86_32、CONFIG_XFS_FS |
| installed-rpms* | 該当版の配布パッケージ。複数の版があっても稼働版を優先 |
| mount、proc/mounts、proc/self/mountinfo、sos_commands/filesys/ 配下 | 対象のマウントポイント、ファイルシステムの種別 |

sos の kernel と filesys プラグインの実装を参照した。収集される項目は版、設定、権限、プラグインの選択で変わる。リンクは展開先の通常ファイルを指すことを確認し、欠落だけで非該当と判断しない。[^kernel][^filesys]

## 4. 製品別の診断アーカイブを調べる

収集一覧で採取日時とノードの役割を確認し、OS 情報、稼働版、起動設定、マウント一覧の順に探す。ファームウェア版、管理画面の CPU 情報、別ノードの uname だけでは代用できない。必要な記録がない場合は、製品の公開アドバイザリやサポートされた照会手段で不足を補う。

## 5. 判定を残す

判定時点、確認した条件、根拠、不足情報、次の確認を記録する。脆弱なコードが含まれるか、該当処理に到達できるか、実際に異常が起きたかを分ける。情報不足は「未確認」とする。

[^kernel]: [sos の kernel プラグイン](https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/kernel.py)
[^filesys]: [sos の filesys プラグイン](https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/filesys.py)
[^redhat]: [Red Hat の sos report 収集ガイド](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/generating_sos_reports_for_technical_support/generating-an-sos-report-for-technical-support_generating-sos-reports-for-technical-support)
[^linux]: [Linux カーネル CVE チームの公表資料](https://lists.openwall.net/linux-cve-announce/2026/12/16/274)
