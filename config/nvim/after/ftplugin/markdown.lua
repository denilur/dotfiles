vim.opt_local.wrap = true
vim.opt_local.linebreak = true
require("config.mermaid").attach(vim.api.nvim_get_current_buf())
vim.b.undo_ftplugin = (vim.b.undo_ftplugin and vim.b.undo_ftplugin .. " | " or "")
  .. 'setlocal wrap< linebreak< | lua require("config.mermaid").detach(vim.api.nvim_get_current_buf())'
