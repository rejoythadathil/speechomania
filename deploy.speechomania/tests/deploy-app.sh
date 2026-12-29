#!/bin/sh
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/dist/pictures/sprites" "$T/site" "$T/bucket"
cp -R "$HERE/scripts" "$T/scripts"
sed "s#/var/www/\$APP_FQDN#$T/site#; s#^require_root##; s#mv -T#mv -h#" "$HERE/scripts/deploy-app.sh" > "$T/scripts/deploy-app.sh"
mv --version >/dev/null 2>&1 && sed -i 's#mv -h#mv -T#' "$T/scripts/deploy-app.sh"
printf 'BASE_DOMAIN=example.test\nAPP_FQDN=example.test\nBACKUP_S3_BUCKET=b\nBACKUP_S3_REGION=r\nBACKUP_S3_ENDPOINT=e\nBACKUP_S3_ACCESS_KEY_ID=k\nBACKUP_S3_SECRET_ACCESS_KEY=s\n' > "$T/.env"
echo page > "$T/dist/index.html"
echo lion > "$T/dist/pictures/sprites/lion.webp"
tar -czf "$T/app.tar.gz" -C "$T/dist" .
cat > "$T/bin/aws" <<'SH'
#!/bin/sh
[ ! -e "$T/offline" ] || exit 1
echo "$*" > "$T/said"
mkdir -p "$T/bucket/${4#s3://b/}"
cp -R "$3/." "$T/bucket/${4#s3://b/}"
SH
printf '#!/bin/sh\nexit 0\n' > "$T/bin/xargs"
chmod +x "$T"/bin/*
export T PATH="$T/bin:$PATH"
run() { sh "$T/scripts/deploy-app.sh" "$T/app.tar.gz" "$1" >/dev/null 2>&1; }
check() { eval "$2" || { echo "FAIL $1"; exit 1; }; echo "ok $1"; }

run one
check 'the release is live' '[ "$(cat "$T/site/current/index.html")" = page ]'
check 'its pictures are in the bucket' '[ "$(cat "$T/bucket/asset/pictures/sprites/lion.webp")" = lion ]'
check 'anyone can read them' 'grep -q -- "--acl public-read" "$T/said"'
check 'they take no space on the server' '[ ! -e "$T/site/current/pictures" ]'
touch "$T/offline"
check 'a failed upload fails the deploy' '! run two'
check 'and leaves the old release live' 'readlink "$T/site/current" | grep -q one'
