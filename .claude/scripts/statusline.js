// Parses the status line JSON that Claude Code sends on stdin and prints one field per line, so
// spaces inside values (e.g. model display names like "Opus 4.7 (1M context)") survive.
//
// This lives in its own file rather than in `node -e '...'` because Volta's node shim on Windows
// truncates a command-line argument at its first newline: a multi-line `-e` script reaches Node
// empty, Node exits with "-e requires an argument", and every field falls back to its default.
let input = '';
process.stdin.on('data', (chunk) => {
  input += chunk;
});
process.stdin.on('end', () => {
  let statusJson;
  try {
    statusJson = JSON.parse(input);
  } catch {
    statusJson = {};
  }
  const model = statusJson?.model?.display_name ?? 'unknown';
  const usedPercent = Math.round(statusJson?.context_window?.used_percentage ?? 0);
  const total = statusJson?.context_window?.context_window_size ?? 200000;
  const used = Math.floor((total * usedPercent) / 100);
  const cwd = statusJson?.cwd ?? '~';
  console.log(model);
  console.log(usedPercent);
  console.log(total);
  console.log(used);
  console.log(cwd);
});
