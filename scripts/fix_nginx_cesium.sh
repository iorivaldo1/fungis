#!/usr/bin/env bash
# 修复 /cesium 被构建产物目录 cesium/ 抢走导致的 403
#
# 背景：location / { try_files $uri $uri/ /index.html; } 里的 $uri/ 会先命中磁盘上的
#       cesium/ 目录，nginx 直接 301 到 /cesium/，该目录没有 index 文件 → 403，
#       前端路由 /cesium -> /cesium/location 永远拿不到请求。
#
# 做法：在主站 server 块里加两条精确匹配 location（优先级高于前缀匹配）：
#       location = /cesium  { rewrite ^ /index.html last; }
#       location = /cesium/ { rewrite ^ /cesium last; }
#
# 用法（在服务器上，root 执行）：
#   bash fix_nginx_cesium.sh              # 只预演：定位配置、打印将要插入的内容
#   bash fix_nginx_cesium.sh --apply      # 备份 → 插入 → nginx -t → reload → 自检
#   bash fix_nginx_cesium.sh --rollback   # 还原到最近一次备份并 reload
#
# 可选环境变量：
#   NGINX_CONF=/etc/nginx/nginx.conf      # 手工指定配置文件
#   SITE_HOST=www.fungis.site             # 自检用的域名
set -euo pipefail

SITE_HOST="${SITE_HOST:-www.fungis.site}"
LASTBAK=/var/tmp/fungis-cesium.lastbak
MODE="${1:-}"

log()  { printf '%s\n' "$*"; }
die()  { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

# 返回 HTTP 状态码；完全连不上时统一为 000
tcheck() {
  local c
  c="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://$SITE_HOST$1" 2>/dev/null)" || c=000
  [ -n "$c" ] || c=000
  printf '%s' "$c"
}

[ "$(id -u)" -eq 0 ] || die "需要 root 权限（读写 /etc/nginx、执行 nginx -s reload）"
command -v nginx >/dev/null 2>&1 || die "找不到 nginx 命令"
command -v awk   >/dev/null 2>&1 || die "找不到 awk"

# ---------------------------------------------------------------------------
# 1. 找到主站配置文件：优先含 server_name ... fungis.site 的那个
# ---------------------------------------------------------------------------
find_conf() {
  local c
  for c in \
    "${NGINX_CONF:-}" \
    /etc/nginx/nginx.conf \
    /etc/nginx/sites-enabled/* \
    /etc/nginx/conf.d/*.conf \
    /etc/nginx/sites-available/*
  do
    [ -n "$c" ] && [ -f "$c" ] || continue
    if grep -Eq '^[[:space:]]*server_name[[:space:]]+.*www\.fungis\.site' "$c"; then
      printf '%s\n' "$c"
      return 0
    fi
  done
  return 1
}

CONF="$(find_conf)" || die "在 /etc/nginx 下没找到含 'server_name ... www.fungis.site' 的配置，请用 NGINX_CONF=... 指定"
log "配置文件: $CONF"

# ---------------------------------------------------------------------------
# 2. --rollback：还原最近一次备份
# ---------------------------------------------------------------------------
if [ "$MODE" = "--rollback" ]; then
  [ -f "$LASTBAK" ] || die "没有找到备份记录 $LASTBAK"
  BAK="$(cat "$LASTBAK")"
  [ -f "$BAK" ] || die "备份文件不存在: $BAK"
  cp -a "$BAK" "$CONF"
  nginx -t || die "还原后 nginx -t 仍失败，请人工检查 $CONF"
  nginx -s reload
  log "已还原: $BAK -> $CONF 并 reload"
  exit 0
fi

# ---------------------------------------------------------------------------
# 3. 幂等检查
# ---------------------------------------------------------------------------
if grep -Eq '^[[:space:]]*location[[:space:]]*=[[:space:]]*/cesium\b' "$CONF"; then
  log "已存在 location = /cesium，无需修改（当前 /cesium 状态码: $(tcheck /cesium)）"
  exit 0
fi

# ---------------------------------------------------------------------------
# 4. 生成补丁：插到主站 server 块里第一个 location / { 之前，沿用它的缩进
# ---------------------------------------------------------------------------
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cat >"$TMP/patch.txt" <<'PATCH'
# /cesium 与构建产物目录 cesium/ 同名：下面的 $uri/ 会先命中目录并 301 到 /cesium/，
# 再因无 index 而 403，SPA 拿不到请求。精确匹配优先于前缀，且不影响 /cesium/Cesium.js。
location = /cesium  { rewrite ^ /index.html last; }
location = /cesium/ { rewrite ^ /cesium last; }
PATCH

cat >"$TMP/insert.awk" <<'AWK'
FNR == NR { patch = patch $0 "\n"; next }        # 第一个文件是补丁
{
  if (!done) {
    if ($0 ~ /^[[:space:]]*server_name[[:space:]]+.*www\.fungis\.site/) anchor = 1
    if (anchor && $0 ~ /^[[:space:]]*location[[:space:]]+\/[[:space:]]*\{/) {
      match($0, /^[[:space:]]*/)
      ind = substr($0, 1, RLENGTH)
      n = split(patch, P, "\n")
      for (i = 1; i <= n; i++) if (P[i] != "") print ind P[i]
      done = 1
    }
  }
  print
}
END { if (!done) exit 9 }
AWK

awk -f "$TMP/insert.awk" "$TMP/patch.txt" "$CONF" >"$TMP/new.conf" \
  || die "没能在 $CONF 里定位到主站 server 块的 'location / {'，请人工插入（补丁见脚本内 PATCH 段）"

log "--- 变更预览（diff -u）---"
diff -u "$CONF" "$TMP/new.conf" || true
log "--------------------------"

if [ "$MODE" != "--apply" ]; then
  log "预演结束，未改动任何文件。确认无误后执行: bash $0 --apply"
  exit 0
fi

# ---------------------------------------------------------------------------
# 5. 备份 → 落盘 → nginx -t（失败自动还原）→ reload
# ---------------------------------------------------------------------------
BAK="$CONF.bak.$(date +%Y%m%d%H%M%S)"
cp -a "$CONF" "$BAK"
printf '%s\n' "$BAK" >"$LASTBAK"
log "已备份: $BAK"

cp "$TMP/new.conf" "$CONF"
if ! nginx -t; then
  cp -a "$BAK" "$CONF"
  die "nginx -t 未通过，已自动还原为改动前配置（未 reload）"
fi

nginx -s reload
log "已 reload"

# ---------------------------------------------------------------------------
# 6. 自检：/cesium 应 200 且不再是 403；真实文件 /cesium/Cesium.js 仍应 200
# ---------------------------------------------------------------------------
code_route="$(tcheck /cesium)"
code_slash="$(tcheck /cesium/)"
code_asset="$(tcheck /cesium/Cesium.js)"
log "自检: /cesium=$code_route  /cesium/=$code_slash  /cesium/Cesium.js=$code_asset"

if [ "$code_route" = "000" ]; then
  log "WARN: 本机 curl 访问不到 $SITE_HOST（可能无出网），请从外部浏览器验证 /cesium"
  exit 0
fi

if [ "$code_route" != "200" ] || [ "$code_asset" != "200" ]; then
  cp -a "$BAK" "$CONF"
  nginx -t && nginx -s reload
  die "自检未通过（期望 200/200），已自动回滚并 reload。手工回滚命令: bash $0 --rollback"
fi

log "完成：/cesium 已由 SPA 接管，/cesium/Cesium.js 仍正常返回"
log "如需回滚: bash $0 --rollback"
