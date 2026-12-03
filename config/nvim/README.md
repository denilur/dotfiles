# Neovim

[LazyVim](https://www.lazyvim.org/) with the [Alabaster](https://github.com/p00f/alabaster.nvim) colorscheme and the official Go extra. Leader is `Space`.

## Setup

Run `make link` from the dotfiles root, then open `nvim` (or run `make nvim-plugins` to restore the plugin lockfile). The first launch needs network access. In a Go project, open a `.go` file to activate `gopls`; use `:Mason` to check tool installations if needed. The Go extra configures Tree-sitter parsers and format-on-save with `goimports` and `gofumpt`.

- `lua/config/lazy.lua` bootstraps lazy.nvim and imports LazyVim and the Go extra.
- `lua/plugins/colorscheme.lua` selects Alabaster. Use `:set background=light` or `:set background=dark` to switch variants.
- To update plugins, run `:Lazy update` and commit `lazy-lock.json`. `make update` restores the revisions recorded in that file.
