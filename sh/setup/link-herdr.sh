#!/usr/bin/env bash

set -euo pipefail

# shellcheck source=sh/setup/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

if [ -f "$CONFIG_DIR/herdr/config.toml" ]; then
    BACKUP_DIR="$BACKUP_DIR/herdr" symlink "$CONFIG_DIR/herdr/config.toml" "$XDG_CONFIG/herdr/config.toml"
fi

app_config="$CONFIG_DIR/herdr-app"
if [ -d "$app_config" ]; then
    while IFS= read -r -d '' target; do
        relative="${target#"$app_config"/}"
        BACKUP_DIR="$BACKUP_DIR/herdr-app/$(dirname "$relative")" \
            symlink "$target" "$XDG_CONFIG/herdr-app/$relative"
    done < <(find "$app_config" -path "$app_config/mods" -prune -o -type f ! -name '.DS_Store' -print0)

    for mod_config in "$app_config/mods/"*/; do
        [ -d "$mod_config" ] || continue
        BACKUP_DIR="$BACKUP_DIR/herdr-app/mods" \
            symlink "${mod_config%/}" "$XDG_CONFIG/herdr-app/mods/$(basename "$mod_config")"
    done
fi
