local fixed = vim.env.NVIM_BACKGROUND
if fixed == "dark" or fixed == "light" then
  vim.o.background = fixed
end

vim.cmd.colorscheme("alabaster")
