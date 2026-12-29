#!/usr/bin/env bash
# ============================================================
# Martin 多源矢量瓦片服务部署脚本（/opt/data/mbtiles/ → toomap + osm_sichuan + smgi_base）
#
# 使用（服务器上以 root 执行）：
#   bash deploy_martin.sh
#
# 前置：已上传 MBTiles 至 /opt/data/mbtiles/
#   scp D:/TOOMAP_DATA/MBTiles/toomap_v7_semantic.mbtiles root@<host>:/opt/data/mbtiles/toomap.mbtiles
#   scp D:/TOOMAP_DATA/MBTiles/osm_sichuan.mbtiles        root@<host>:/opt/data/mbtiles/osm_sichuan.mbtiles
#   scp D:/TOOMAP_DATA/MBTiles/smgi_base.mbtiles          root@<host>:/opt/data/mbtiles/smgi_base.mbtiles
#
# 说明：
#   - Martin 无 --route-prefix，直接挂载目录 /opt/data/mbtiles/
#   - 线上 Nginx 通过正则将：
#       /tiles_vector/{z}/{x}/{y}.pbf      → /toomap/{z}/{x}/{y}
#       /tiles_osm_sichuan/{z}/{x}/{y}.pbf → /osm_sichuan/{z}/{x}/{y}
#       /tiles_base/{z}/{x}/{y}.pbf        → /smgi_base/{z}/{x}/{y}
#   - 剥离 .pbf 后缀并透传 Accept-Encoding: gzip，零 301 / 零双重压缩
# ============================================================
set -euo pipefail

MBTILES_DIR=${MBTILES_DIR:-/opt/data/mbtiles}
BIN=${BIN:-/usr/local/bin/martin}
LISTEN=${LISTEN:-127.0.0.1:3000}
UNIT=/etc/systemd/system/martin.service

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31m[FAIL] %s\033[0m\n' "$*" >&2; exit 1; }

# ---------- 1. 前置检查 ----------
say "1/6 检查 mbtiles 目录"
[[ -d "$MBTILES_DIR" ]] || die "找不到目录 $MBTILES_DIR，请先创建并上传 mbtiles"
[[ -f "$MBTILES_DIR/toomap.mbtiles" ]] || die "找不到 $MBTILES_DIR/toomap.mbtiles"
[[ -f "$MBTILES_DIR/osm_sichuan.mbtiles" ]] || die "找不到 $MBTILES_DIR/osm_sichuan.mbtiles"
[[ -f "$MBTILES_DIR/smgi_base.mbtiles" ]] || die "找不到 $MBTILES_DIR/smgi_base.mbtiles"
ls -lh "$MBTILES_DIR"/*.mbtiles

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

# ---------- 3. 校验监听参数 ----------
say "3/6 校验 --listen-addresses 参数"
if $BIN --help 2>&1 | grep -q -- '--listen-addresses'; then
  LISTEN_FLAG="--listen-addresses"
else
  LISTEN_FLAG="--listen"
fi
echo "   使用参数: $LISTEN_FLAG $LISTEN"

# ---------- 4. systemd ----------
say "4/6 写入 systemd unit"
id -u www-data >/dev/null 2>&1 || die "系统没有 www-data 用户"
chown -R www-data:www-data "$MBTILES_DIR"
chmod 755 "$MBTILES_DIR"
chmod 644 "$MBTILES_DIR"/*.mbtiles

cat > "$UNIT" <<EOF
[Unit]
Description=Martin multi-source vector tile server (toomap, osm_sichuan, smgi_base)
Documentation=https://maplibre.org/martin/
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=www-data
Group=www-data
ExecStart=$BIN $MBTILES_DIR $LISTEN_FLAG $LISTEN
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

CATALOG_CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://$LISTEN/catalog")
echo "   /catalog 探测: HTTP $CATALOG_CODE"
[[ "$CATALOG_CODE" == "200" ]] || { curl -s "http://$LISTEN/catalog" || true; die "/catalog 异常"; }

for probe in "/toomap/15/25858/13452" "/osm_sichuan/14/12929/6726" "/smgi_base/14/12927/6613"; do
  HEADERS=$(curl -sD - -o /dev/null -H 'Accept-Encoding: gzip' "http://$LISTEN$probe" | tr -d '\r')
  CODE=$(printf '%s\n' "$HEADERS" | awk 'NR==1{print $2}')
  ENC=$(printf '%s\n' "$HEADERS" | awk 'tolower($1)=="content-encoding:"{print $2}')
  echo "   瓦片探测 $probe: HTTP $CODE (Content-Encoding: ${ENC:-none})"
  if [[ "$CODE" != "200" && "$CODE" != "204" ]]; then
    journalctl -u martin -n 30 --no-pager
    die "瓦片接口异常: $probe"
  fi
done

# ---------- 6. 收尾 ----------
say "6/6 完成"
cat <<NEXT
martin 已监听 $LISTEN，挂载目录 $MBTILES_DIR

后续步骤：
  1) 部署 nginx（项目内 nginx.conf 已含 /tiles_vector/、/tiles_osm_sichuan/、/tiles_base/ 与 /map_fonts/）：
       nginx -t && systemctl reload nginx
  2) 上传字体（如未上传，约 33MB，本地 D:\\TOOMAP_DATA\\fonts）：
       tar -czf toomap_fonts.tar.gz -C "D:/TOOMAP_DATA/fonts" "Noto Sans Regular"
       scp toomap_fonts.tar.gz root@<host>:/tmp/
       mkdir -p /opt/data/toomap_fonts
       tar -xzf /tmp/toomap_fonts.tar.gz -C /opt/data/toomap_fonts
       chown -R www-data:www-data /opt/data/toomap_fonts
       find /opt/data/toomap_fonts -name '*.pbf' | wc -l    # 应为 256

验证（GET 方式 + gzip 请求头，确认无 301、无重复 CORS、无二次压缩）：
  curl -sD - -o /dev/null -H 'Accept-Encoding: gzip' 'https://www.fungis.site/tiles_vector/15/25858/13452.pbf'
  curl -sD - -o /dev/null -H 'Accept-Encoding: gzip' 'https://www.fungis.site/tiles_osm_sichuan/14/12929/6726.pbf'
  curl -sD - -o /dev/null -H 'Accept-Encoding: gzip' 'https://www.fungis.site/tiles_base/14/12927/6613.pbf'
  curl -o /dev/null -w '%{http_code} %{size_download}\\n' 'https://www.fungis.site/map_fonts/Noto%20Sans%20Regular/0-255.pbf'

判断标准：
  瓦片  HTTP 200（无 301）、Content-Encoding: gzip、仅单个 Access-Control-Allow-Origin: *
  字体  HTTP 200 且 size_download 非 4928（4928 = index.html，被 SPA 兜底了）
NEXT
