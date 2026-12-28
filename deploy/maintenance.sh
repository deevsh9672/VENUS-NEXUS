#!/usr/bin/env bash
# VENUS NEXUS — Maintenance Mode Toggle (Nginx flag file)
# Usage: sudo bash deploy/maintenance.sh on|off
set -euo pipefail

FLAG="/var/www/venus-maintenance.flag"
ACTION="${1:-status}"

case "${ACTION}" in
  on)
    touch "${FLAG}"
    echo "Maintenance mode ENABLED. Nginx returns 503 for user traffic."
    ;;
  off)
    rm -f "${FLAG}"
    echo "Maintenance mode DISABLED. Traffic restored."
    ;;
  status)
    if [[ -f "${FLAG}" ]]; then echo "ON"; else echo "OFF"; fi
    ;;
  *)
    echo "Usage: $0 on|off|status"
    exit 1
    ;;
esac
