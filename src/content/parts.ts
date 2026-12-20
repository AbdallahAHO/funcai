import { FuncaiError } from '@/core/errors';
import type {
  AudioPart,
  BinaryData,
  ContentPart,
  FilePart,
  ImagePart,
  TextPart,
} from '@/core/types';

/**
 * Creates a text content part for multimodal inputs.
 *
 * @example
 * ```ts
 * input: (photo) => [
 *   text(`Analyze product ${photo.id}`),
 *   image(photo.url),
 * ]
 * ```
 */
export const text = (value: string): TextPart => ({ type: 'text', text: value });

/**
 * Creates an image content part from a URL, data URL, file buffer, or URL object.
 *
 * @example
 * ```ts
 * input: (photoUrl: string) => [
 *   text('Extract product details from this image.'),
 *   image(photoUrl),
 * ]
 * ```
 */
export const image = (value: ImagePart['image']): ImagePart => ({ type: 'image', image: value });

/**
 * Creates a generic file content part.
 *
 * @example
 * ```ts
 * input: (invoiceUrl: string) => [
 *   text('Extract invoice totals.'),
 *   file(new URL(invoiceUrl), 'application/pdf'),
 * ]
 * ```
 */
export const file = (
  data: FilePart['data'],
  mediaType: string,
  options?: { filename?: string },
): FilePart => ({
  type: 'file',
  data,
  mediaType,
  ...(options?.filename && { filename: options.filename }),
});

/**
 * Creates a PDF file content part.
 *
 * @example
 * ```ts
 * input: (invoiceUrl: string) => [
 *   text('Extract invoice fields.'),
 *   pdf(invoiceUrl),
 * ]
 * ```
 */
export const pdf = (data: FilePart['data'], options?: { filename?: string }): FilePart =>
  file(data, 'application/pdf', options);

/**
 * Creates an audio content part. Pass the media type unless the data is a WAV, Ogg, FLAC or
 * ID3-tagged MP3 file, a data URL, or a URL ending in a common audio extension.
 *
 * @example
 * ```ts
 * input: (recording: Uint8Array) => [
 *   text('Transcribe and summarize this call.'),
 *   audio(recording, 'audio/aac'),
 * ]
 * ```
 */
export const audio = (value: AudioPart['audio'], mediaType?: string): AudioPart => ({
  type: 'audio',
  audio: value,
  ...(mediaType && { mediaType }),
});

const AUDIO_MEDIA_TYPE_BY_EXTENSION: Record<string, string> = {
  aac: 'audio/aac',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  oga: 'audio/ogg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
};

const toBytes = (data: BinaryData): Uint8Array =>
  data instanceof Uint8Array ? data : new Uint8Array(data);

const hasAscii = (bytes: Uint8Array, signature: string, offset = 0): boolean =>
  [...signature].every((char, index) => bytes[offset + index] === char.charCodeAt(0));

const sniffAudioMediaType = (bytes: Uint8Array): string | undefined => {
  if (hasAscii(bytes, 'RIFF') && hasAscii(bytes, 'WAVE', 8)) return 'audio/wav';
  if (hasAscii(bytes, 'OggS')) return 'audio/ogg';
  if (hasAscii(bytes, 'fLaC')) return 'audio/flac';
  if (hasAscii(bytes, 'ID3')) return 'audio/mpeg';
  return undefined;
};

/** Decodes the first 12 bytes of a base64 string, enough to hold every audio signature. */
const decodeBase64Head = (value: string): Uint8Array => {
  try {
    return Uint8Array.from(atob(value.slice(0, 16)), (char) => char.charCodeAt(0));
  } catch {
    return new Uint8Array();
  }
};

const audioMediaTypeOfString = (value: string): string | undefined => {
  const dataUrlMediaType = /^data:([^;,]+)/i.exec(value)?.[1];
  if (dataUrlMediaType) return dataUrlMediaType;

  if (!URL.canParse(value)) return sniffAudioMediaType(decodeBase64Head(value));

  const extension = new URL(value).pathname.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_MEDIA_TYPE_BY_EXTENSION[extension];
};

/** Resolves an audio part's media type: the one given, else one the data states unambiguously. */
export function resolveAudioMediaType(part: AudioPart): string {
  const mediaType =
    part.mediaType ??
    (typeof part.audio === 'string'
      ? audioMediaTypeOfString(part.audio)
      : sniffAudioMediaType(toBytes(part.audio)));

  if (mediaType) return mediaType;

  throw new FuncaiError(
    "Cannot tell the media type of this audio part. Pass it explicitly, e.g. audio(data, 'audio/mpeg').",
    { code: 'FUNCAI_INVALID_CONTENT' },
  );
}

export type { ContentPart };

const IMAGE_MEDIA_TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

const imageUrlOf = (value: ImagePart['image']): URL | undefined => {
  if (value instanceof URL) return value;
  return typeof value === 'string' && /^https?:\/\//i.test(value) ? new URL(value) : undefined;
};

/**
 * Names the full media type of an image URL from its extension. Bytes, base64 and
 * extension-less URLs stay `image`, which lets the AI SDK read the type from the data.
 * Some provider SDKs treat a URL without a full `image/<subtype>` as a document.
 */
export function resolveImageMediaType(part: ImagePart): string {
  const extension = imageUrlOf(part.image)?.pathname.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_MEDIA_TYPE_BY_EXTENSION[extension] ?? 'image';
}
