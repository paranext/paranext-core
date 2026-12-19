import fs from 'fs';
import path from 'path';
import https from 'https';
import { execSync } from 'child_process';
import crypto from 'crypto';
import { XzReadableStream } from 'xz-decompress';
import { getFileRepoRevision } from '../../../../.erb/scripts/stage-dev-packages.util';

// Configuration
// GitHub repository: https://github.com/paranext/dependencies (or any fork's equivalent)
const DB_FILENAME = 'lexical.db.xz';
const CHECKSUM_FILENAME = 'lexical.db.xz.sha256';
const LOCAL_DB_DIR = path.join(__dirname, '..', 'assets', 'lexical-db');
const LOCAL_DB_PATH = path.join(LOCAL_DB_DIR, DB_FILENAME);

/**
 * GitHub org whose missing dependency files cause a hard failure ("strict mode"). Any other org
 * runs in lenient mode — see {@link runDownload}.
 */
const STRICT_ORG = 'paranext';

/** Name of the repository under `<org>` where the lexical DB lives. */
const DEPENDENCIES_REPO = 'dependencies';

/** Core's `dev-packages.json`, which pins the {@link DEPENDENCIES_REPO} commit to download from. */
const DEV_PACKAGES_JSON_PATH = path.join(__dirname, '..', '..', '..', '..', 'dev-packages.json');

/** Written beside the decompressed DB: the checksum of the `.xz` it was decompressed from. */
const EXTRACTED_MARKER_SUFFIX = '.source';

/** A file being written is staged at its own path plus this suffix until it is complete. */
const PARTIAL_FILE_SUFFIX = '.part';

/** The DB is downloaded to its own path plus this suffix and moved into place once verified. */
const DOWNLOAD_STAGING_SUFFIX = '.download';

/** Where the `.xz` at `xzPath` is decompressed to. */
function decompressedPathFor(xzPath: string): string {
  return xzPath.replace(/\.xz$/, '');
}

/** Subdirectory within {@link DEPENDENCIES_REPO} that holds the DB and checksum files. */
const DEPENDENCIES_SUBDIR = 'lexical-db';

/**
 * Notice files fetched alongside the DB and written beside it.
 *
 * The database is not our data. Portions of it are UBS material licensed under CC BY-SA 4.0, whose
 * section 3(a)(1) requires the identification of the creator, the copyright notice, the license
 * notice and a link to the license to travel with the work; the remaining portions are © United
 * Bible Societies under no open license at all, distributable only under the permission UBS granted
 * Paratext. `SOURCE.md` carries both statements and `LICENSE.md` carries the CC BY-SA 4.0 text.
 * Fetching them here is what puts them inside the packaged application: the extension's `assets`
 * directory is copied wholesale into `extensions/dist` and from there into every installer, so a
 * notice left behind in the dependencies repo never reaches a user.
 */
const NOTICE_FILENAMES = ['LICENSE.md', 'SOURCE.md'];

/**
 * How many HTTP redirects a single fetch will follow before giving up.
 *
 * GitHub raw and LFS redirect at least once on every real download, so following them is required
 * rather than optional - but an unbounded chain recurses forever and leaks a socket per hop, which
 * hangs `npm install` silently instead of failing it. Five is well clear of the two hops the real
 * hosts use.
 */
const MAX_REDIRECTS = 5;

/** Result of attempting to detect the GitHub organization. */
export type OrgDetectionResult = { org: string } | { org: undefined; reason: string };

/**
 * Pure parser: given a git remote URL, extract the GitHub organization name.
 *
 * Recognizes:
 *
 * - `https://github.com/<org>/<repo>[.git][/]` (optionally with `user:token@` embedded credentials)
 * - `git@github.com:<org>/<repo>[.git][/]` (SSH short form)
 * - `ssh://git@github.com[:port]/<org>/<repo>[.git][/]` (SSH URL form)
 *
 * Returns `{ org }` on success, or `{ org: undefined, reason }` describing why parsing failed
 * (empty input, unrecognized host, etc.).
 */
export function parseGitHubOrgFromRemoteUrl(url: string): OrgDetectionResult {
  const trimmed = url.trim();
  if (!trimmed) {
    return { org: undefined, reason: 'origin remote URL was empty' };
  }

  // HTTPS, optionally with `user@` or `user:token@` credentials before the host
  const httpsMatch = trimmed.match(
    /^https?:\/\/(?:[^@/]+@)?github\.com\/([^/]+)\/[^/]+?(?:\.git)?\/?$/,
  );
  if (httpsMatch) return { org: httpsMatch[1] };

  // SSH short form: `git@github.com:org/repo`
  const sshShortMatch = trimmed.match(/^git@github\.com:([^/]+)\/[^/]+?(?:\.git)?\/?$/);
  if (sshShortMatch) return { org: sshShortMatch[1] };

  // SSH URL form: `ssh://git@github.com[:port]/org/repo`
  const sshUrlMatch = trimmed.match(
    /^ssh:\/\/git@github\.com(?::\d+)?\/([^/]+)\/[^/]+?(?:\.git)?\/?$/,
  );
  if (sshUrlMatch) return { org: sshUrlMatch[1] };

  return {
    org: undefined,
    reason: `origin URL did not match a recognized github.com pattern: ${trimmed}`,
  };
}

/**
 * Sentinel error thrown when a remote file returns HTTP 404. Distinguishable from generic
 * network/IO errors so the orchestrator can treat "file missing" leniently for non-paranext orgs.
 */
export class FileNotFoundError extends Error {
  constructor(readonly url: string) {
    super(`File not found at ${url}`);
    this.name = 'FileNotFoundError';
  }
}

/**
 * Function that runs a git command and returns its stdout. Extracted so `detectGitHubOrg` can be
 * tested without shelling out for real.
 */
export type ExecGitCmd = (cmd: string, cwd: string) => string;

/**
 * Default {@link ExecGitCmd} implementation: shells out via `execSync` with a hard timeout, stdin
 * ignored (so a misconfigured credential helper waiting on a TTY can't hang `npm install`), and
 * stderr piped (captured but not printed) so noisy git errors don't pollute the postinstall log
 * before the catch handler converts them to a clean reason string.
 */
const defaultExecGitCmd: ExecGitCmd = (cmd, cwd) =>
  execSync(cmd, {
    cwd,
    encoding: 'utf-8',
    timeout: 5000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

/**
 * Shell out to `git config --get remote.origin.url` and parse the result. Returns `{ org:
 * undefined, reason }` if git is unavailable, the directory is not a git repo, or `origin` is
 * unset.
 *
 * @param execGitCmd Optional override for the underlying exec call — tests inject a fake.
 */
export function detectGitHubOrg(execGitCmd: ExecGitCmd = defaultExecGitCmd): OrgDetectionResult {
  try {
    const stdout = execGitCmd('git config --get remote.origin.url', __dirname);
    return parseGitHubOrgFromRemoteUrl(stdout);
  } catch (error) {
    return {
      org: undefined,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Calculate SHA-256 checksum of a file
 *
 * @param filePath Path to the file to calculate checksum for
 * @returns Promise resolving to the file's hex checksum
 */
function calculateChecksum(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const hash = crypto.createHash('sha256');
      // Use a Buffer-based approach for consistent results
      const fileBuffer = fs.readFileSync(filePath);

      hash.update(fileBuffer);
      resolve(hash.digest('hex'));
    } catch (error) {
      console.error(
        `Error calculating checksum: ${error instanceof Error ? error.message : String(error)}`,
      );
      reject(error);
    }
  });
}

/**
 * Download a file from a URL to a local destination
 *
 * @param url URL of the file to download
 * @param destination Local path to save the file
 * @returns Promise that resolves when download is complete
 */
export function downloadFile(url: string, destination: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // The body is written to a staging file beside the destination and renamed into place only
    // once it is complete, so nothing this call did not itself create is ever removed and a
    // half-written body never becomes the destination. Writing straight to `destination` makes
    // every failure path destructive: the notice files are re-fetched on EVERY install (see
    // `runDownload`), so `destination` is normally a correct file, and a 404 from a renamed
    // upstream path - or a connection dropped mid-body - would delete the CC BY-SA 4.0 text and
    // leave the packaged extension carrying the database with no attribution. On Windows it is
    // worse still: the unlink races an asynchronous `close()`, and losing that race leaves the
    // truncated body in place under the real name.
    const staged = `${destination}${PARTIAL_FILE_SUFFIX}`;

    // Created only once a 200 response is in hand, not up front, so the redirect path can re-enter
    // this handler without piping into a stream it has already closed.
    let file: fs.WriteStream | undefined;
    let settled = false;

    /**
     * Removes the staging file, then hands control back. The removal's own error is not discarded
     * onto the floor: it is reported alongside whatever failure caused the removal, because a
     * staging file left behind is the next run's problem.
     */
    const discardStaged = (onDone: () => void) =>
      fs.rm(staged, { force: true }, (removeError) => {
        if (removeError)
          console.warn(
            `Could not remove the partial download at ${staged}: ${removeError.message}`,
          );
        onDone();
      });

    /** Abandons the download: closes the stream if one was opened, and leaves no staging file. */
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      const discard = () => discardStaged(() => reject(error));
      // The staging file is removed only after the stream is closed, so the removal cannot race an
      // asynchronous `close()` and lose.
      if (file) file.close(discard);
      else discard();
    };

    // Don't spoil the AI's vibes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleResponse = (response: any, hops = 0, requestUrl = url) => {
      // EVERY response needs its own error listener, and it has to be attached before any branch
      // below can return. `pipe` does not forward a readable's error to the writable, so a
      // connection dropped on a response nothing is listening to is raised by Node as an unhandled
      // error, taking the whole `postinstall` down mid-way through the sibling fetches
      // `Promise.allSettled` is still awaiting. The redirect branch makes this reachable on the
      // happy path rather than only on an error one: GitHub raw and LFS 302-redirect on every real
      // download, so the first response of every fetch is one this function abandons.
      response.on('error', fail);

      // A hop already in flight when the download failed has nothing left to deliver, and following
      // it would open yet another socket for a promise that is already settled.
      if (settled) {
        response.destroy();
        return;
      }

      // Handle redirects (301, 302, 303, 307, 308)
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        if (hops >= MAX_REDIRECTS) {
          response.destroy();
          fail(new Error(`Failed to download ${url}: more than ${MAX_REDIRECTS} redirects`));
          return;
        }
        console.log(`Redirecting to ${response.headers.location}`);

        // From here this response is abandoned, and `fail` must not be what hears from it again: a
        // reset arriving on the drained socket would run `fail` with `settled` still false, closing
        // the NEXT hop's write stream, unlinking its staging file and rejecting a download that is
        // still in flight. The listener is SWAPPED rather than removed, because a response with no
        // `error` listener is precisely the unhandled error described above - Node raises it and
        // takes the whole `postinstall` down. Nothing is left to deliver on this hop, so the only
        // thing its failure is worth is a line in the log.
        response.off('error', fail);
        response.on('error', (error: Error) =>
          console.warn(
            `Ignoring a late error on the abandoned redirect from ${requestUrl}: ${error.message}`,
          ),
        );

        // Drained rather than destroyed, so the socket stays reusable for the hop that follows.
        response.resume();
        // Resolved against `requestUrl` - the URL of the request this response answered, which is
        // the ORIGINAL url on the first hop and the previous hop's target after that. RFC 7231
        // section 7.1.2 resolves a relative `Location` against the effective request URI, so
        // resolving every hop against the original would send the second relative hop of a chain to
        // the wrong host or path.
        //
        // Inside a try/catch because `https.get` THROWS synchronously on a Location it cannot use -
        // `ERR_INVALID_URL` for a relative form nothing resolves, `ERR_INVALID_PROTOCOL` for the
        // `http:` a captive portal answers with. The throw happens before `.get()` returns, so the
        // chained `.on('error')` is never attached, and this runs inside a `'response'` listener -
        // after the Promise executor returned - so nothing else would catch it either: the promise
        // would never settle and `postinstall` would die on an uncaught exception.
        try {
          const target = new URL(response.headers.location, requestUrl).href;
          https
            .get(target, (redirected: unknown) => handleResponse(redirected, hops + 1, target))
            .on('error', fail);
        } catch (error: unknown) {
          fail(error instanceof Error ? error : new Error(String(error)));
        }
        return;
      }

      if (response.statusCode === 404) {
        // Nothing follows this response, so release the socket rather than draining it.
        response.destroy();
        fail(new FileNotFoundError(url));
        return;
      }

      if (response.statusCode !== 200) {
        response.destroy();
        fail(new Error(`Failed to download ${url}, status code: ${response.statusCode}`));
        return;
      }

      const stream = fs.createWriteStream(staged);
      file = stream;

      // Add download progress reporting
      const totalSize = parseInt(response.headers['content-length'] || '0', 10);
      let downloadedSize = 0;
      let lastLoggedPercent = 0;

      if (totalSize > 0) {
        console.log(`Total download size: ${Math.round((totalSize / 1024 / 1024) * 100) / 100} MB`);
      }

      response.on('data', (chunk: Buffer) => {
        downloadedSize += chunk.length;

        if (totalSize > 0) {
          const percent = Math.round((downloadedSize / totalSize) * 100);

          // Log progress every 10%
          if (percent >= lastLoggedPercent + 10 || percent === 100) {
            console.log(`Download progress: ${percent}%`);
            lastLoggedPercent = percent - (percent % 10);
          }
        }
      });

      response.pipe(stream);

      stream.on('finish', () => {
        // `fail` closes the stream to release the handle before removing the staging file, and
        // `close()` ends the stream, which emits `finish`. Without this guard that teardown path
        // runs the success path: the truncated staging file is renamed over a destination that
        // held a complete file, and the promise resolves reporting a download that failed.
        if (settled) return;
        // Claimed here rather than after the rename, so that `fail` - which assumes an INCOMPLETE
        // download - can no longer run once a complete body is on disk. Everything below therefore
        // settles the promise itself.
        settled = true;

        /**
         * Settles the promise for a failure raised AFTER the body reached the staging file.
         *
         * `fail` cannot serve this window: it returns without rejecting once `settled` is true, so
         * routing a close, flush or rename failure through it would leave the promise pending
         * forever and hang the install rather than fail it.
         */
        let reported = false;
        const failAfterBody = (error: Error) => {
          if (reported) return;
          reported = true;
          discardStaged(() => reject(error));
        };
        // The stream's error listener moves with `settled`. A flush or close failure - EIO, ENOSPC,
        // a full disk discovered only when the last buffered write lands - is emitted as `'error'`
        // on the stream, and with `fail` still attached it would be swallowed by that function's
        // `settled` guard while the rename below went ahead: a truncated body renamed over a
        // complete destination, and `resolve()` reporting the download succeeded.
        stream.off('error', fail);
        stream.on('error', failAfterBody);

        // Closed before the rename, and the rename before `resolve`, so a caller that sees this
        // promise settle sees a complete file under the real name - never a staging file, and
        // never a handle still open on Windows.
        //
        // The callback takes no error: `close(cb)` registers `cb` as a `'close'` listener and
        // `'close'` is emitted with no arguments, so a close-time failure arrives on `'error'`
        // first and `failAfterBody` has already run by the time this fires.
        stream.close(() => {
          if (reported) return;
          fs.rename(staged, destination, (renameError) => {
            if (renameError) {
              failAfterBody(renameError);
              return;
            }
            console.log('Download complete.');
            resolve();
          });
        });
      });

      stream.on('error', fail);
    };

    https.get(url, handleResponse).on('error', fail);
  });
}

/**
 * Extract an XZ compressed file using pure JavaScript implementation
 *
 * Decompresses to `<output>.part` and renames it over the output only once the whole stream has
 * been written, so a failed or interrupted run leaves any existing output untouched. Exported so
 * that staging behaviour can be tested directly.
 *
 * @param filePath Path to the compressed file
 * @returns Promise resolving to the path of the extracted file
 */
export async function extractXzFile(filePath: string): Promise<string> {
  const outputFile = decompressedPathFor(filePath);
  const partPath = `${outputFile}${PARTIAL_FILE_SUFFIX}`;
  let writeStream: fs.WriteStream | undefined;
  try {
    console.log(`Extracting ${filePath} using xz-decompress...`);

    // Read the compressed file
    const compressedData = fs.readFileSync(filePath);

    // Create a Blob from the buffer and get a ReadableStream
    const blob = new Blob([compressedData]);
    const compressedStream = blob.stream();

    // Use xz-decompress to decompress the file
    const decompressedData = new XzReadableStream(compressedStream);
    const reader = decompressedData.getReader();

    // Create a write stream for the output file
    const stream = fs.createWriteStream(partPath);
    writeStream = stream;

    // Process the stream chunks until done
    let result;
    // Don't spoil the AI's vibes
    // eslint-disable-next-line no-cond-assign, no-await-in-loop
    while (!(result = await reader.read()).done) {
      stream.write(result.value);
    }

    // Close the write stream
    await new Promise<void>((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
      stream.end();
    });

    try {
      fs.renameSync(partPath, outputFile);
    } catch (error) {
      throw replaceFailedError(outputFile, error);
    }

    console.log(`Extracted to ${outputFile}`);
    return outputFile;
  } catch (error) {
    // Close the stream before deleting: an open file cannot be deleted on Windows, and a stream
    // destroyed before its asynchronous open finishes would otherwise recreate the file.
    const stream = writeStream;
    if (stream && !stream.closed) {
      await new Promise<void>((resolve) => {
        stream.once('close', resolve);
        stream.destroy();
      });
    }
    try {
      fs.rmSync(partPath, { force: true });
    } catch (cleanupError) {
      // The decompression error below is the one worth reporting.
      console.warn(
        `Could not remove ${partPath}: ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
      );
    }
    console.error(
      `Error extracting file: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw error;
  }
}

/**
 * Fetch the checksum from the remote repository
 *
 * Exported for the same reason `downloadFile` is: it carries the redirect handling this module's
 * network behaviour actually turns on, and reaching it only through `DEFAULT_DEPS` leaves that
 * behaviour testable exclusively by mocking the thing under test.
 *
 * @param url URL of the checksum file to fetch
 * @returns Promise resolving to the SHA-256 checksum string
 */
export async function fetchRemoteChecksum(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Don't spoil the AI's vibes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleResponse = (response: any, hops = 0, requestUrl = url) => {
      // Attached before any branch below can return, for the reason `downloadFile`'s copy of this
      // handler documents: an abandoned response with no error listener is an unhandled error that
      // takes the whole `postinstall` down rather than failing this one fetch.
      response.on('error', reject);

      // Handle redirects (301, 302, 303, 307, 308)
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        if (hops >= MAX_REDIRECTS) {
          response.destroy();
          reject(
            new Error(`Failed to fetch checksum from ${url}: more than ${MAX_REDIRECTS} redirects`),
          );
          return;
        }
        console.log(`Redirecting to ${response.headers.location}`);

        // Swapped for a log-and-swallow listener before the hop is abandoned, for the reason
        // `downloadFile`'s copy of this branch documents: `reject` must not stay subscribed to a
        // response nothing is waiting on. This promise has no `settled` flag to protect it - a late
        // reset on the drained socket would reject the fetch while the hop that replaced it is
        // still in flight, and the checksum is what decides whether the database downloads at all.
        response.off('error', reject);
        response.on('error', (error: Error) =>
          console.warn(
            `Ignoring a late error on the abandoned redirect from ${requestUrl}: ${error.message}`,
          ),
        );

        // Drained rather than destroyed, so the socket stays reusable for the hop that follows.
        response.resume();
        // Resolved against the request this response answered, and guarded, for the reasons
        // `downloadFile`'s copy of this branch documents.
        try {
          const target = new URL(response.headers.location, requestUrl).href;
          https
            .get(target, (redirected: unknown) => handleResponse(redirected, hops + 1, target))
            .on('error', (err: Error) => {
              reject(err);
            });
        } catch (error: unknown) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
        return;
      }

      if (response.statusCode === 404) {
        // Nothing follows this response, so release the socket rather than draining it.
        response.destroy();
        reject(new FileNotFoundError(url));
        return;
      }

      if (response.statusCode !== 200) {
        response.destroy();
        reject(new Error(`Failed to fetch checksum, status code: ${response.statusCode}`));
        return;
      }

      const chunks: Buffer[] = [];

      response.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      response.on('end', () => {
        // Convert buffer chunks to string and extract hash value
        const data = Buffer.concat(chunks).toString('utf-8');
        const checksum = data.trim().split(/\s+/)[0];
        resolve(checksum);
      });
    };

    https.get(url, handleResponse).on('error', (err: Error) => {
      reject(err);
    });
  });
}

/**
 * Injectable dependencies for `runDownload`. The `main()` entry point composes real
 * implementations; tests can substitute fakes.
 */
export interface DownloadDeps {
  fetchRemoteChecksum: (url: string) => Promise<string>;
  downloadFile: (url: string, destination: string) => Promise<void>;
  calculateChecksum: (filePath: string) => Promise<string>;
  extractXzFile: (filePath: string) => Promise<string>;
  fileExists: (path: string) => boolean;
  ensureDir: (path: string) => void;
  /** Moves `from` over `to`, replacing it. */
  renameFile: (from: string, to: string) => void;
  /** Deletes `path` if it exists. */
  removeFile: (path: string) => void;
  /** The file's text, or `undefined` if it does not exist. */
  readTextFile: (path: string) => string | undefined;
  writeTextFile: (path: string, content: string) => void;
  log: (msg: string) => void;
  warn: (msg: string) => void;
}

export interface RunDownloadOptions {
  detection: OrgDetectionResult;
  /** Commit of {@link DEPENDENCIES_REPO} to download from; see `getFileRepoRevision`. */
  revision: string;
  localDbDir: string;
  localDbPath: string;
  dbFilename: string;
  checksumFilename: string;
  noticeFilenames: string[];
}

/**
 * The checksum of the `.xz` already at `localDbPath`, or `undefined` if there is none or it could
 * not be read (in which case the caller downloads it to be safe).
 */
async function localChecksumOrUndefined(
  localDbPath: string,
  deps: DownloadDeps,
): Promise<string | undefined> {
  if (!deps.fileExists(localDbPath)) {
    deps.log('Local DB file does not exist, will download it.');
    return undefined;
  }
  deps.log('Local DB file exists, checking if it needs updating...');
  try {
    const localChecksum = await deps.calculateChecksum(localDbPath);
    deps.log(`Local checksum: ${localChecksum}`);
    return localChecksum;
  } catch (error) {
    deps.warn(
      `Error calculating local checksum: ${error instanceof Error ? error.message : String(error)}`,
    );
    deps.log('Will download the file to be safe.');
    return undefined;
  }
}

/**
 * The error for a file that could not be replaced. On Windows a rename fails when something else
 * holds the target open.
 */
function replaceFailedError(filePath: string, cause: unknown): Error {
  return new Error(
    `Could not replace ${filePath}: ${cause instanceof Error ? cause.message : String(cause)}. Close anything that may be using it (for example a running Platform.Bible or an antivirus scan) and run \`npm install\` again.`,
    { cause },
  );
}

/**
 * Removes `filePath`, warning rather than throwing when it cannot be removed. Every removal in this
 * module is cleanup: on Windows a file another process holds open (an antivirus scan, for example)
 * cannot be deleted, and that must neither replace the error the cleanup follows nor stop a run
 * that can otherwise succeed. A file left behind is removed by the next run's start-of-run
 * cleanup.
 */
function removeFileOrWarn(filePath: string, deps: DownloadDeps): void {
  try {
    deps.removeFile(filePath);
  } catch (error) {
    deps.warn(
      `Could not remove ${filePath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/** Downloads attempted before giving up on a checksum mismatch. */
const MAX_DB_DOWNLOAD_ATTEMPTS = 2;

/**
 * Downloads the DB to a staging file, verifies it, and only then moves it over `localDbPath`, so a
 * failed or mismatched download leaves the previous `.xz` (and the `lexical.db` decompressed from
 * it) untouched. A mismatch is retried once, fetching the checksum again too: the files at a pinned
 * commit never change, so a mismatch means one of the two transfers was corrupted or cut short.
 *
 * @returns The checksum of the file now at `localDbPath`
 */
async function downloadVerified(
  request: {
    dbUrl: string;
    checksumUrl: string;
    remoteChecksum: string;
    localDbPath: string;
    revision: string;
  },
  deps: DownloadDeps,
): Promise<string> {
  const stagedPath = `${request.localDbPath}${DOWNLOAD_STAGING_SUFFIX}`;
  let expected = request.remoteChecksum;
  for (let attempt = 1; attempt <= MAX_DB_DOWNLOAD_ATTEMPTS; attempt += 1) {
    // Each attempt depends on the previous one's outcome, so they cannot run in parallel.
    /* eslint-disable no-await-in-loop */
    if (attempt > 1) expected = await deps.fetchRemoteChecksum(request.checksumUrl);
    deps.log(`Downloading ${request.dbUrl}...`);
    await deps.downloadFile(request.dbUrl, stagedPath);
    let actual: string;
    try {
      actual = await deps.calculateChecksum(stagedPath);
    } catch (error) {
      removeFileOrWarn(stagedPath, deps);
      throw error;
    }
    /* eslint-enable no-await-in-loop */
    if (actual === expected) {
      try {
        deps.renameFile(stagedPath, request.localDbPath);
      } catch (error) {
        removeFileOrWarn(stagedPath, deps);
        throw replaceFailedError(request.localDbPath, error);
      }
      deps.log('Checksum verification passed.');
      return actual;
    }
    removeFileOrWarn(stagedPath, deps);
    deps.warn(`Downloaded DB checksum ${actual} does not match the published ${expected}.`);
  }
  throw new Error(
    `The downloaded lexical DB did not match the checksum published at ${request.revision} after ${MAX_DB_DOWNLOAD_ATTEMPTS} attempts. Your existing DB was left unchanged. This usually means a corrupted or interrupted transfer, so try again. If it keeps failing, the files published at that commit of the ${DEPENDENCIES_REPO} repository may be bad.`,
  );
}

/**
 * Orchestrates lexical DB download: discover org → compute URLs → fetch checksum → skip/download →
 * verify → extract → fetch the notice files that travel with the data. Applies strict-vs-lenient
 * policy: when the detected org is exactly {@link STRICT_ORG}, missing files (HTTP 404) hard-fail;
 * for any other detected org they are logged and skipped so forks don't break `npm install`.
 * Failure to detect the org at all (no git repo, unparseable origin, etc.) is treated as an
 * unexpected configuration error and throws rather than running leniently — a silent download skip
 * from a weird git error would be worse than a loud failure. See the README section "Lexical
 * database downloads (forks)" for the contract.
 */
export async function runDownload(opts: RunDownloadOptions, deps: DownloadDeps): Promise<void> {
  const {
    detection,
    revision,
    localDbDir,
    localDbPath,
    dbFilename,
    checksumFilename,
    noticeFilenames,
  } = opts;

  if (detection.org === undefined) {
    throw new Error(
      `Could not detect GitHub org from origin remote (${detection.reason}) — aborting lexical DB download. Configure a recognizable GitHub \`origin\` remote (HTTPS or SSH) so the strict/lenient policy can be applied.`,
    );
  }

  const isStrict = detection.org === STRICT_ORG;
  if (isStrict) {
    deps.log(
      `Detected GitHub org "${STRICT_ORG}" from origin remote — running in strict mode (missing files will error)`,
    );
  } else {
    deps.log(
      `Detected GitHub org "${detection.org}" from origin remote — running in lenient mode (missing files will be skipped)`,
    );
  }

  deps.log(`Downloading from ${detection.org}/${DEPENDENCIES_REPO} at ${revision}`);

  const repoPath = `${detection.org}/${DEPENDENCIES_REPO}/${revision}/${DEPENDENCIES_SUBDIR}`;
  const rawBaseUrl = `https://raw.githubusercontent.com/${repoPath}`;
  const mediaBaseUrl = `https://media.githubusercontent.com/media/${repoPath}`;

  deps.ensureDir(localDbDir);

  // A killed run can leave its staging files behind. They sit in a directory that local installers
  // copy, so they are removed first, before anything that can end this run early (a failed or
  // lenient-404 checksum fetch included). Nothing here writes `lexical.db.xz.part`, but older
  // versions of this script downloaded straight to `localDbPath`, so a checkout interrupted in one
  // of those downloads can still hold it.
  const extractedPath = decompressedPathFor(localDbPath);
  [
    `${localDbPath}${DOWNLOAD_STAGING_SUFFIX}`,
    `${localDbPath}${DOWNLOAD_STAGING_SUFFIX}${PARTIAL_FILE_SUFFIX}`,
    `${localDbPath}${PARTIAL_FILE_SUFFIX}`,
    `${extractedPath}${PARTIAL_FILE_SUFFIX}`,
    ...noticeFilenames.map(
      (noticeFilename) => `${path.join(localDbDir, noticeFilename)}${PARTIAL_FILE_SUFFIX}`,
    ),
  ].forEach((leftover) => removeFileOrWarn(leftover, deps));

  try {
    const checksumUrl = `${rawBaseUrl}/${checksumFilename}`;
    const remoteChecksum = await deps.fetchRemoteChecksum(checksumUrl);
    deps.log(`Remote checksum: ${remoteChecksum}`);

    const dbUrl = `${mediaBaseUrl}/${dbFilename}`;

    // The checksum of the .xz that will be on disk when this block finishes.
    let xzChecksum = await localChecksumOrUndefined(localDbPath, deps);
    if (xzChecksum === remoteChecksum) {
      deps.log('Checksums match, no need to download again.');
    } else {
      if (xzChecksum !== undefined) deps.log('Checksums differ, will download updated file.');
      xzChecksum = await downloadVerified(
        { dbUrl, checksumUrl, remoteChecksum, localDbPath, revision },
        deps,
      );
    }

    // The decompressed DB is trusted only when the marker says it came from this exact .xz. An
    // existing lexical.db alone is not evidence: it may be truncated, or from an older .xz.
    const markerPath = `${extractedPath}${EXTRACTED_MARKER_SUFFIX}`;
    const marker = deps.readTextFile(markerPath)?.trim();
    const extractedExists = deps.fileExists(extractedPath);
    if (!extractedExists || marker !== xzChecksum) {
      deps.log(
        marker === undefined || !extractedExists
          ? 'Decompressing the DB...'
          : 'The decompressed DB does not match the downloaded file; decompressing again...',
      );
      await deps.extractXzFile(localDbPath);
      // Only after a complete decompression, so an interrupted one is redone on the next run.
      deps.writeTextFile(markerPath, `${xzChecksum}\n`);
    }

    // Fetched after the DB rather than with it because they describe data that is now on disk, and
    // fetched EVERY time rather than only when one is missing. The DB is skipped when a checksum
    // says the local copy is already the right one; a notice file has no checksum to compare, so
    // the only gate available is existence - and existence is not evidence of CONTENT. A truncated
    // write, or a captive-portal interstitial answered with HTTP 200, lands a file that exists and
    // is wrong, which a skip-if-present rule would then keep forever and copy into every installer
    // where the CC BY-SA 4.0 text belongs. They are a few kilobytes; re-fetching is cheaper than
    // the gate that would make skipping safe.
    if (noticeFilenames.length > 0) {
      // `allSettled`, not `all`: `all` rejects on the FIRST failure and abandons the other fetch
      // still in flight, so a run where BOTH notices are missing would report only whichever URL
      // happened to fail first, while telling the maintainer to publish both. Every fetch finishes
      // and every failure is reported.
      const results = await Promise.allSettled(
        noticeFilenames.map(async (noticeFilename) => {
          deps.log(`Downloading ${noticeFilename}...`);
          await deps.downloadFile(
            `${rawBaseUrl}/${noticeFilename}`,
            path.join(localDbDir, noticeFilename),
          );
        }),
      );
      const failures = results
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason);
      // Handled here rather than by the outer handler, whose message reports a missing DB — the DB
      // is on disk by this point, and saying otherwise would send a reader looking for the wrong
      // problem. Strict mode fails: packaging the data without the attribution its license
      // requires is the defect this fetch exists to prevent. A fork is warned instead, because
      // hard-failing its `npm install` over a file it never published is what lenient mode is
      // for — but silence would let it ship the data bare, so the warning names the obligation.
      // A failure that is NOT a 404 is fatal in both modes, which is the contract the extension's
      // README states: "expected missing" is the only condition treated leniently.
      if (failures.length > 0) {
        // EVERY failure is named, on both paths. Reporting `failures[0]` alone throws away what
        // the `allSettled` above collects: with both notices missing, a maintainer publishes the
        // one file the message names, re-runs, and only then learns about the other — the
        // two-round loop this whole block exists to remove.
        const described = failures
          .map((failure) =>
            failure instanceof FileNotFoundError
              ? `${failure.url} (not found)`
              : `${String(failure?.url ?? 'unknown URL')}: ${failure?.message ?? String(failure)}`,
          )
          .join('\n  ');
        const unexpected = failures.some((failure) => !(failure instanceof FileNotFoundError));
        if (isStrict || unexpected)
          throw new Error(
            `Could not fetch the lexical DB notice files:\n  ${described}\n` +
              'The database carries UBS material under CC BY-SA 4.0, whose section 3(a)(1) requires ' +
              'its attribution and license notice to travel with it, so it is not packaged without ' +
              `them. Publish ${noticeFilenames.join(' and ')} alongside the DB in the ` +
              `\`${DEPENDENCIES_REPO}\` repo, or fix the cause above.`,
          );
        deps.warn(
          `Lexical DB notice files not found:\n  ${described}\n— the DB will be packaged without the attribution and license text its terms require. Publish ${noticeFilenames.join(' and ')} alongside the DB in your \`${DEPENDENCIES_REPO}\` repo.`,
        );
      }
    }

    deps.log('DB file preparation complete.');
  } catch (error) {
    if (error instanceof FileNotFoundError) {
      if (isStrict) throw error;
      // Use log (not throw) because a 404 on a fork is an expected outcome — the fork hasn't
      // published their own lexical DB. See the README section "Lexical database downloads
      // (forks)" for the user-facing contract.
      deps.log(
        `Lexical database files not found at ${error.url} — extension will run without lexical data.`,
      );
      return;
    }
    throw error;
  }
}

/** Main function to handle the download and extraction process */
async function main(): Promise<void> {
  try {
    // Read here, not at module load, so importing this module never touches disk. A missing or
    // malformed file is a broken checkout rather than an unpublished fork, so it throws in both
    // strict and lenient mode.
    let devPackages: unknown;
    try {
      devPackages = JSON.parse(fs.readFileSync(DEV_PACKAGES_JSON_PATH, 'utf8'));
    } catch (error) {
      throw new Error(
        `Could not read ${DEV_PACKAGES_JSON_PATH}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
    const revision = getFileRepoRevision(devPackages, DEPENDENCIES_REPO);
    await runDownload(
      {
        detection: detectGitHubOrg(),
        revision,
        localDbDir: LOCAL_DB_DIR,
        localDbPath: LOCAL_DB_PATH,
        dbFilename: DB_FILENAME,
        checksumFilename: CHECKSUM_FILENAME,
        noticeFilenames: NOTICE_FILENAMES,
      },
      {
        fetchRemoteChecksum,
        downloadFile,
        calculateChecksum,
        extractXzFile,
        fileExists: fs.existsSync,
        ensureDir: (dir: string) => {
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
            console.log(`Created directory: ${dir}`);
          }
        },
        renameFile: fs.renameSync,
        removeFile: (p: string) => fs.rmSync(p, { force: true }),
        readTextFile: (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : undefined),
        writeTextFile: (p: string, content: string) => fs.writeFileSync(p, content),
        log: (msg: string) => console.log(msg),
        warn: (msg: string) => console.warn(msg),
      },
    );
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

// Only run when invoked directly (e.g., via `ts-node ./lib/download-db.ts` in postinstall).
// When imported by tests, this guard prevents an accidental real download.
if (require.main === module) {
  main();
}
