#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
set -C
root_password=$(openssl rand -hex 32)
database_password=$(openssl rand -hex 32)
jwt_secret=$(openssl rand -hex 32)
sed -e "s/__ROOT_PASSWORD__/$root_password/" \
    -e "s/__DB_PASSWORD__/$database_password/" \
    -e "s/__JWT_SECRET__/$jwt_secret/" .env.example > .env
