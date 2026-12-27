// DSH Go 8e53045, companion_voice_source.dart (extract)
List<double>? companionLoudness(Uint8List wav, {int frameMs = 40}) {
  if (companionAudioKind(wav) != 'wav') return null;
  final data = ByteData.sublistView(wav);
  int? channels;
  int? rate;
  int? bits;
  var offset = 12;
  int? start;
  int? length;
  while (offset + 8 <= wav.length) {
    final id = ascii.decode(wav.sublist(offset, offset + 4), allowInvalid: true);
    var size = data.getUint32(offset + 4, Endian.little);
    final body = offset + 8;
    if (id == 'fmt ' && body + 16 <= wav.length) {
      if (data.getUint16(body, Endian.little) != 1) return null; // Not PCM.
      channels = data.getUint16(body + 2, Endian.little);
      rate = data.getUint32(body + 4, Endian.little);
      bits = data.getUint16(body + 14, Endian.little);
    } else if (id == 'data') {
      start = body;
      // Streaming servers write a placeholder size: take what is there.
      if (size == 0 || size == 0xFFFFFFFF || body + size > wav.length) size = wav.length - body;
      length = size;
      break;
    }
    offset = body + size + (size.isOdd ? 1 : 0);
  }
  if (channels == null || rate == null || bits != 16 || start == null || length == null || channels == 0) return null;
  final frameSamples = max(1, rate * frameMs ~/ 1000);
  final stride = 2 * channels;
  final count = length ~/ stride;
  final levels = <double>[];
  for (var first = 0; first < count; first += frameSamples) {
    var sum = 0.0;
    final last = min(count, first + frameSamples);
    final end = start + last * stride;
    for (var at = start + first * stride; at < end; at += 2) {
      final sample = data.getInt16(at, Endian.little) / 32768.0;
      sum += sample * sample;
    }
    levels.add(sqrt(sum / ((last - first) * channels)));
  }
  final peak = levels.fold<double>(0, max);
  if (peak < 1e-4) return List.filled(levels.length, 0);
  return [
    for (final level in levels)
      // Quiet breaths stay closed; speech opens it, never all the way.
      level / peak < 0.12 ? 0 : (pow(level / peak, 0.7) * 0.9).toDouble(),
  ];
}
