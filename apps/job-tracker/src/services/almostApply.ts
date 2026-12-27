/**
 * Bridge to the Almost Apply browser extension. The extension pins its
 * Chrome ID via the manifest `key` in apps/almost-apply/wxt.config.ts and
 * accepts `aa:claim`/`aa:fill-plan` from externally_connectable origins -
 * the job-tracker SPA is the only allowed web origin. When the bridge is
 * absent (extension not installed, Firefox, disallowed origin) callers fall
 * back to the review-action path or hide the affordance.
 */

// Must match the ID derived from MANIFEST_KEY in wxt.config.ts - the two
// change together or not at all.
const ALMOST_APPLY_EXTENSION_ID = 'dgaifoepokciogppkichfcbmklfcpgah';

type ExternalSendMessage = (
  extensionId: string,
  message: unknown,
) => Promise<unknown>;

interface ExternalRuntime {
  sendMessage: ExternalSendMessage;
}

function externalRuntime(): ExternalRuntime | null {
  const chrome = (
    globalThis as {
      chrome?: { runtime?: { sendMessage?: unknown } };
    }
  ).chrome;
  const sendMessage = chrome?.runtime?.sendMessage;
  if (typeof sendMessage !== 'function') return null;
  const runtime = chrome?.runtime;
  if (runtime === undefined) return null;
  return {
    sendMessage: (extensionId, message) =>
      Reflect.apply(sendMessage, runtime, [
        extensionId,
        message,
      ]) as Promise<unknown>,
  };
}

/** True when the page can reach the extension (Chrome + installed + allowed origin). */
export function isExtensionBridgeAvailable(): boolean {
  return externalRuntime() !== null;
}

export type ExtensionClaimResult = { ok: true } | { ok: false; error: string };

function responseError(response: unknown): string | null {
  if (typeof response !== 'object' || response === null) return null;
  if (!('error' in response)) return null;
  const error = response.error;
  return typeof error === 'string' ? error : 'extension claim failed';
}

/** Ask the extension to claim `runId` and open the apply page. */
export async function requestExtensionFill(
  runId: number,
): Promise<ExtensionClaimResult> {
  const runtime = externalRuntime();
  if (runtime === null) {
    return { ok: false, error: 'extension bridge unavailable' };
  }
  try {
    const response = await runtime.sendMessage(ALMOST_APPLY_EXTENSION_ID, {
      type: 'aa:claim',
      runId,
    });
    const error = responseError(response);
    return error === null ? { ok: true } : { ok: false, error };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
