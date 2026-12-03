import { SupabaseClient } from '@supabase/supabase-js';

const PRIVATE_BUCKETS = [
  'company-documents',
  'ngo-documents',
  'fund-request-attachments',
  'kpi-evidence'
];

const PUBLIC_BUCKETS = [
  'public-assets',
  'general-documents',
  'branding',
  'project-photos'
];

const ALL_BUCKETS = [...PRIVATE_BUCKETS, ...PUBLIC_BUCKETS];

const LEGACY_HOSTS = [
  'fioehwoexsrshfnzdalb.supabase.co',
  'amfnkkdmzicqzykcpdkk.supabase.co'
];

/**
 * Resolves a stored image/logo URL for safe browser rendering.
 * Never returns unsigned private-bucket URLs or dead legacy Supabase hosts before signing completes.
 */
export function resolveDisplayUrl(
  rawUrl: string | null | undefined,
  signedUrls: Record<string, string>
): string | undefined {
  if (!rawUrl || rawUrl === 'null' || rawUrl === 'undefined') return undefined;
  if (signedUrls[rawUrl]) return signedUrls[rawUrl];

  const isPrivateBucket = PRIVATE_BUCKETS.some(bucket => rawUrl.includes(bucket));
  const isLegacyHost = LEGACY_HOSTS.some(host => rawUrl.includes(host));

  if (isPrivateBucket || isLegacyHost) {
    return undefined;
  }

  return rawUrl;
}

/**
 * Extracts bucket name and object path from any Supabase Storage URL (public, signed, or authenticated).
 */
export function extractBucketAndPath(
  rawUrl: string,
  fallbackBucket?: string
): { bucket: string; path: string; isPublicBucket: boolean } | null {
  if (!rawUrl || rawUrl === 'manual') return null;

  const storageMatch = rawUrl.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?#]+)/);
  if (storageMatch) {
    const bucket = storageMatch[1];
    const path = decodeURIComponent(storageMatch[2]);
    return { bucket, path, isPublicBucket: PUBLIC_BUCKETS.includes(bucket) };
  }

  for (const bucket of ALL_BUCKETS) {
    const idx = rawUrl.indexOf(`/${bucket}/`);
    if (idx !== -1) {
      const path = decodeURIComponent(rawUrl.slice(idx + bucket.length + 2).split('?')[0]);
      return { bucket, path, isPublicBucket: PUBLIC_BUCKETS.includes(bucket) };
    }
    if (rawUrl.startsWith(`${bucket}/`)) {
      const path = decodeURIComponent(rawUrl.slice(bucket.length + 1).split('?')[0]);
      return { bucket, path, isPublicBucket: PUBLIC_BUCKETS.includes(bucket) };
    }
  }

  if (!rawUrl.startsWith('http') && fallbackBucket) {
    return {
      bucket: fallbackBucket,
      path: decodeURIComponent(rawUrl.replace(/^\/+/, '').split('?')[0]),
      isPublicBucket: PUBLIC_BUCKETS.includes(fallbackBucket)
    };
  }

  return null;
}

/**
 * Generates a fresh URL on the current Supabase project for viewing or downloading any stored document,
 * automatically re-signing legacy host URLs and expired /sign/ URLs.
 */
export async function getFreshSignedUrl(
  supabase: SupabaseClient,
  rawUrl: string,
  fallbackBucket?: string,
  downloadName?: string | boolean
): Promise<string | null> {
  if (!rawUrl || rawUrl === 'manual') return null;

  const parsed = extractBucketAndPath(rawUrl, fallbackBucket);
  if (parsed) {
    if (parsed.isPublicBucket) {
      const { data } = supabase.storage.from(parsed.bucket).getPublicUrl(
        parsed.path,
        downloadName ? { download: downloadName } : undefined
      );
      return data?.publicUrl || null;
    }

    const { data, error } = await supabase.storage
      .from(parsed.bucket)
      .createSignedUrl(
        parsed.path,
        3600,
        downloadName ? { download: downloadName } : undefined
      );

    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
    console.error(`[Storage] Failed to sign ${parsed.bucket}/${parsed.path}:`, error);
    return null;
  }

  if (LEGACY_HOSTS.some(h => rawUrl.includes(h))) {
    return null;
  }
  return rawUrl;
}

/**
 * Opens or downloads a stored document using a fresh signed URL on the current Supabase project.
 */
export async function openStorageDocument(
  supabase: SupabaseClient,
  rawUrl: string,
  options?: { fallbackBucket?: string; download?: boolean; fileName?: string }
): Promise<void> {
  if (!rawUrl || rawUrl === 'manual') return;
  const freshUrl = await getFreshSignedUrl(
    supabase,
    rawUrl,
    options?.fallbackBucket,
    options?.download ? (options?.fileName || true) : undefined
  );

  if (!freshUrl) {
    alert('Unable to open document. The file may not exist in storage or you may not have permission.');
    return;
  }

  if (options?.download) {
    const a = document.createElement('a');
    a.href = freshUrl;
    a.download = options?.fileName || '';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } else {
    window.open(freshUrl, '_blank', 'noopener,noreferrer');
  }
}
