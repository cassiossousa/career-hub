import { browser } from 'wxt/browser';

interface MessageResult {
  error?: string;
}

function isError(value: unknown): value is MessageResult {
  return typeof value === 'object' && value !== null && 'error' in value;
}

export async function send<T>(message: Record<string, unknown>): Promise<T> {
  const result: unknown = await browser.runtime.sendMessage(message);
  if (isError(result)) throw new Error(result.error);
  return result as T;
}
