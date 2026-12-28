#!/usr/bin/env bash
# A throwaway PostgreSQL 18 for tests when Docker isn't running. Needs no root, only an
# Ubuntu or Debian whose apt offers postgresql-18.
#   scripts/postgres.sh start   prints a DATABASE_URL, starting the server if needed
#   scripts/postgres.sh stop    stops the server and deletes its data
set -euo pipefail

root=${XDG_CACHE_HOME:-$HOME/.cache}/urixel-postgres
bin=$root/packages/usr/lib/postgresql/18/bin
port=55439
LD_LIBRARY_PATH=$root/packages/usr/lib/$(uname -m)-linux-gnu
export LD_LIBRARY_PATH

start() {
  if [ ! -x "$bin/postgres" ]; then
    mkdir -p "$root/debs"
    (cd "$root/debs" && apt-get download postgresql-18 postgresql-client-18 libpq5 liburing2 >&2)
    for deb in "$root"/debs/*.deb; do dpkg -x "$deb" "$root/packages"; done
    rm -r "$root/debs"
  fi
  if [ ! -d "$root/data" ]; then
    "$bin/initdb" -D "$root/data" -U postgres -A trust --no-sync >"$root/log"
  fi
  if ! "$bin/pg_ctl" -D "$root/data" status >/dev/null; then
    # No socket: the default folder needs root. No fsync: the data is thrown away.
    "$bin/pg_ctl" -D "$root/data" -l "$root/log" -w start >/dev/null \
      -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c fsync=off" ||
      { tail -n 5 "$root/log" >&2; exit 1; }
  fi
  echo "postgresql://postgres@127.0.0.1:$port/postgres"
}

stop() {
  if [ -d "$root/data" ]; then
    if "$bin/pg_ctl" -D "$root/data" status >/dev/null; then
      "$bin/pg_ctl" -D "$root/data" -m fast stop >/dev/null
    fi
    rm -rf "${root:?}/data"
  fi
}

case ${1:-} in
  start | stop) "$1" ;;
  *) echo "usage: scripts/postgres.sh start|stop" >&2; exit 2 ;;
esac
