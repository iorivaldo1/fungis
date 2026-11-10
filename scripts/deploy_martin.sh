#!/usr/bin/env bash
# ============================================================
# Martin 矢量瓦片服务部署脚本（toomap.mbtiles → /tiles_mb/）
#
# 使用（服务器上以 root 执行）：
#   bash deploy_martin.sh
#
# 前置：toomap.mbtiles 已上传
#   scp D:/TOOMAP_DATA/MBTiles/toomap.mbtiles root@<host>:/opt/data/
# ============================================================
set -euo pipefail

MBTILES=${MBTILES:-/opt/data/toomap.mbtiles}
BIN=${BIN:-/usr/local/bin/martin}
LISTEN=${LISTEN:-127.0.0.1:3000}
PREFIX=${PREFIX:-/tiles_mb}
UNIT=/etc/systemd/system/martin.service

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m[FAIL] %s\033[0m\n' "$*" >&2; exit 1; }

# ---------- 1. 前置检查 ----------
say "1/6 检查 mbtiles"
[[ -f "$MBTILES" ]] || die "找不到 $MBTILES，先上传 mbtiles"
echo "   $MBTILES  ($(du -h "$MBTILES" | cut -f1))"

# ---------- 2. 安装 martin ----------
say "2/6 安装 martin"
if [[ -x "$BIN" ]]; then
  echo "   已存在：$($BIN --version 2>/dev/null || echo unknown)"
else
  command -v curl >/dev/null || die "缺少 curl"
  ARCH=$(uname -m)
  [[ "$ARCH" == "x86_64" ]] || die "本脚本只适配 x86_64，当前 $ARCH"
  echo "   拉取 GitHub 最新 musl 静态包"
  API=https://api.github.com/repos/maplibre/martin/releases/latest
  URL=$(curl -fsSL "$API" | grep -oE 'https://[^"]*x86_64-unknown-linux-musl\.tar\.gz' | head -1 || true)
  [[ -n "$URL" ]] || die "解析不到下载地址；请手动下载 x86_64-unknown-linux-musl 包并 install -m755 到 $BIN"
  echo "   $URL"
  TMP=$(mktemp -d)
  curl -fsSL "$URL" -o "$TMP/martin.tar.gz"
  tar -xzf "$TMP/martin.tar.gz" -C "$TMP"
  install -m 755 "$TMP/martin" "$BIN"
  rm -rf "$TMP"
  echo "   已安装：$($BIN --version)"
fi

# ---------- 3. 校验参数 ----------
say "3/6 校验 --route-prefix 支持"
$BIN --help 2>&1 | grep -q -- '--route-prefix' \
  || die "当前 martin 版本不支持 --route-prefix，请升级到 0.13+"
echo "   OK"

# ---------- 4. systemd ----------
say "4/6 写入 systemd unit"
id -u www-data >/dev/null 2>&1 || die "系统没有 www-data 用户"
chown www-data:www-data "$MBTILES"
chmod 644 "$MBTILES"   # Martin 以只读方式打开 mbtiles，不需要目录写权限

cat > "$UNIT" <<EOF
[Unit]
Description=Martin vector tile server (toomap)
Documentation=https://maplibre.org/martin/
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=www-data
Group=www-data
ExecStart=$BIN $MBTILES --listen $LISTEN --route-prefix $PREFIX
Restart=always
RestartSec=3
LimitNOFILE=65535
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable martin >/dev/null 2>&1
systemctl restart martin
sleep 2

# ---------- 5. 健康检查 ----------
say "5/6 健康检查"
systemctl is-active --quiet martin || { journalctl -u martin -n 30 --no-pager; die "martin 未启动"; }
echo "   service: active"

CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://$LISTEN$PREFIX/toomap/12/3231/1653.pbf")
echo "   瓦片探测: HTTP $CODE"
if [[ "$CODE" != "200" && "$CODE" != "204" ]]; then
  journalctl -u martin -n 30 --no-pager
  die "瓦片接口异常（source id 可能不是 toomap，用 curl http://$LISTEN$PREFIX 查看）"
fi

# ---------- 6. 收尾 ----------
say "6/6 完成"
cat <<NEXT
martin 已监听 $LISTEN，路由前缀 $PREFIX

还需要两步（脚本不代做）：
  1) 部署 nginx：项目内 nginx.conf 已含 /tiles_mb/ 与 /toomap_fonts/ 两段
       nginx -t && systemctl reload nginx
  2) 上传字体（约 33MB，本地 D:\\TOOMAP_DATA\\fonts）
       tar -czf toomap_fonts.tar.gz -C "D:/TOOMAP_DATA/fonts" "Noto Sans Regular"
       scp toomap_fonts.tar.gz root@<host>:/tmp/
       mkdir -p /opt/data/toomap_fonts
       tar -xzf /tmp/toomap_fonts.tar.gz -C /opt/data/toomap_fonts
       chown -R www-data:www-data /opt/data/toomap_fonts
       find /opt/data/toomap_fonts -name '*.pbf' | wc -l    # 应为 256

验证：
  curl -o /dev/null -w '%{http_code} %{content_type}\\n' 'https://www.fungis.site/tiles_mb/toomap/12/3231/1653.pbf'
  curl -o /dev/null -w '%{http_code} %{size_download}\\n' 'https://www.fungis.site/toomap_fonts/Noto%20Sans%20Regular/0-255.pbf'

判断标准：
  瓦片  Content-Type 为 application/x-protobuf（或 octet-stream），大小几百字节~几KB
  字体  200 且 size_download 非 4928（4928 = index.html，被 SPA 兜底了）
NEXT
