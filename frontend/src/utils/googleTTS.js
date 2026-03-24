// Google Cloud Text-to-Speech API utility
// This module calls the backend /api/tts endpoint

// Use relative URL to leverage Vite proxy, or full URL for production
const API_BASE_URL = ''; // Empty string uses relative path (/api/tts)

/**
 * Call backend Google TTS endpoint
 * @param {string} text - Text to convert to speech
 * @param {string} language - Language code (e.g., 'hi-IN', 'en-US')
 * @param {string} gender - Voice gender ('male' or 'female')
 * @returns {Promise<{success: boolean, audio?: string, error?: string}>}
 */
export async function generateGoogleSpeech(text, language = 'en-US', gender = 'female') {
  try {
    const response = await fetch(`${API_BASE_URL}/api/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        language,
        gender
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error || 'Failed to generate speech'
      };
    }

    const data = await response.json();
    
    if (data.audio) {
      return {
        success: true,
        audio: data.audio,
        language: data.language,
        voice: data.voice
      };
    } else {
      return {
        success: false,
        error: 'No audio data returned'
      };
    }
  } catch (error) {
    console.error('Google TTS error:', error);
    return {
      success: false,
      error: error.message || 'Network error'
    };
  }
}

/**
 * Play base64 audio data
 * @param {string} base64Audio - Base64 encoded audio data
 * @returns {HTMLAudioElement|null}
 */
export function playBase64Audio(base64Audio) {
  try {
    // Create audio context from base64
    const audioByteArray = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
    const audioBlob = new Blob([audioByteArray], { type: 'audio/mp3' });
    const audioUrl = URL.createObjectURL(audioBlob);
    
    const audio = new Audio(audioUrl);
    
    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
    };
    
    audio.onerror = (e) => {
      console.error('Audio playback error:', e);
      URL.revokeObjectURL(audioUrl);
    };
    
    audio.play();
    return audio;
  } catch (error) {
    console.error('Error playing audio:', error);
    return null;
  }
}

/**
 * Check if backend TTS is available
 * @returns {Promise<boolean>}
 */
export async function checkTTSAvailability() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export default {
  generateGoogleSpeech,
  playBase64Audio,
  checkTTSAvailability
};