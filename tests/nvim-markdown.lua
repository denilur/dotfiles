assert(vim.bo.filetype == "markdown", "Markdown test must run in a Markdown buffer")
assert(vim.wo.wrap and vim.wo.linebreak, "Markdown does not wrap at word boundaries")
assert(vim.fn.exists(":Markdown") == 0, "Legacy Markdown command is still registered")

local window = vim.api.nvim_get_current_win()
local buffer = vim.api.nvim_get_current_buf()
local windows = #vim.api.nvim_tabpage_list_wins(0)
local namespace = vim.api.nvim_create_namespace("render-markdown.nvim")
assert(
  vim.wait(3000, function()
    return #vim.api.nvim_buf_get_extmarks(buffer, namespace, 0, -1, {}) > 0
  end),
  "Markdown did not render inline"
)
assert(#vim.api.nvim_tabpage_list_wins(0) == windows, "Markdown rendering opened a split")

local last = vim.api.nvim_buf_line_count(buffer)
local paragraph = ("long Markdown paragraph "):rep(vim.api.nvim_win_get_width(window))
vim.api.nvim_buf_set_lines(buffer, last, last, false, { paragraph })
assert(vim.api.nvim_win_text_height(window, { start_row = last, end_row = last }).all > 1, "Long line did not wrap")
vim.bo[buffer].modified = false

vim.cmd.edit("tests/fixtures/mermaid.md")
buffer = vim.api.nvim_get_current_buf()
local source = vim.api.nvim_buf_get_lines(buffer, 0, -1, false)

local function screen_contains(...)
  vim.cmd.redraw()
  local lines = {}
  for row = 1, vim.o.lines - 2 do
    local line = {}
    for col = 1, vim.o.columns do
      line[col] = vim.fn.screenstring(row, col)
    end
    lines[row] = table.concat(line)
  end
  local text = table.concat(lines, "\n")
  for _, part in ipairs({ ... }) do
    if not text:find(part, 1, true) then
      return false
    end
  end
  return true
end

local function move_to(row)
  vim.api.nvim_win_set_cursor(window, { row, 0 })
  vim.api.nvim_exec_autocmds("CursorMoved", { buffer = buffer })
end

assert(
  vim.wait(6500, function()
    return screen_contains("Start", "Finish", "Done", "─")
  end),
  "Mermaid did not render inline"
)
assert(not screen_contains("flowchart LR"), "Inline diagram did not hide the Mermaid source")
assert(screen_contains("not a diagram"), "Mermaid preview hid a regular code block")
assert(screen_contains("unsupported diagram syntax"), "An unrenderable diagram hid its source")
assert(#vim.api.nvim_tabpage_list_wins(0) == windows, "Inline Mermaid opened a split")

move_to(7)
assert(screen_contains("flowchart LR", "A[Start] --> B[Finish]"), "Cursor did not reveal the Mermaid source")
assert(not screen_contains("─"), "Mermaid diagram stayed visible alongside its source")
move_to(1)
assert(screen_contains("─") and not screen_contains("flowchart LR"), "Leaving the fence did not restore the diagram")
assert(
  vim.deep_equal(source, vim.api.nvim_buf_get_lines(buffer, 0, -1, false)) and not vim.bo[buffer].modified,
  "Preview changed the original Markdown"
)
vim.api.nvim_buf_set_lines(buffer, 5, 6, false, { ">   B --> C[Updated]" })
vim.api.nvim_exec_autocmds("TextChanged", { buffer = buffer })
assert(
  vim.wait(6500, function()
    return screen_contains("Updated", "─") and not screen_contains("Done")
  end),
  "Mermaid did not refresh after editing"
)
vim.bo[buffer].modified = false

vim.cmd.enew()
assert(not vim.wo.wrap, "Markdown enabled wrapping in a non-Markdown buffer")
