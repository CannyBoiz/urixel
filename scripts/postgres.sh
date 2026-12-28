#!/usr/bin/env bash
# A throwaway PostgreSQL 18 for tests when Docker isn't running. Needs no root, only an
# Ubuntu or Debian whose apt offers postgresql-18.
#   scripts/postgres.sh start   prints a DATABASE_URL, starting an empty server if none runs
#   scripts/postgres.sh stop    stops the server and deletes its data
set -euo pipefail

root=${XDG_CACHE_HOME:-$HOME/.cache}/urixel-postgres
bin=$root/packages/usr/lib/postgresql/18/bin
port=55439
LD_LIBRARY_PATH=$root/packages/usr/lib/$(uname -m)-linux-gnu
export LD_LIBRARY_PATH

# After a crash, the PID in the file may belong to another program, so check that it is our
# PostgreSQL, which runs inside its data folder.
running() {
  local pid
  [ -f "$root/data/postmaster.pid" ] && read -r pid <"$root/data/postmaster.pid" &&
    [ "/proc/$pid/exe" -ef "$bin/postgres" ] && [ "/proc/$pid/cwd" -ef "$root/data" ]
}

start() {
  if [ ! -d "$root/packages" ]; then
    rm -rf "${root:?}/new"
    mkdir -p "$root/new/debs"
    (cd "$root/new/debs" && apt-get download postgresql-18 postgresql-client-18 libpq5 liburing2 >&2)
    for deb in "$root"/new/debs/*.deb; do dpkg -x "$deb" "$root/new"; done
    rm -r "$root/new/debs"
    mv "$root/new" "$root/packages"
  fi
  if ! running; then
    rm -rf "${root:?}/data"
    (umask 077 && od -An -N16 -tx1 /dev/urandom | tr -d ' \n' >"$root/password")
    "$bin/initdb" -D "$root/data" -U postgres -A scram-sha-256 --pwfile="$root/password" \
      --no-sync >"$root/log"
    # No socket: the default folder needs root. No fsync: the data is thrown away.
    # 9>&- keeps the server from holding the lock below.
    "$bin/pg_ctl" -D "$root/data" -l "$root/log" -w start >/dev/null 9>&- \
      -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c fsync=off" ||
      { tail -n 5 "$root/log" >&2; exit 1; }
  fi
  echo "postgresql://postgres:$(<"$root/password")@127.0.0.1:$port/postgres"
}

stop() {
  if running; then "$bin/pg_ctl" -D "$root/data" -m fast stop >/dev/null; fi
  rm -rf "${root:?}/data" "$root/password"
}

case ${1:-} in
  start | stop)
    mkdir -p "$root"
    exec 9>"$root/lock"
    flock 9 # one start or stop at a time
    "$1"
    ;;
  *) echo "usage: scripts/postgres.sh start|stop" >&2; exit 2 ;;
esac
