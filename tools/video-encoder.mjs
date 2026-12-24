// The H.264 encoder of an export. libx264 is the reference; Fedora's FFmpeg has only OpenH264, which takes a bitrate and no CRF.
import { spawnSync } from 'node:child_process';

const REFERENCE = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.2'];
const OPEN = ['-c:v', 'libopenh264', '-b:v', '16M', '-profile:v', 'high'];

/** The encoder's options, from the text of `ffmpeg -encoders`. */
export function videoEncoder(encoders) {
  if (/\blibx264\b/.test(encoders)) return REFERENCE;
  if (/\blibopenh264\b/.test(encoders)) return OPEN;
  throw new Error('this FFmpeg has neither libx264 nor libopenh264; set FFMPEG_PATH to one that has');
}

/** What this FFmpeg can encode; a missing FFmpeg says so before a frame is drawn. */
export function encodersOf(ffmpeg) {
  const asked = spawnSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  if (asked.error) throw new Error(`could not run ${ffmpeg}: ${asked.error.message}`);
  return asked.stdout;
}
