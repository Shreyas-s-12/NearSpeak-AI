// Language code mapping for better voice matching
const LANGUAGE_CODE_MAP = {
  'en-US': 'en-US',
  'en-GB': 'en-GB',
  'hi-IN': 'hi-IN',
  'kn-IN': 'kn-IN',
  'te-IN': 'te-IN',
  'ta-IN': 'ta-IN',
  'ml-IN': 'ml-IN',
  'bn-IN': 'bn-IN',
  'gu-IN': 'gu-IN',
  'mr-IN': 'mr-IN',
  'pa-IN': 'pa-IN',
  'as-IN': 'as-IN'
};

// Store available voices
let voices = [];
let voicesLoaded = false;

/**
 * Load available voices from browser
 * @returns {Promise<Array>} Available voices
 */
export function loadVoices() {
  return new Promise((resolve) => {
    if (voicesLoaded) {
      resolve(voices);
      return;
    }

    const loadCallback = () => {
      voices = speechSynthesis.getVoices() || [];
      voicesLoaded = true;
      speechSynthesis.onvoiceschanged = null;
      resolve(voices);
    };

    if (speechSynthesis.getVoices().length > 0) {
      loadCallback();
    } else {
      speechSynthesis.onvoiceschanged = loadCallback;
      // Fallback timeout
      setTimeout(loadCallback, 100);
    }
  });
}

/**
 * Get the best available voice for a language and gender
 * @param {string} languageCode - Language code (e.g., 'hi-IN')
 * @param {string} gender - 'male' or 'female'
 * @returns {Object|null} Best matching voice or null
 */
export function getBestVoice(languageCode, gender = 'female') {
  // Ensure voices are loaded
  if (!voicesLoaded) {
    loadVoices();
  }

  const normalizedLang = LANGUAGE_CODE_MAP[languageCode] || languageCode;
  const langPrefix = normalizedLang.split('-')[0];
  
  // Step 1: Filter voices by language
  let languageVoices = voices.filter(v => 
    v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()) ||
    v.lang.toLowerCase() === normalizedLang.toLowerCase()
  );

  // Step 2: Try to match gender
  if (gender && languageVoices.length > 0) {
    const genderLower = gender.toLowerCase();
    const genderMatch = languageVoices.filter(v => {
      const nameLower = v.name.toLowerCase();
      return nameLower.includes(genderLower);
    });
    
    if (genderMatch.length > 0) {
      return genderMatch[0];
    }
  }

  // Step 3: Fallback to any voice in that language
  if (languageVoices.length > 0) {
    return languageVoices[0];
  }

  // Step 4: Fallback to English voice
  const englishVoices = voices.filter(v => 
    v.lang.toLowerCase().startsWith('en')
  );
  
  if (englishVoices.length > 0) {
    // Try to match gender with English voices
    const genderLower = gender?.toLowerCase() || 'female';
    const genderMatch = englishVoices.filter(v => 
      v.name.toLowerCase().includes(genderLower)
    );
    return genderMatch[0] || englishVoices[0];
  }

  // Step 5: Last resort - any available voice
  return voices[0] || null;
}

/**
 * Check if native voice is available for language
 * @param {string} languageCode - Language code
 * @returns {boolean}
 */
export function hasNativeVoice(languageCode) {
  if (!voicesLoaded) loadVoices();
  
  const langPrefix = languageCode.split('-')[0];
  return voices.some(v => 
    v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())
  );
}

/**
 * Get voice information for debugging
 * @param {string} languageCode - Language code
 * @param {string} gender - Gender selection
 * @returns {Object} Debug info
 */
export function getVoiceDebugInfo(languageCode, gender) {
  const selectedVoice = getBestVoice(languageCode, gender);
  const hasNative = hasNativeVoice(languageCode);
  
  return {
    language: languageCode,
    gender: gender,
    selectedVoice: selectedVoice?.name || 'None',
    selectedLang: selectedVoice?.lang || 'None',
    hasNativeVoice: hasNative,
    totalVoices: voices.length,
    availableLanguages: [...new Set(voices.map(v => v.lang.split('-')[0]))]
  };
}

/**
 * Speak text with proper voice selection and tone
 * @param {string} text - Text to speak
 * @param {string} languageCode - Language code
 * @param {string} gender - 'male' or 'female'
 * @param {string} tone - 'calm' or 'urgent'
 * @param {Object} recordings - Custom recordings object
 * @param {Object} callbacks - { onStart, onEnd, onError }
 * @returns {SpeechSynthesisUtterance|null}
 */
export function speakText(text, languageCode = 'en-US', gender = 'female', tone = 'calm', recordings = null, callbacks = {}) {
  // Check for recording first (playback priority)
  if (recordings && typeof recordings === 'object') {
    const recordingKey = Object.keys(recordings).find(key => 
      text.toLowerCase().includes(key.toLowerCase())
    );
    if (recordingKey && recordings[recordingKey]) {
      console.log('Playing recorded voice for:', recordingKey);
      const audio = new Audio(recordings[recordingKey]);
      audio.onplay = () => callbacks.onStart?.();
      audio.onended = () => callbacks.onEnd?.();
      audio.onerror = (e) => callbacks.onError?.(e);
      audio.play();
      return null;
    }
  }

  if (!('speechSynthesis' in window)) {
    console.error('Speech synthesis not supported');
    callbacks.onError?.('Speech synthesis not supported');
    return null;
  }

  // Stop any ongoing speech
  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = getBestVoice(languageCode, gender);

  // Set language and voice
  utterance.lang = languageCode;
  if (voice) {
    utterance.voice = voice;
  }

  // Configure speech parameters based on tone
  // Tone affects pitch and rate
  const toneSettings = {
    calm: { rate: 0.85, pitch: gender === 'female' ? 1.0 : 0.9 },
    urgent: { rate: 1.1, pitch: gender === 'female' ? 1.2 : 1.1 }
  };
  
  const settings = toneSettings[tone] || toneSettings.calm;
  utterance.rate = settings.rate;
  utterance.pitch = settings.pitch;
  utterance.volume = 1;

  // Event handlers
  utterance.onstart = () => {
    callbacks.onStart?.();
  };

  utterance.onend = () => {
    callbacks.onEnd?.();
  };

  utterance.onerror = (event) => {
    console.error('Speech synthesis error:', event.error);
    callbacks.onError?.(event.error);
  };

  speechSynthesis.speak(utterance);
  return utterance;
}

/**
 * Stop speaking
 */
export function stopSpeaking() {
  if ('speechSynthesis' in window) {
    speechSynthesis.cancel();
  }
}

/**
 * Check if currently speaking
 * @returns {boolean}
 */
export function isSpeaking() {
  return 'speechSynthesis' in window && speechSynthesis.speaking;
}

// Initialize voices on module load
loadVoices();

// Speech Recognition
let recognition = null;

/**
 * Initialize speech recognition
 * @param {string} language - Language code (e.g., 'en-US')
 * @param {function} onResult - Callback function for recognition results
 */
export function startSpeechRecognition(language, onResult) {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    console.error('Speech recognition not supported in this browser');
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = language;

  recognition.onresult = (event) => {
    const current = event.resultIndex;
    const transcript = event.results[current][0].transcript;
    onResult(transcript);
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
  };

  recognition.onend = () => {
    console.log('Speech recognition ended');
  };

  recognition.start();
}

/**
 * Stop speech recognition
 */
export function stopSpeechRecognition() {
  if (recognition) {
    recognition.stop();
    recognition = null;
  }
}

/**
 * Check if speech recognition is supported
 * @returns {boolean}
 */
export function isSpeechRecognitionSupported() {
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
}
