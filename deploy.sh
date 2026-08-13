#!/bin/bash
# 部署到腾讯云 COS 静态托管(密钥在 ~/.cos.yaml,不在本仓库)
set -e
cd "$(dirname "$0")"
BUCKET="cos://guitar-trainer-1462923559"
"$HOME/.local/bin/coscli" cp index.html "$BUCKET/index.html"
"$HOME/.local/bin/coscli" cp music.js "$BUCKET/music.js"
echo "已发布: https://guitar-trainer-1462923559.cos-website.ap-shanghai.myqcloud.com/"
