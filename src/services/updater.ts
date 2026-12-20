import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { APP_VERSION, GITHUB_REPO_NAME, GITHUB_REPO_OWNER } from '../config/version';
import type { UpdateInfo } from '../types';

interface GitHubAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubAsset[];
}

/**
 * Semantic version comparator: returns >0 if latest > current, 0 if equal, <0 if older.
 * Handles tags like "v1.2.3" and "1.2.3".
 */
export function compareSemver(latest: string, current: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);

  const a = parse(latest);
  const b = parse(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  update: UpdateInfo | null;
  status: 'update_available' | 'up_to_date' | 'offline' | 'unconfigured' | 'error';
}

export async function checkForGitHubUpdate(): Promise<UpdateCheckResult> {
  if (!GITHUB_REPO_OWNER || !GITHUB_REPO_NAME) {
    return { hasUpdate: false, update: null, status: 'unconfigured' };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { hasUpdate: false, update: null, status: 'offline' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
        signal: controller.signal,
      }
    );
    clearTimeout(timeoutId);

    if (!response.ok) {
      return { hasUpdate: false, update: null, status: 'error' };
    }

    const release = (await response.json()) as GitHubReleaseResponse;
    const rawTag = release.tag_name || release.name || '';
    if (!rawTag) {
      return { hasUpdate: false, update: null, status: 'up_to_date' };
    }

    const latestVersion = rawTag.replace(/^v/i, '').trim();
    if (compareSemver(latestVersion, APP_VERSION) <= 0) {
      return { hasUpdate: false, update: null, status: 'up_to_date' };
    }

    const rawBody = release.body || 'تحسينات عامة وإصلاحات لاستقرار المنظومة.';
    const isRequired = rawBody.includes('[REQUIRED]');
    const cleanNotes = rawBody.replace(/\[REQUIRED\]/g, '').trim();

    const apkAsset = (release.assets || []).find((a) => a.name.toLowerCase().endsWith('.apk'));
    const downloadUrl = apkAsset?.browser_download_url || release.html_url || '';

    return {
      hasUpdate: true,
      status: 'update_available',
      update: {
        version: latestVersion,
        releaseNotes: cleanNotes || 'تحديث جديد متاح لتحسين الأداء والاستقرار.',
        downloadUrl,
        htmlUrl: release.html_url || downloadUrl,
        isRequired,
        publishedAt: release.published_at || '',
      },
    };
  } catch {
    // Silently swallow network errors when offline or unreachable
    return { hasUpdate: false, update: null, status: 'error' };
  }
}

export async function openUpdateDownload(url: string): Promise<void> {
  if (!url) return;
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      // fallback to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
