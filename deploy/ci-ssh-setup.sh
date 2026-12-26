#!/usr/bin/env bash
# Configure SSH on a GitHub-hosted runner for the production host.
#
# Current OCI target: axizpos, ap-mumbai-1, 80.225.210.232, user ubuntu.
# GitHub-hosted runners use ephemeral public IPs. A TCP timeout to port 22 means
# the OCI VCN Security List or NSG is dropping those addresses, or SSH_HOST is wrong.
# Allow TCP 22 (or SSH_PORT) from GitHub's published ranges, or use a self-hosted
# runner / VPN / Tailscale on the VCN. This script never disables host-key checks.
set -euo pipefail

EXPECTED_SSH_HOST="80.225.210.232"
RETIRED_SSH_HOST="130.210.53.214"
TCP_TIMEOUT_SECONDS=15

fail() {
  echo "::error::$*"
  exit 1
}

require_secret() {
  local name="$1"
  if [ -z "${!name:-}" ]; then
    fail "Missing required secret ${name}. Set it on the GitHub production environment."
  fi
}

require_secret SSH_HOST
require_secret SSH_USER
require_secret SSH_KEY
require_secret SSH_KNOWN_HOSTS

SSH_PORT="${SSH_PORT:-22}"
case "$SSH_PORT" in
  ''|*[!0-9]*) fail "SSH_PORT must be a TCP port number." ;;
esac

# Print the target without echoing private key material.
echo "Deploy SSH target: ${SSH_USER}@${SSH_HOST} port ${SSH_PORT}"
echo "Resolved pre-flight: host=${SSH_HOST} port=${SSH_PORT} timeout=${TCP_TIMEOUT_SECONDS}s"

if [ "$SSH_HOST" = "$RETIRED_SSH_HOST" ]; then
  fail "SSH_HOST still points at the retired production address. Set the GitHub production environment secret SSH_HOST to ${EXPECTED_SSH_HOST} (OCI axizpos, ap-mumbai-1). Also refresh SSH_KNOWN_HOSTS with: ssh-keyscan -p ${SSH_PORT} ${EXPECTED_SSH_HOST}"
fi

if [ "$SSH_HOST" != "$EXPECTED_SSH_HOST" ]; then
  echo "::warning::SSH_HOST is ${SSH_HOST}. The current OCI host is ${EXPECTED_SSH_HOST}. Update the GitHub production environment secret if this deploy should target axizpos in ap-mumbai-1."
fi

runner_ip=""
if command -v curl >/dev/null 2>&1; then
  runner_ip="$(curl -fsS --max-time 5 https://api.ipify.org || true)"
fi
if [ -n "$runner_ip" ]; then
  echo "Runner public IP (allow this address, or GitHub's ranges, on TCP ${SSH_PORT}): ${runner_ip}"
else
  echo "Runner public IP could not be resolved. Allow GitHub-hosted runner ranges on TCP ${SSH_PORT}."
fi

fail_unreachable() {
  fail "TCP ${SSH_HOST}:${SSH_PORT} is not reachable within ${TCP_TIMEOUT_SECONDS}s. Confirm the GitHub production environment secret SSH_HOST is ${EXPECTED_SSH_HOST}. Then allow TCP ${SSH_PORT} on the OCI VCN Security List or NSG for GitHub-hosted runner IPs (https://api.github.com/meta, actions). Those runner addresses rotate, so a one-off allow of ${runner_ip:-the current runner IP} is not enough. If port ${SSH_PORT} cannot be opened to those ranges, use a self-hosted runner on the VCN, or a VPN / Tailscale path to the instance."
}

echo "Checking TCP reachability of ${SSH_HOST}:${SSH_PORT} (${TCP_TIMEOUT_SECONDS}s timeout)..."
if command -v nc >/dev/null 2>&1; then
  if ! nc -zv -w "$TCP_TIMEOUT_SECONDS" "$SSH_HOST" "$SSH_PORT"; then
    fail_unreachable
  fi
elif timeout "$TCP_TIMEOUT_SECONDS" bash -c "echo >/dev/tcp/${SSH_HOST}/${SSH_PORT}"; then
  echo "TCP ${SSH_HOST}:${SSH_PORT} is reachable."
else
  fail_unreachable
fi

install -m 700 -d ~/.ssh
umask 077
printf '%s\n' "$SSH_KEY" > ~/.ssh/deploy
chmod 600 ~/.ssh/deploy
printf '%s\n' "$SSH_KNOWN_HOSTS" > ~/.ssh/known_hosts
chmod 644 ~/.ssh/known_hosts

if ! grep -q '[^[:space:]]' ~/.ssh/known_hosts; then
  fail "SSH_KNOWN_HOSTS is empty. Generate it with: ssh-keyscan -p ${SSH_PORT} ${SSH_HOST}"
fi

if ! ssh-keygen -F "$SSH_HOST" -f ~/.ssh/known_hosts >/dev/null; then
  fail "SSH_KNOWN_HOSTS has no entry for ${SSH_HOST}. Re-run ssh-keyscan after any host change."
fi

cat > ~/.ssh/config <<EOF
Host server
  HostName ${SSH_HOST}
  User ${SSH_USER}
  Port ${SSH_PORT}
  IdentityFile ~/.ssh/deploy
  IdentitiesOnly yes
  BatchMode yes
  ConnectTimeout 15
  ServerAliveInterval 30
  ServerAliveCountMax 3
  StrictHostKeyChecking yes
  UserKnownHostsFile ~/.ssh/known_hosts
EOF
chmod 600 ~/.ssh/config

ssh server 'echo connected to $(hostname)'
