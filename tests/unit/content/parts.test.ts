import { resolveAudioMediaType } from '@/content/parts';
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
