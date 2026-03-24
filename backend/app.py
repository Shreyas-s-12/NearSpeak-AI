"""
NearSpeak Backend - Flask Application
Google Text-to-Speech Integration

================================================================================
CREDENTIALS CONFIGURATION - IMPORTANT
================================================================================

You must configure Google Cloud credentials before using TTS. Choose ONE method:

Option A (Recommended - Environment Variable):
1. Download your service account JSON from Google Cloud Console
2. Save it as 'credentials.json' in the backend folder
3. Set environment variable:
   - Windows CMD: set GOOGLE_APPLICATION_CREDENTIALS=credentials.json
   - Windows PowerShell: $env:GOOGLE_APPLICATION_CREDENTIALS="credentials.json"
   - Linux/Mac: export GOOGLE_APPLICATION_CREDENTIALS="/path/to/credentials.json"

Option B (Manual Path in Code - for local dev only):
   Uncomment the line below and set your credentials file path:
   # os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "path/to/your/credentials.json"

IMPORTANT: 
- Never commit credentials.json to version control!
- Add credentials.json to .gitignore (already configured)
- The service account needs "Cloud Text-to-Speech API" enabled in Google Cloud Console

================================================================================
"""

import sys
import os
import base64

# ============================================================================
# CREDENTIALS CONFIGURATION - See documentation above
# ============================================================================

# Option B: Uncomment if you want to set credentials path manually
# os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "credentials.json"

# Add current directory to path for imports (for utils module)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from flask import Flask, request, jsonify
from flask_cors import CORS

# Import Google TTS libraries
try:
    from google.cloud import texttospeech
    GOOGLE_TTS_AVAILABLE = True
except ImportError:
    GOOGLE_TTS_AVAILABLE = False
    print("WARNING: google-cloud-texttospeech not installed. Run: pip install google-cloud-texttospeech")

from utils.logic import process_speech, create_session, join_session, send_message

app = Flask(__name__)
CORS(app)

# In-memory storage for sessions (replace with database in production)
sessions = {}

# =============================================================================
# VOICE MAPPING CONFIGURATION
# =============================================================================
# Maps language + gender to Google TTS voice names
# Format: {language_code: {gender: voice_name}}

VOICE_MAPPING = {
    # Hindi
    'hi-IN': {
        'male': 'hi-IN-Wavenet-A',
        'female': 'hi-IN-Wavenet-D'
    },
    # English (US)
    'en-US': {
        'male': 'en-US-Wavenet-D',
        'female': 'en-US-Wavenet-F'
    },
    # Tamil (India)
    'ta-IN': {
        'male': 'ta-IN-Wavenet-A',
        'female': 'ta-IN-Wavenet-B'
    },
    # Telugu (India)
    'te-IN': {
        'male': 'te-IN-Wavenet-A',
        'female': 'te-IN-Wavenet-B'
    },
    # Kannada (India)
    'kn-IN': {
        'male': 'kn-IN-Wavenet-A',
        'female': 'kn-IN-Wavenet-B'
    },
    # Malayalam (India)
    'ml-IN': {
        'male': 'ml-IN-Wavenet-A',
        'female': 'ml-IN-Wavenet-B'
    },
    # Bengali (India)
    'bn-IN': {
        'male': 'bn-IN-Wavenet-A',
        'female': 'bn-IN-Wavenet-B'
    }
}

# Fallback configuration for invalid language/gender
DEFAULT_VOICE = {
    'language': 'en-US',
    'voice_name': 'en-US-Wavenet-D'
}


def get_voice_config(language, gender):
    """
    Get voice configuration for given language and gender.
    
    Args:
        language: Language code (e.g., 'hi-IN', 'en-US')
        gender: 'male' or 'female'
    
    Returns:
        dict with language_code and voice_name
    """
    # Normalize gender
    gender = gender.lower() if gender else 'male'
    if gender not in ['male', 'female']:
        gender = 'male'
    
    # Normalize language code
    language = language.strip() if language else 'en-US'
    
    # Check if we have a mapping for this language
    if language in VOICE_MAPPING:
        voice_name = VOICE_MAPPING[language].get(gender, VOICE_MAPPING[language]['male'])
        return {
            'language_code': language,
            'voice_name': voice_name
        }
    
    # Fallback to English if language not found
    return DEFAULT_VOICE.copy()


def check_credentials():
    """
    Check if Google credentials are properly configured.
    
    Returns:
        tuple: (is_configured: bool, error_message: str or None)
    """
    if not GOOGLE_TTS_AVAILABLE:
        return False, "Google TTS library not installed"
    
    cred_path = os.environ.get('GOOGLE_APPLICATION_CREDENTIALS')
    
    if not cred_path:
        return False, "Google credentials not configured. Set GOOGLE_APPLICATION_CREDENTIALS environment variable or see documentation in app.py"
    
    if not os.path.exists(cred_path):
        return False, f"Credentials file not found: {cred_path}"
    
    return True, None


# =============================================================================
# ROUTES
# =============================================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'service': 'Near Speak API'})


@app.route('/api/speech/process', methods=['POST'])
def process_speech_endpoint():
    """Process speech to text"""
    data = request.json
    text = data.get('text', '')
    language = data.get('language', 'en-US')
    
    if not text:
        return jsonify({'error': 'No text provided'}), 400
    
    result = process_speech(text, language)
    return jsonify(result)


@app.route('/api/tts', methods=['POST'])
def text_to_speech_endpoint():
    """
    Google Text-to-Speech endpoint.
    
    Input JSON:
    {
        "text": "I need water",
        "language": "hi-IN",  // Optional, defaults to en-US
        "gender": "female"    // Optional, defaults to male
    }
    
    Returns:
    {
        "audio": "base64_encoded_audio_data"
    }
    """
    # Check if Google TTS is available
    if not GOOGLE_TTS_AVAILABLE:
        return jsonify({
            'error': 'Google TTS not available. Install: pip install google-cloud-texttospeech'
        }), 500
    
    # Check credentials
    is_configured, error_msg = check_credentials()
    if not is_configured:
        return jsonify({'error': error_msg}), 401
    
    # Get request data
    data = request.json
    text = data.get('text', '').strip()
    language = data.get('language', 'en-US')
    gender = data.get('gender', 'male')
    
    # Validate input
    if not text:
        return jsonify({'error': 'No text provided'}), 400
    
    if len(text) > 5000:
        return jsonify({'error': 'Text too long (max 5000 characters)'}), 400
    
    # Get voice configuration
    voice_config = get_voice_config(language, gender)
    
    try:
        # Initialize Google TTS client
        client = texttospeech.TextToSpeechClient()
        
        # Set the text input
        synthesis_input = texttospeech.SynthesisInput(text=text)
        
        # Configure voice parameters
        voice = texttospeech.VoiceSelectionParams(
            language_code=voice_config['language_code'],
            name=voice_config['voice_name']
        )
        
        # Configure audio output (MP3)
        audio_config = texttospeech.AudioConfig(
            audio_encoding=texttospeech.AudioEncoding.MP3
        )
        
        # Generate speech
        response = client.synthesize_speech(
            input=synthesis_input,
            voice=voice,
            audio_config=audio_config
        )
        
        # Encode audio to base64
        audio_base64 = base64.b64encode(response.audio_content).decode('utf-8')
        
        return jsonify({
            'audio': audio_base64,
            'language': voice_config['language_code'],
            'voice': voice_config['voice_name']
        })
        
    except Exception as e:
        return jsonify({
            'error': f'TTS generation failed: {str(e)}'
        }), 500


@app.route('/api/session/create', methods=['POST'])
def create_session_endpoint():
    """Create a new communication session"""
    data = request.json
    session_id = create_session(data.get('patient_name', 'Anonymous'))
    
    sessions[session_id] = {
        'id': session_id,
        'patient_name': data.get('patient_name', 'Anonymous'),
        'messages': [],
        'created_at': None
    }
    
    return jsonify({'session_id': session_id})


@app.route('/api/session/<session_id>/join', methods=['POST'])
def join_session_endpoint(session_id):
    """Join an existing session as guardian"""
    data = request.json
    
    if session_id not in sessions:
        return jsonify({'error': 'Session not found'}), 404
    
    guardian_name = data.get('guardian_name', 'Guardian')
    result = join_session(session_id, guardian_name)
    return jsonify(result)


@app.route('/api/session/<session_id>/message', methods=['POST'])
def send_message_endpoint(session_id):
    """Send a message to a session"""
    data = request.json
    
    if session_id not in sessions:
        return jsonify({'error': 'Session not found'}), 404
    
    message = data.get('message', '')
    sender = data.get('sender', 'unknown')
    
    if not message:
        return jsonify({'error': 'No message provided'}), 400
    
    result = send_message(session_id, sender, message)
    return jsonify(result)


@app.route('/api/session/<session_id>/messages', methods=['GET'])
def get_messages_endpoint(session_id):
    """Get all messages from a session"""
    
    if session_id not in sessions:
        return jsonify({'error': 'Session not found'}), 404
    
    return jsonify({'messages': sessions[session_id]['messages']})


if __name__ == '__main__':
    app.run(debug=True, port=5000)
