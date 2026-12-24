import assert from 'node:assert/strict';
import { test } from 'node:test';
import { videoEncoder } from '../tools/video-encoder.mjs';

test('an FFmpeg with libx264 keeps the reference options', () => {
  const both = ' V....D libx264              libx264 H.264\n V....D libopenh264          OpenH264 H.264\n';
  assert.deepEqual(videoEncoder(both), ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2']);
});

test("Fedora's FFmpeg, with OpenH264 alone, still exports (seen 2026-12-24)", () => {
  const options = videoEncoder(' V....D libx264rgb           other\n V....D libopenh264          OpenH264 H.264\n');
  assert.equal(options[1], 'libopenh264');
  assert.ok(!options.includes('-crf'), 'OpenH264 has no CRF');
});

test('an FFmpeg with neither says what to do', () => {
  assert.throws(() => videoEncoder(' V....D h264_vaapi           H.264/AVC\n'), /FFMPEG_PATH/);
});
