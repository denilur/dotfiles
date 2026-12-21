local M = {}
local ns = vim.api.nvim_create_namespace("dotfiles_mermaid")
local group = vim.api.nvim_create_augroup("dotfiles_mermaid", { clear = true })
local states = {}
local dir = vim.fn.stdpath("config") .. "/mermaid"

local function get_blocks(buf)
  local parser = vim.treesitter.get_parser(buf, "markdown")
  if not parser then
    return {}
  end

  local query = vim.treesitter.query.parse(
    "markdown",
    [[((fenced_code_block
         (info_string (language) @_lang)
         (code_fence_content) @body
         (fenced_code_block_delimiter) @close .) @block
       (#eq? @_lang "mermaid"))]]
  )
  local blocks = {}
  for _, match in query:iter_matches(parser:parse()[1]:root(), buf) do
    local body = match[2][1]
    local start = body:start()
    local lines = vim.split(vim.treesitter.get_node_text(body, buf), "\n", { plain = true })
    for child in body:iter_children() do
      -- Strip Markdown block quote/list prefixes, not Mermaid indentation.
      if child:type() == "block_continuation" then
        local row, col, _, end_col = child:range()
        local i = row - start + 1
        if end_col > col and lines[i] then
          lines[i] = lines[i]:sub(1, col) .. lines[i]:sub(end_col + 1)
        end
      end
    end
    blocks[#blocks + 1] =
      { first = match[4][1]:start(), last = match[3][1]:start(), source = table.concat(lines, "\n") }
  end
  return blocks
end

local function draw(buf, state)
  local cursors = {}
  for _, win in ipairs(vim.fn.win_findbuf(buf)) do
    cursors[#cursors + 1] = vim.api.nvim_win_get_cursor(win)[1] - 1
  end
  local normal = vim.api.nvim_get_mode().mode == "n"
  for _, block in ipairs(state.blocks) do
    local diagram = state.cache[block.source]
    local show = normal and diagram and #cursors > 0
    for _, row in ipairs(cursors) do
      if row >= block.first and row <= block.last then
        show = false
        break
      end
    end
    if show and not block.marks then
      local lines = vim.split(diagram:gsub("\n$", ""), "\n", { plain = true })
      local extra = {}
      for i = 2, #lines do
        extra[#extra + 1] = { { lines[i], "Normal" } }
      end
      local opening = vim.api.nvim_buf_get_lines(buf, block.first, block.first + 1, false)[1]
      block.marks = {
        vim.api.nvim_buf_set_extmark(buf, ns, block.first, 0, {
          end_col = #opening,
          conceal = "",
          virt_text = { { lines[1], "Normal" } },
          virt_text_pos = "overlay",
          virt_lines = extra,
          priority = 200,
        }),
        vim.api.nvim_buf_set_extmark(buf, ns, block.first + 1, 0, {
          end_row = block.last,
          conceal_lines = "",
        }),
      }
    elseif not show and block.marks then
      for _, id in ipairs(block.marks) do
        vim.api.nvim_buf_del_extmark(buf, ns, id)
      end
      block.marks = nil
    end
  end
end

local function refresh(buf, state)
  if states[buf] ~= state or not vim.api.nvim_buf_is_loaded(buf) then
    return
  end
  local tick = vim.api.nvim_buf_get_changedtick(buf)
  if state.tick ~= tick then
    vim.api.nvim_buf_clear_namespace(buf, ns, 0, -1)
    state.blocks = get_blocks(buf)
    local cache = {}
    for _, block in ipairs(state.blocks) do
      cache[block.source] = state.cache[block.source]
    end
    state.cache, state.tick = cache, tick
  end
  draw(buf, state)
  if state.running or vim.api.nvim_get_mode().mode ~= "n" then
    return
  end

  local pending, queued = {}, {}
  for _, block in ipairs(state.blocks) do
    local source = block.source
    if state.cache[source] == nil and not queued[source] then
      pending[#pending + 1] = source
      queued[source] = true
    end
  end
  if #pending == 0 then
    return
  end
  state.running = true
  vim.system(
    { "node", dir .. "/render.mjs" },
    {
      stdin = vim.json.encode(pending),
      text = true,
      timeout = 5000,
    },
    vim.schedule_wrap(function(result)
      if states[buf] ~= state then
        return
      end
      local ok, diagrams = pcall(vim.json.decode, result.stdout or "")
      for i, source in ipairs(pending) do
        local diagram = result.code == 0 and ok and type(diagrams) == "table" and diagrams[i]
        state.cache[source] = type(diagram) == "string" and diagram ~= "" and diagram or false
      end
      state.running = false
      refresh(buf, state)
    end)
  )
end

function M.attach(buf)
  if states[buf] or vim.fn.executable("node") == 0 or not vim.uv.fs_stat(dir .. "/node_modules/beautiful-mermaid") then
    return
  end
  local state = { cache = {} }
  states[buf] = state
  local function update()
    refresh(buf, state)
  end
  vim.api.nvim_create_autocmd(
    { "BufWinEnter", "WinEnter", "CursorMoved", "CursorMovedI", "ModeChanged", "TextChanged", "TextChangedI" },
    {
      group = group,
      buffer = buf,
      callback = update,
    }
  )
  vim.api.nvim_create_autocmd("BufWipeout", {
    group = group,
    buffer = buf,
    callback = function()
      states[buf] = nil
    end,
  })
  vim.schedule(update)
end

function M.detach(buf)
  vim.api.nvim_clear_autocmds({ group = group, buffer = buf })
  vim.api.nvim_buf_clear_namespace(buf, ns, 0, -1)
  states[buf] = nil
end

return M
