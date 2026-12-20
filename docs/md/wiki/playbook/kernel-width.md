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
- id: ol6
  resource: https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html
- id: ol7
  resource: https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html
generated:
  by: tool:pikb-r1-ai
  at: '2026-12-20T11:48:07Z'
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

採取した時点と、確認したい時点の再起動・カーネル更新の有無を確認する。以下は展開済みレポートのルートでの探索例。診断情報を外部に送らない。[^redhat]

```sh
find . \( -type f -o -type l \) \( -name 'uname*' -o -name 'config-*' -o -name 'mount*' -o -name 'findmnt*' -o -name 'installed-rpms*' \) -print
```

| 優先順位 | 記録 | 読み方 |
|---|---|---|
| 1 | uname、sos_commands/kernel/uname_-a | 第3フィールドの稼働リリースとアーキテクチャ |
| 2 | installed-rpms、収録されていれば boot/config-* | 同じリリースのビルド情報。別バージョンは混ぜない |
| 3 | mount、sos_commands/filesys/mount_-l、proc/self/mountinfo | 対象パスを含む最も深いマウントの種別 |

収集内容は版によって異なる。新しい実装で採取対象のカーネル設定も、旧版での存在を前提にできない。採取物の外を指すリンクは開かない。[^kernel][^filesys][^ol6][^ol7]

## 4. 記録の残し方

稼働版、アーキテクチャ、対応するパッケージ、マウント種別を同じ採取時点で照合する。設定が欠ける場合は、同じ版の公開パッケージを確認する。資料が矛盾する場合は、実機や別の正式な記録で再確認できるまで保留する。

具体例は [CVE-2026-146172 の調査記事](../reference/cve-2026-146172.md) に掲載。圧縮された SOS の照会、その他の診断資料の探索、結果別の対処を一つの記事で確認できる。

[^kernel]: [sos の kernel プラグイン](https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/kernel.py)
[^filesys]: [sos の filesys プラグイン](https://github.com/sosreport/sos/blob/f3d83fff32d4c1a5012de93b97d73f601efc57c1/sos/report/plugins/filesys.py)
[^redhat]: [Red Hat の sos report 収集ガイド](https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/8/html/generating_sos_reports_for_technical_support/generating-an-sos-report-for-technical-support_generating-sos-reports-for-technical-support)
[^linux]: [Linux カーネル CVE チームの公表資料](https://lists.openwall.net/linux-cve-announce/2026/12/16/274)
[^ol6]: [Oracle Linux 6 の sos 調査に使用した配布一覧](https://yum.oracle.com/repo/OracleLinux/OL6/9/base/x86_64/index.html)
[^ol7]: [Oracle Linux 7 の sos 調査に使用した配布一覧](https://yum.oracle.com/repo/OracleLinux/OL7/9/base/x86_64/index.html)
