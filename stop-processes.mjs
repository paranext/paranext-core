/* eslint-disable no-console */
import { exec } from 'child_process';
import fkill from 'fkill';
import { indexOf, lastIndexOf, includes } from 'platform-bible-utils';

// All processes with any of these terms in the command line will be killed
const searchTerms = [
  'electronmon',
  'esbuild',
  'nodemon',
  'vite',
  'webpack',
  'extension-host',
  'watch-libraries',
];

// Paths to exclude - processes with these in their path will not be killed
const excludePaths = [
  'vitest',
  // Exclude processes from the `scripture-editors` repo.
  '/scripture-editors/node_modules/',
  '\\scripture-editors\\node_modules\\',
  '\\WINDOWS\\system32\\cmd.exe',
];

// Don't display errors because we try to kill processes that already died because of a previous kill
const fkillOptions = { silent: true, forceAfterTimeout: 1000 };

function killProcessesWithSearchTerm() {
  // Different platforms have different ways to get running process info
  let listCommand;
  if (process.platform === 'win32') {
    // WMIC was removed in Windows 11 22H2+. Use PowerShell's Get-CimInstance instead.
    // Output matches WMIC's CSV so the parser below (firstIndex/lastIndex) is unchanged.
    // Column 1 is an ignored placeholder (WMIC put the hostname there; the parser drops
    // everything before the first comma), so we just emit a literal "node,":
    //   <ignored>,<CommandLine>,<ProcessId>
    listCommand =
      "powershell -NoProfile -NonInteractive -Command \"Write-Output 'Node,CommandLine,ProcessId'; " +
      "Get-CimInstance Win32_Process | ForEach-Object { 'node,' + " +
      "$(if ($_.CommandLine) { $_.CommandLine } else { '' }) + ',' + $_.ProcessId }\"";
  } else if (process.platform === 'darwin' || process.platform === 'linux') {
    listCommand = 'ps -A -o pid,command';
  } else {
    console.error('Unsupported platform:', process.platform);
    return;
  }

  // Get the list of running processes
  exec(listCommand, async (error, stdout) => {
    if (error) {
      console.error(`Error executing command: ${error}`);
      return;
    }

    // Process the output to find processes with a search term
    let processes;
    if (process.platform === 'win32') {
      processes = stdout
        .split('\n')
        .slice(1)
        .map((line) => {
          const firstIndex = indexOf(line, ',');
          const lastIndex = lastIndexOf(line, ',');
          const pid = line.substring(lastIndex + 1);
          const command = line.substring(firstIndex + 1, lastIndex);
          return { pid, command };
        });
    } else if (process.platform === 'darwin' || process.platform === 'linux') {
      processes = stdout
        .split('\n')
        .slice(1)
        .map((line) => {
          const trimmedLine = line.trim();
          const index = indexOf(trimmedLine, ' ');
          const pid = trimmedLine.substring(0, index);
          const command = trimmedLine.substring(index + 1);
          return { pid, command };
        });
    } else {
      console.log(`Unexpected platform: ${process.platform}`);
      process.exit(-1);
    }

    // Kill the processes with a search term in process name or arguments, excluding those with
    // excluded paths.
    await Promise.all(
      processes.map(async ({ pid, command }) => {
        if (
          command &&
          pid &&
          searchTerms.some((term) => includes(command, term)) &&
          !excludePaths.some((path) => includes(command, path))
        ) {
          console.log(`Killing ${command}`);
          return fkill(Number(pid), fkillOptions);
        }
        return Promise.resolve();
      }),
    );
  });
}

// DO IT
(async () => {
  killProcessesWithSearchTerm();
  await Promise.all([fkill('electron', fkillOptions), fkill('dotnet', fkillOptions)]);
})();
