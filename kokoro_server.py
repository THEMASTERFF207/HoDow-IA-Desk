"""
HoDow IA - Kokoro TTS Backend Server
3 Premium Female Voices: Nicole, Sarah (Kokoro) + Elena (Edge TTS)
"""

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from kokoro import KPipeline
import soundfile as sf
import numpy as np
import io
import os
import tempfile
import logging
import asyncio

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

logger.info("Initializing Kokoro pipelines...")
pipelines = {}
try:
    pipelines['a'] = KPipeline(lang_code='a')
    logger.info("American English Kokoro pipeline loaded.")
except Exception as e:
    logger.warning(f"Could not load American English pipeline: {e}")

try:
    import edge_tts
    EDGE_TTS_AVAILABLE = True
    logger.info("Edge TTS loaded for Elena (Argentine Spanish).")
except ImportError:
    EDGE_TTS_AVAILABLE = False
    logger.warning("Edge TTS not available. Elena voice will fallback to Kokoro Spanish.")

VOICES = {
    # American English (Kokoro)
    "nicole": {"id": "af_nicole", "lang": "en-US", "lang_code": "a", "name": "Nicole", "gender": "Femenina", "region": "US", "engine": "kokoro"},
    "sarah": {"id": "af_sarah", "lang": "en-US", "lang_code": "a", "name": "Sarah", "gender": "Femenina", "region": "US", "engine": "kokoro"},

    # Argentine Spanish (Edge TTS - Microsoft Neural)
    "elena": {"id": "es-AR-ElenaNeural", "lang": "es-AR", "lang_code": "e", "name": "Elena", "gender": "Femenina", "region": "Argentina", "engine": "edge-tts"},
}


async def generate_edge_tts(text: str, voice_id: str, speed: float) -> str:
    """Generate audio using Edge TTS and return temp file path."""
    communicate = edge_tts.Communicate(text, voice_id, rate=f"+{int((speed - 1.0) * 100)}%")
    temp_file = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
    temp_file.close()

    await communicate.save(temp_file.name)
    return temp_file.name


def generate_edge_tts_sync(text: str, voice_id: str, speed: float) -> str:
    """Sync wrapper for Edge TTS generation."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(generate_edge_tts(text, voice_id, speed))
    finally:
        loop.close()


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok",
        "service": "Kokoro TTS",
        "voices_count": len(VOICES),
        "voices": list(VOICES.keys()),
        "edge_tts_available": EDGE_TTS_AVAILABLE
    })


@app.route('/api/voices', methods=['GET'])
def get_voices():
    return jsonify({"voices": VOICES})


@app.route('/api/tts', methods=['POST'])
def text_to_speech():
    try:
        data = request.get_json()
        text = data.get('text', '')
        voice_key = data.get('voice', 'nicole')
        speed = data.get('speed', 1.0)

        if not text:
            return jsonify({"error": "No text provided"}), 400

        voice_meta = VOICES.get(voice_key, VOICES["nicole"])
        voice_id = voice_meta["id"]
        lang_code = voice_meta.get("lang_code", "a")
        engine = voice_meta.get("engine", "kokoro")

        logger.info(f"Generating TTS: voice_key={voice_key}, voice_id={voice_id}, engine={engine}, speed={speed}, text={text[:50]}...")

        # Edge TTS path for Elena
        if engine == "edge-tts" and EDGE_TTS_AVAILABLE:
            try:
                temp_path = generate_edge_tts_sync(text, voice_id, speed)
                logger.info(f"Edge TTS audio generated: {voice_id}")
                return send_file(
                    temp_path,
                    mimetype='audio/wav',
                    as_attachment=True,
                    download_name='kokoro_output.wav'
                )
            except Exception as e:
                logger.warning(f"Edge TTS failed for {voice_id}, falling back to Kokoro: {e}")

        # Kokoro path
        pipeline = pipelines.get(lang_code, list(pipelines.values())[0] if pipelines else None)

        audio_chunks = []
        if pipeline:
            try:
                for gs, ps, audio in pipeline(text, voice=voice_id, speed=speed):
                    if audio is not None:
                        audio_chunks.append(audio.numpy())
            except Exception as pe:
                logger.warning(f"Pipeline generation exception for {voice_id}, falling back: {pe}")
                default_pipeline = list(pipelines.values())[0]
                for gs, ps, audio in default_pipeline(text, voice="af_nicole", speed=speed):
                    if audio is not None:
                        audio_chunks.append(audio.numpy())

        if not audio_chunks:
            return jsonify({"error": "Failed to generate audio"}), 500

        full_audio = np.concatenate(audio_chunks)

        temp_file = tempfile.NamedTemporaryFile(suffix='.wav', delete=False)
        sf.write(temp_file.name, full_audio, 24000)
        temp_file.close()

        logger.info(f"Audio generated successfully: {len(full_audio)/24000:.2f}s")

        return send_file(
            temp_file.name,
            mimetype='audio/wav',
            as_attachment=True,
            download_name='kokoro_output.wav'
        )

    except Exception as e:
        logger.error(f"TTS Error: {e}")
        return jsonify({"error": str(e)}), 500


if __name__ == '__main__':
    print("=" * 60)
    print(f"  HoDow IA - Kokoro TTS Server ({len(VOICES)} Voices)")
    print(f"  Voices: {', '.join(VOICES.keys())}")
    print(f"  Edge TTS: {'Available' if EDGE_TTS_AVAILABLE else 'Not Available'}")
    print("  Port: 5000")
    print("=" * 60)
    app.run(host='0.0.0.0', port=5000, debug=False)
