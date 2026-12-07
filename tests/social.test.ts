import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractSocialLink,
  shortcodeToMediaId,
  SocialError,
} from '@/lib/social/extractor';
import {
  isSafePublicMediaUrl,
  signDownloadUrl,
  verifyDownloadSignature,
} from '@/lib/social/signing';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Social URL signing and SSRF guard', () => {
  it('blocks private IP and localhost URLs', () => {
    expect(isSafePublicMediaUrl('http://127.0.0.1/secret')).toBe(false);
    expect(isSafePublicMediaUrl('http://localhost:8000/test')).toBe(false);
    expect(isSafePublicMediaUrl('https://192.168.1.10/media.mp4')).toBe(false);
    expect(isSafePublicMediaUrl('https://10.0.0.5/media.mp4')).toBe(false);
    expect(isSafePublicMediaUrl('file:///etc/passwd')).toBe(false);
    expect(isSafePublicMediaUrl('https://cdn.example.com/video.mp4')).toBe(true);
  });

  it('verifies HMAC signatures and rejects tampered or expired URLs', () => {
    const signed = signDownloadUrl(
      'https://shrimphub.example.com',
      'https://cdn.example.com/photo.jpg',
      'ig-demo.jpg',
      1800,
    );
    const parsed = new URL(signed);
    const target = parsed.searchParams.get('target') ?? '';
    const filename = parsed.searchParams.get('filename') ?? '';
    const expires = parsed.searchParams.get('expires') ?? '';
    const signature = parsed.searchParams.get('signature') ?? '';

    expect(verifyDownloadSignature(target, filename, expires, signature)).toBe(true);
    expect(verifyDownloadSignature(target, 'evil.jpg', expires, signature)).toBe(false);
    expect(verifyDownloadSignature(target, filename, '1000', signature)).toBe(false);
  });
});

describe('Social link extractor', () => {
  it('rejects unsupported or private URLs with 422 SocialError', async () => {
    await expect(
      extractSocialLink('http://127.0.0.1/secret', 'http://localhost:3000'),
    ).rejects.toThrowError(SocialError);

    await expect(
      extractSocialLink('https://example.com/video', 'http://localhost:3000'),
    ).rejects.toThrowError(SocialError);
  });

  it('converts Instagram shortcode DgnDFdhCAo5 to exact media ID', () => {
    expect(shortcodeToMediaId('DgnDFdhCAo5')).toBe(BigInt('4046216359645284921'));
  });

  it('extracts all 4 Instagram carousel slides from public Polaris SSR HTML without login', async () => {
    const polarisJson = {
      require: [
        [
          'ScheduledServerJS',
          'handle',
          null,
          [
            {
              __bbox: {
                result: {
                  data: {
                    xig_polaris_media: {
                      code: 'DgnDFdhCAo5',
                      if_not_gated_logged_out: {
                        user: { username: 'moka_illit' },
                        caption: { text: '🍥🪶\n\n#MOKA #모카 #ILLIT #아일릿' },
                        carousel_media: [
                          {
                            image_versions2: {
                              candidates: [
                                { url: 'https://instagram.fmlg20-1.fna.fbcdn.net/v/slide1_full.jpg' },
                                { url: 'https://instagram.fmlg20-1.fna.fbcdn.net/v/slide1_small.jpg' },
                              ],
                            },
                          },
                          {
                            image_versions2: {
                              candidates: [
                                { url: 'https://instagram.fmlg20-1.fna.fbcdn.net/v/slide2_full.jpg' },
                              ],
                            },
                          },
                          {
                            image_versions2: {
                              candidates: [
                                { url: 'https://instagram.fmlg20-1.fna.fbcdn.net/v/slide3_full.jpg' },
                              ],
                            },
                          },
                          {
                            image_versions2: {
                              candidates: [
                                { url: 'https://instagram.fmlg20-1.fna.fbcdn.net/v/slide4_full.jpg' },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              },
            },
          ],
        ],
      ],
    };

    const html = `<html><body><script type="application/json" data-sjs>${JSON.stringify(polarisJson)}</script></body></html>`;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(html, { status: 200, headers: { 'Content-Type': 'text/html' } }),
    );

    const res = await extractSocialLink(
      'https://www.instagram.com/p/DgnDFdhCAo5/?utm_source=ig_web_copy_link&gwpx=NTc4MTIwNjQ2YQ==',
      'http://localhost:3000',
    );

    expect(res.platform).toBe('instagram');
    expect(res.author).toBe('moka_illit');
    expect(res.downloads).toHaveLength(4);
    expect(res.notice).toBeNull();
    expect(res.downloads[0].download_url).toContain('/api/social-downloads');
    expect(res.downloads[0].download_url).toContain('slide1_full.jpg');
  });
});
