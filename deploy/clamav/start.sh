#!/bin/sh
# Starts the virus scanner, and beside it the program that keeps its list of viruses up to date.
# The scanner is the main program, so Docker starts both again when it stops. The image's own start
# script would leave a container running without a scanner.
set -eu
# The image comes with a list. Without any, the scanner does not start.
ls /var/lib/clamav/main.c?d >/dev/null 2>&1 || freshclam --stdout
freshclam --daemon --foreground --stdout &
exec clamd
