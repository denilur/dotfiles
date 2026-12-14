assert(vim.bo.filetype == "markdown", "Markdown test must run in a Markdown buffer")

local markdown = require("render-markdown")
local buffer = vim.api.nvim_get_current_buf()
assert(markdown.get(), "Markdown rendering is globally disabled")
assert(markdown.get(buffer), "Markdown rendering is disabled for the current buffer")

local windows = #vim.api.nvim_tabpage_list_wins(0)
local namespace = vim.api.nvim_create_namespace("render-markdown.nvim")
local marks = {}
local rendered = vim.wait(3000, function()
  marks = vim.api.nvim_buf_get_extmarks(buffer, namespace, 0, -1, { details = true })
  return #marks > 0
end, 20)
assert(rendered, "Markdown did not produce terminal rendering extmarks")

local decorated = false
for _, mark in ipairs(marks) do
  local details = mark[4]
  if details.virt_text or details.virt_lines or details.conceal or details.hl_group then
    decorated = true
    break
  end
end
assert(decorated, "Markdown extmarks contain no terminal decorations")
assert(#vim.api.nvim_tabpage_list_wins(0) == windows, "Markdown rendering opened a split")
