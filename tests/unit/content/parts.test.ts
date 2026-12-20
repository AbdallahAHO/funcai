import { resolveAudioMediaType, resolveImageMediaType } from '@/content/parts';
import { audio, FuncaiError, file, image, pdf, text } from '@/index';

const bytesOf = (signature: string, padding = 8) =>
  new Uint8Array([...new TextEncoder().encode(signature), ...new Uint8Array(padding)]);

const wavBytes = new Uint8Array([
  ...new TextEncoder().encode('RIFF'),
  ...new Uint8Array(4),
  ...new TextEncoder().encode('WAVEfmt '),
]);
const oggBytes = bytesOf('OggS');
const flacBytes = bytesOf('fLaC');
const mp3Bytes = bytesOf('ID3');
const unknownBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

describe('content part builders', () => {
  it('builds text parts', () => {
    expect(text('Analyze this')).toEqual({ type: 'text', text: 'Analyze this' });
  });

  it('builds image parts', () => {
    expect(image('https://example.com/photo.jpg')).toEqual({
      type: 'image',
      image: 'https://example.com/photo.jpg',
    });
  });

  it('builds generic file parts', () => {
    expect(
      file('https://example.com/invoice.pdf', 'application/pdf', { filename: 'invoice.pdf' }),
    ).toEqual({
      type: 'file',
      data: 'https://example.com/invoice.pdf',
      mediaType: 'application/pdf',
      filename: 'invoice.pdf',
    });
  });

  it('builds PDF file parts', () => {
    expect(pdf('https://example.com/invoice.pdf')).toEqual({
      type: 'file',
      data: 'https://example.com/invoice.pdf',
      mediaType: 'application/pdf',
    });
  });

  it('builds audio parts', () => {
    expect(audio('https://example.com/call.ogg')).toEqual({
      type: 'audio',
      audio: 'https://example.com/call.ogg',
    });
  });

  it('keeps the media type passed to an audio part', () => {
    expect(audio(unknownBytes, 'audio/aac')).toEqual({
      type: 'audio',
      audio: unknownBytes,
      mediaType: 'audio/aac',
    });
  });
});

describe('resolveAudioMediaType', () => {
  it('prefers the media type the caller passed', () => {
    expect(resolveAudioMediaType(audio(oggBytes, 'audio/webm'))).toBe('audio/webm');
  });

  it.each([
    ['WAV', wavBytes, 'audio/wav'],
    ['Ogg', oggBytes, 'audio/ogg'],
    ['FLAC', flacBytes, 'audio/flac'],
    ['ID3-tagged MP3', mp3Bytes, 'audio/mpeg'],
  ])('recognises %s bytes', (_label, bytes, mediaType) => {
    expect(resolveAudioMediaType(audio(bytes))).toBe(mediaType);
  });

  it('recognises bytes held in an ArrayBuffer', () => {
    expect(resolveAudioMediaType(audio(oggBytes.buffer))).toBe('audio/ogg');
  });

  it('recognises base64-encoded bytes', () => {
    const base64 = Buffer.from(flacBytes).toString('base64');
    expect(resolveAudioMediaType(audio(base64))).toBe('audio/flac');
  });

  it('reads the media type of a data URL', () => {
    expect(resolveAudioMediaType(audio('data:audio/mp4;base64,AAAA'))).toBe('audio/mp4');
  });

  it.each([
    ['https://example.com/call.mp3', 'audio/mpeg'],
    ['https://example.com/call.WAV', 'audio/wav'],
    ['https://example.com/calls/ticket-8f3/recording.ogg?token=abc', 'audio/ogg'],
    ['https://example.com/call.m4a#t=10', 'audio/mp4'],
  ])('reads the extension of %s', (url, mediaType) => {
    expect(resolveAudioMediaType(audio(url))).toBe(mediaType);
  });

  it.each([
    ['unrecognised bytes', unknownBytes],
    ['a URL without an audio extension', 'https://example.com/recordings/42'],
    ['an unrecognised base64 string', Buffer.from(unknownBytes).toString('base64')],
  ])('asks for a media type when given %s', (_label, value) => {
    const resolve = () => resolveAudioMediaType(audio(value));

    expect(resolve).toThrow(FuncaiError);
    expect(resolve).toThrow(/media type/);
  });
});

const pngBytes = new Uint8Array([0x89, ...new TextEncoder().encode('PNG'), 0x0d, 0x0a, 0x1a, 0x0a]);
const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
const gifBytes = bytesOf('GIF89a');
const webpBytes = new Uint8Array([
  ...new TextEncoder().encode('RIFF'),
  ...new Uint8Array(4),
  ...new TextEncoder().encode('WEBPVP8 '),
]);

describe('resolveImageMediaType', () => {
  it.each([
    ['PNG', pngBytes, 'image/png'],
    ['JPEG', jpegBytes, 'image/jpeg'],
    ['GIF', gifBytes, 'image/gif'],
    ['WebP', webpBytes, 'image/webp'],
  ])('recognises %s bytes', (_label, bytes, mediaType) => {
    expect(resolveImageMediaType(image(bytes))).toBe(mediaType);
  });

  it('recognises bytes held in an ArrayBuffer', () => {
    expect(resolveImageMediaType(image(pngBytes.buffer))).toBe('image/png');
  });

  it('recognises base64-encoded bytes', () => {
    expect(resolveImageMediaType(image(Buffer.from(jpegBytes).toString('base64')))).toBe(
      'image/jpeg',
    );
  });

  it('reads the media type of a data URL', () => {
    expect(resolveImageMediaType(image('data:image/webp;base64,AAAA'))).toBe('image/webp');
  });

  it.each([
    ['https://example.com/photo.JPG', 'image/jpeg'],
    ['https://example.com/scans/receipt.png?token=abc', 'image/png'],
  ])('reads the extension of %s', (url, mediaType) => {
    expect(resolveImageMediaType(image(url))).toBe(mediaType);
    expect(resolveImageMediaType(image(new URL(url)))).toBe(mediaType);
  });

  it.each([
    ['unrecognised bytes', unknownBytes],
    ['a URL without an image extension', 'https://example.com/photos/42'],
  ])('leaves the subtype to the AI SDK for %s', (_label, value) => {
    expect(resolveImageMediaType(image(value))).toBe('image');
  });
});
