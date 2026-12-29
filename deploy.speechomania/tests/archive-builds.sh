#!/bin/sh
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/bucket" "$T/site/releases" "$T/images" "$T/backup"
cp -R "$HERE/scripts" "$T/scripts"
cp -R "$HERE/backup/scripts" "$T/backup/scripts"
printf 'BASE_DOMAIN=example.test\nGHCR_OWNER=me\nDISCORD_WEBHOOK_URL=https://discord.test/hook\nBACKUP_S3_BUCKET=b\nBACKUP_S3_REGION=r\nBACKUP_S3_ENDPOINT=e\nBACKUP_S3_ACCESS_KEY_ID=k\nBACKUP_S3_SECRET_ACCESS_KEY=s\n' > "$T/.env"
ago() { jq -nr --argjson d "$1" 'now - $d * 86400 | todate'; }
image() {
  echo "$(ago "$2") sha256:$1 {\"Pull\":[{\"Repository\":\"ghcr.io/me/speechomania-$3\"}]}" > "$T/images/sha256:$1"
  mkdir -p "$T/site/releases/$1"
}
cat > "$T/bin/docker" <<'SH'
#!/bin/sh
case "$1 ${2:-}" in
  "images "*) ls "$T/images" ;;
  "image inspect") cat "$T/images/$5" ;;
  "save "*) echo "image $2" ;;
  "create "*) echo box ;;
  "cp "*) echo dist > "$3" ;;
  "rmi "*) rm "$T/images/$2" ;;
esac
SH
cat > "$T/bin/zstd" <<'SH'
#!/bin/sh
for a; do last=$a; done
echo packed > "$last"
SH
cat > "$T/bin/aws" <<'SH'
#!/bin/sh
shift
what=$1
shift
path() { echo "$T/bucket/${1#s3://b/}"; }
case "$what" in
  cp) [ ! -e "$T/offline" ] || exit 1; f=$(path "$2"); mkdir -p "$(dirname "$f")"; cp "$1" "$f"; jq -nr 'now | todate' | tr 'TZ' '  ' > "$f.when" ;;
  rm) rm "$(path "$1")" "$(path "$1").when" ;;
  ls)
    p=$(path "$1")
    case "$p" in */) find "$p" -type f 2>/dev/null ;; *) echo "$p" ;; esac | grep -v '\.when$' | while read -r f; do
      [ -f "$f" ] && echo "$(cat "$f.when") $(wc -c < "$f" | tr -d ' ') ${f#"$T/bucket/"}"
    done
    ;;
esac
SH
cat > "$T/bin/curl" <<'SH'
#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in -o) reply=$2 ;; --data-binary) body=${2#@} ;; esac
  shift
done
cat >/dev/null
echo '{"id":"1"}' > "$reply"
jq -r '.content // .embeds[0].title' "$body" >> "$T/said"
printf 200
SH
chmod +x "$T"/bin/*
export T PATH="$T/bin:$PATH" WATCH_STATE="$T/state" SITE_DIR="$T/site" ALERT_STATE_DIR="$T/alerts"
run() { : > "$T/said"; sh "$T/backup/scripts/archive-builds.sh" >/dev/null 2>&1 || true; }
same() { [ "$2" = "$3" ] || { printf 'FAIL %s\n  wanted: %s\n  got: %s\n' "$1" "$2" "$3"; exit 1; }; echo "ok $1"; }
here() { ls "$T/images" | sed 's/sha256://' | paste -sd' ' -; }
kept() { find "$T/bucket" -type f ! -name '*.when' | sed 's/.*-\([a-f0-9]*\)\..*/\1/' | sort | paste -sd' ' -; }

image aaaaaaaaaaaa 40 api
image bbbbbbbbbbbb 30 api
image cccccccccccc 3 api
image dddddddddddd 20 api
image eeeeeeeeeeee 1 app
image ffffffffffff 2 app
echo "$(ago 90) sha256:999999999999 {\"Build\":[]}" > "$T/images/sha256:999999999999"
touch "$T/offline"
run
same 'without the bucket no recent build is lost' '999999999999 cccccccccccc eeeeeeeeeeee ffffffffffff' "$(here)"
same 'and it is told' 'Old build backup failed' "$(cat "$T/said")"
rm "$T/offline"
run
same 'the build before the live one stays for a quick way back' '999999999999 cccccccccccc eeeeeeeeeeee' "$(here)"
same 'every recent build is stored' 'cccccccccccc eeeeeeeeeeee ffffffffffff' "$(kept)"
[ ! -d "$T/site/releases/ffffffffffff" ] && [ -d "$T/site/releases/eeeeeeeeeeee" ]
echo 'ok its unpacked files go too'
run
same 'nothing new says nothing' '' "$(cat "$T/said")"
for f in "$T"/bucket/system/builds/app/*ffffffffffff*.when; do ago 16 | tr 'TZ' '  ' > "$f"; done
run
same 'after 15 days it leaves the bucket' 'cccccccccccc eeeeeeeeeeee' "$(kept)"
image 111111111111 60 api
rm "$T/images/sha256:cccccccccccc"
run
same 'a build that was live for long is stored when it is replaced' '111111111111 cccccccccccc eeeeeeeeeeee' "$(kept)"
