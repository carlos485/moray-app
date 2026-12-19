import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';

export type DeepLinkListener = (urls: string[]) => void;

/** Delivers links that launched the app and links opened while it runs. Returns the unlisten
 * function. */
export type DeepLinkSource = (listener: DeepLinkListener) => Promise<() => void>;

export const tauriDeepLinks: DeepLinkSource = async (listener) => {
  const launchUrls = await getCurrent();
  if (launchUrls?.length) listener(launchUrls);
  return onOpenUrl(listener);
};
