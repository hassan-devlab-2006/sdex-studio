#!/bin/bash
# tunnel-watchdog.sh: keep server + tunnel alive. Dies on sandbox restart;
# the 5-min wake relaunches it via forge-up.sh --with-watchdog.
while true; do
  ~/forge/scripts/forge-up.sh
  sleep 15
done
