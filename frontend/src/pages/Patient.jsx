import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Mic, 
  MicOff, 
  Trash2, 
  ArrowLeft, 
  Globe, 
  AlertCircle,
  Volume2,
  Send,
  Settings,
  MapPin,
  Plus,
  X,
  MessageSquare,
  LogOut
} from 'lucide-react';
import { startSpeechRecognition, stopSpeechRecognition, speakText, loadVoices, getVoiceDebugInfo, hasNativeVoice, isSpeaking as checkSpeaking } from '../utils/speech';
import { getIndianLanguages, getInternationalLanguages } from '../utils/language';
import { onAuthChange, signOutUser, auth } from '../utils/firebase';
import { generateGoogleSpeech, playBase64Audio } from '../utils/googleTTS';

function Patient() {
  const navigate = useNavigate();
  
  // Settings from localStorage
  const [selectedLanguage, setSelectedLanguage] = useState(localStorage.getItem('language') || 'en-US');
  const [voiceType, setVoiceType] = useState(localStorage.getItem('voice') || 'female');
  const [autoDispatch, setAutoDispatch] = useState(localStorage.getItem('autoDispatch') === 'true');
  const [autoTriggerTimeout, setAutoTriggerTimeout] = useState(parseInt(localStorage.getItem('autoTriggerTimeout')) || 20);
  const [useGoogleCloudTTS, setUseGoogleCloudTTS] = useState(localStorage.getItem('useGoogleCloudTTS') === 'true');
  
  // State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [inputText, setInputText] = useState('');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [indianLanguages] = useState(getIndianLanguages());
  const [internationalLanguages] = useState(getInternationalLanguages());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [emergencyTriggered, setEmergencyTriggered] = useState(false);
  const [activityStatus, setActivityStatus] = useState('Monitoring');
  const [newPhrase, setNewPhrase] = useState('');
  const [savedPhrases, setSavedPhrases] = useState([]);
  const [voiceWarning, setVoiceWarning] = useState('');
  const [showMotionModal, setShowMotionModal] = useState(false);
  const [pendingEmergency, setPendingEmergency] = useState(false);
  const [motionSensitivity, setMotionSensitivity] = useState(localStorage.getItem('motionSensitivity') || 'medium');
  const [motionAutoTrigger, setMotionAutoTrigger] = useState(localStorage.getItem('motionAutoTrigger') !== 'false');
  const [motionDelay, setMotionDelay] = useState(parseInt(localStorage.getItem('motionDelay')) || 5);
  
  // Timer refs
  const autoDispatchTimerRef = useRef(null);
  const motionCooldownRef = useRef(false);

  // Firebase auth state
  const [currentUser, setCurrentUser] = useState(null);

  // Initialize session ID
  useEffect(() => {
    let storedSessionId = localStorage.getItem('sessionId');
    if (!storedSessionId) {
      storedSessionId = Math.random().toString(36).substring(2, 10).toUpperCase();
      localStorage.setItem('sessionId', storedSessionId);
    }
    setSessionId(storedSessionId);
    
    // Load saved phrases
    const phrases = JSON.parse(localStorage.getItem('savedPhrases') || '[]');
    setSavedPhrases(phrases);
  }, []);

  // Listen for Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      if (!user) {
        // User signed out, navigate to login
        navigate('/login');
      } else {
        setCurrentUser(user);
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOutUser();
      // Clear local storage
      localStorage.removeItem('userRole');
      localStorage.removeItem('userType');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userUid');
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  // Load settings from localStorage
  useEffect(() => {
    const lang = localStorage.getItem('language');
    const voice = localStorage.getItem('voice');
    const auto = localStorage.getItem('autoDispatch');
    const autoTime = localStorage.getItem('autoTriggerTimeout');
    const sens = localStorage.getItem('motionSensitivity');
    const autoTrig = localStorage.getItem('motionAutoTrigger');
    const delay = localStorage.getItem('motionDelay');
    const googleTTS = localStorage.getItem('useGoogleCloudTTS');
    
    if (lang) setSelectedLanguage(lang);
    if (voice) setVoiceType(voice);
    if (auto) setAutoDispatch(auto === 'true');
    if (autoTime) setAutoTriggerTimeout(parseInt(autoTime));
    if (sens) setMotionSensitivity(sens);
    if (autoTrig) setMotionAutoTrigger(autoTrig !== 'false');
    if (delay) setMotionDelay(parseInt(delay));
    if (googleTTS) setUseGoogleCloudTTS(googleTTS === 'true');
    
    // Load voices for speech synthesis
    loadVoices();
  }, []);

  // Get location
  const getLocation = useCallback(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString()
          };
          setLocation(newLocation);
          setLocationError('');
          
          // Store location in localStorage for guardian to access
          localStorage.setItem('patientLocation', JSON.stringify(newLocation));
        },
        (error) => {
          setLocationError('Unable to get location');
          console.error('Location error:', error);
        }
      );
    } else {
      setLocationError('Geolocation not supported');
    }
  }, []);

  // Get location on mount and periodically
  useEffect(() => {
    getLocation();
    const locationInterval = setInterval(getLocation, 30000); // Update every 30 seconds
    return () => clearInterval(locationInterval);
  }, [getLocation]);

  // Cleanup function for speech recognition
  useEffect(() => {
    return () => {
      if (isListening) {
        stopSpeechRecognition();
      }
      if (autoDispatchTimerRef.current) {
        clearTimeout(autoDispatchTimerRef.current);
      }
    };
  }, []);

  // Motion-based fall detection
  useEffect(() => {
    // Get threshold based on sensitivity
    const getThreshold = () => {
      switch (motionSensitivity) {
        case 'low': return 30;
        case 'medium': return 20;
        case 'high': return 15;
        default: return 20;
      }
    };

    const handleMotion = (event) => {
      // Check if in cooldown period
      if (motionCooldownRef.current) return;

      const acc = event.acceleration || {};
      const x = Math.abs(acc.x || 0);
      const y = Math.abs(acc.y || 0);
      const z = Math.abs(acc.z || 0);
      
      // Calculate total acceleration
      const totalAcceleration = x + y + z;
      
      // Check if exceeds threshold (potential fall)
      if (totalAcceleration > getThreshold()) {
        if (motionAutoTrigger) {
          // Auto trigger after delay
          setTimeout(() => {
            triggerEmergency();
          }, motionDelay * 1000);
        } else {
          // Show confirmation modal
          setPendingEmergency(true);
          setShowMotionModal(true);
        }
        
        // Set cooldown to prevent repeated triggers
        motionCooldownRef.current = true;
        setTimeout(() => {
          motionCooldownRef.current = false;
        }, 5000);
      }
    };

    // Check if DeviceMotionEvent is available
    if (typeof DeviceMotionEvent !== 'undefined') {
      // Request permission for iOS 13+
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission()
          .then(response => {
            if (response === 'granted') {
              window.addEventListener('devicemotion', handleMotion);
            }
          })
          .catch(console.error);
      } else {
        window.addEventListener('devicemotion', handleMotion);
      }
    }

    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [motionSensitivity, motionAutoTrigger, motionDelay]);

  // Auto dispatch effect
  useEffect(() => {
    if (autoDispatch && inputText.trim()) {
      if (autoDispatchTimerRef.current) {
        clearTimeout(autoDispatchTimerRef.current);
      }
      
      autoDispatchTimerRef.current = setTimeout(() => {
        speakMessage(inputText);
        setInputText('');
      }, autoTriggerTimeout * 1000);
      
      return () => {
        if (autoDispatchTimerRef.current) {
          clearTimeout(autoDispatchTimerRef.current);
        }
      };
    }
  }, [inputText, autoDispatch, autoTriggerTimeout]);

  // Speak function
  const speakMessage = useCallback(async (text) => {
    if (!text) return;
    
    // Store message for guardian
    const messageData = {
      sessionId,
      message: text,
      timestamp: new Date().toISOString(),
      location: location
    };
    
    // Store in localStorage (simulating backend)
    const messages = JSON.parse(localStorage.getItem('patientMessages') || '[]');
    messages.push(messageData);
    localStorage.setItem('patientMessages', JSON.stringify(messages));
    
    // Use Google Cloud TTS if enabled
    if (useGoogleCloudTTS) {
      setIsSpeaking(true);
      try {
        const result = await generateGoogleSpeech(text, selectedLanguage, voiceType);
        if (result.success && result.audio) {
          playBase64Audio(result.audio);
        } else {
          // Fallback to browser TTS if Google TTS fails
          console.warn('Google TTS failed, falling back to browser TTS:', result.error);
          speakWithBrowserTTS(text);
        }
      } catch (error) {
        console.error('Google TTS error:', error);
        speakWithBrowserTTS(text);
      }
    } else {
      // Use browser's native TTS
      speakWithBrowserTTS(text);
    }
  }, [selectedLanguage, voiceType, sessionId, location, useGoogleCloudTTS]);

  // Helper function for browser TTS
  const speakWithBrowserTTS = (text) => {
    if ('speechSynthesis' in window) {
      // Check if native voice available
      const hasNative = hasNativeVoice(selectedLanguage);
      let warning = '';
      
      if (!hasNative) {
        warning = 'Native voice not available, using closest match';
        setVoiceWarning(warning);
        setTimeout(() => setVoiceWarning(''), 3000);
      }

      speakText(text, selectedLanguage, voiceType, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false)
      });
    }
  };

  // Handle speech recognition
  const handleStartListening = () => {
    setIsListening(true);
    startSpeechRecognition(selectedLanguage, (result) => {
      setTranscript(prev => prev + ' ' + result);
    });
  };

  const handleStopListening = () => {
    setIsListening(false);
    stopSpeechRecognition();
  };

  const handleClear = () => {
    setTranscript('');
    setInputText('');
  };

  // Trigger emergency alert
  const triggerEmergency = useCallback(() => {
    setEmergencyTriggered(true);
    
    const emergencyData = {
      sessionId,
      type: 'emergency',
      message: 'Emergency alert triggered - possible fall detected',
      timestamp: new Date().toISOString(),
      location: location
    };
    
    // Store emergency for guardian
    const emergencies = JSON.parse(localStorage.getItem('emergencies') || '[]');
    emergencies.push(emergencyData);
    localStorage.setItem('emergencies', JSON.stringify(emergencies));
    
    // Speak emergency message
    speakMessage('Emergency! I need help!');
    
    setTimeout(() => setEmergencyTriggered(false), 5000);
  }, [sessionId, location, speakMessage]);

  // Handle confirmed emergency from modal
  const handleConfirmEmergency = () => {
    setShowMotionModal(false);
    setPendingEmergency(false);
    triggerEmergency();
  };

  // Handle cancel emergency from modal
  const handleCancelEmergency = () => {
    setShowMotionModal(false);
    setPendingEmergency(false);
  };

  const handleSpeak = () => {
    if (transcript) {
      speakMessage(transcript);
      setTranscript('');
    }
  };

  const handleManualSend = () => {
    if (inputText.trim()) {
      speakMessage(inputText);
      setInputText('');
      // Clear auto dispatch timer when user manually sends
      if (autoDispatchTimerRef.current) {
        clearTimeout(autoDispatchTimerRef.current);
        autoDispatchTimerRef.current = null;
      }
    }
  };

  const handleSavePhrase = () => {
    if (newPhrase.trim()) {
      const updatedPhrases = [...savedPhrases, newPhrase.trim()];
      setSavedPhrases(updatedPhrases);
      localStorage.setItem('savedPhrases', JSON.stringify(updatedPhrases));
      setNewPhrase('');
    }
  };

  const handlePlayPhrase = (phrase) => {
    speakMessage(phrase);
  };

  const handleDeletePhrase = (index) => {
    const updatedPhrases = savedPhrases.filter((_, i) => i !== index);
    setSavedPhrases(updatedPhrases);
    localStorage.setItem('savedPhrases', JSON.stringify(updatedPhrases));
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/role-select')}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Patient Mode
          </h2>
          <div className="flex items-center gap-2">
            {location && (
              <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <MapPin className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              </div>
            )}
            <button
              onClick={handleSignOut}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
              title="Sign out"
            >
              <LogOut className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <button
              onClick={() => navigate('/settings')}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
            >
              <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
        
        {/* Session ID & Status */}
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-gray-400">Session:</span>
            <span className="font-mono text-sm font-bold text-gray-700 dark:text-gray-300">{sessionId}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${emergencyTriggered ? 'bg-red-500 animate-pulse' : activityStatus === 'Active' ? 'bg-green-500' : 'bg-yellow-500'}`} />
            <span className={`text-xs ${emergencyTriggered ? 'text-red-500 font-semibold' : 'text-gray-500 dark:text-gray-400'}`}>
              {emergencyTriggered ? 'EMERGENCY' : activityStatus}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 py-6 flex flex-col gap-6 overflow-y-auto">
        
        {/* Language Selector */}
        <div className="relative">
          <button
            onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
            className="w-full input-field flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              {selectedLanguage === 'en-US' || selectedLanguage === 'en-GB' 
                ? 'English (Universal)'
                : indianLanguages.find(l => l.code === selectedLanguage)?.name 
                  || internationalLanguages.find(l => l.code === selectedLanguage)?.name 
                  || 'Select Language'
              }
            </span>
            <svg 
              className={`w-5 h-5 transition-transform ${showLanguageDropdown ? 'rotate-180' : ''}`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          {showLanguageDropdown && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg z-10 max-h-64 overflow-y-auto">
              <div className="border-b border-gray-200 dark:border-gray-700">
                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase bg-gray-50 dark:bg-gray-800">
                  Indian Languages
                </div>
                {indianLanguages.map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setSelectedLanguage(lang.code);
                      localStorage.setItem('language', lang.code);
                      setShowLanguageDropdown(false);
                    }}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-800 ${
                      selectedLanguage === lang.code ? 'bg-gray-100 dark:bg-gray-800 font-semibold' : ''
                    }`}
                  >
                    {lang.name}
                  </button>
                ))}
              </div>
              
              <div>
                <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase bg-gray-50 dark:bg-gray-800">
                  International Languages
                </div>
                {internationalLanguages.map(lang => (
                  <button
                    key={lang.code}
                    onClick={() => {
                      setSelectedLanguage(lang.code);
                      localStorage.setItem('language', lang.code);
                      setShowLanguageDropdown(false);
                    }}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-800 ${
                      selectedLanguage === lang.code ? 'bg-gray-100 dark:bg-gray-800 font-semibold' : ''
                    }`}
                  >
                    {lang.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Manual Text Input */}
        <div className="card p-4">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
            Type Your Message
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Type here..."
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
              }}
              onKeyPress={(e) => e.key === 'Enter' && handleManualSend()}
              className="input-field flex-1"
            />
            <button
              onClick={handleManualSend}
              disabled={!inputText.trim() || isSpeaking}
              className="btn-primary px-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          {autoDispatch && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Auto-send after {autoTriggerTimeout}s of typing
            </p>
          )}
        </div>

        {/* Saved Phrases */}
        <div className="card p-4">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Saved Phrases
          </h3>
          
          {/* Add New Phrase */}
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="Add new phrase..."
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSavePhrase()}
              className="input-field flex-1"
            />
            <button
              onClick={handleSavePhrase}
              disabled={!newPhrase.trim()}
              className="btn-primary px-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Phrase List */}
          {savedPhrases.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {savedPhrases.map((phrase, index) => (
                <div
                  key={index}
                  className="group flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-full px-3 py-2 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  <button
                    onClick={() => handlePlayPhrase(phrase)}
                    className="text-sm text-gray-900 dark:text-white font-medium"
                  >
                    {phrase}
                  </button>
                  <button
                    onClick={() => handleDeletePhrase(index)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-300 dark:hover:bg-gray-600 rounded-full transition-all"
                  >
                    <X className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-2">
              No saved phrases yet. Add one above!
            </p>
          )}
        </div>

        {/* Emergency Button */}
        <button
          onClick={triggerEmergency}
          className={`w-full py-4 rounded-2xl border-4 font-bold text-lg hover:scale-[1.02] active:scale-[0.98] transition-transform ${
            emergencyTriggered
              ? 'border-red-500 bg-red-500 text-white animate-pulse'
              : 'border-black dark:border-white bg-black dark:bg-white text-white dark:text-black'
          }`}
        >
          <span className="flex items-center justify-center gap-2">
            <AlertCircle className="w-6 h-6" />
            EMERGENCY
          </span>
        </button>

        {/* Speech Controls */}
        <div className="flex gap-3">
          {!isListening ? (
            <button
              onClick={handleStartListening}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              <Mic className="w-5 h-5" />
              <span>Start Speaking</span>
            </button>
          ) : (
            <button
              onClick={handleStopListening}
              className="btn-secondary flex-1 flex items-center justify-center gap-2"
            >
              <MicOff className="w-5 h-5" />
              <span>Stop</span>
            </button>
          )}
          
          <button
            onClick={handleClear}
            className="btn-secondary px-4"
          >
            <Trash2 className="w-5 h-5" />
          </button>

          <button
            onClick={handleSpeak}
            disabled={!transcript || isSpeaking}
            className="btn-secondary px-4 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Volume2 className={`w-5 h-5 ${isSpeaking ? 'animate-pulse' : ''}`} />
          </button>
        </div>

        {/* Listening Indicator */}
        {isListening && (
          <div className="flex items-center justify-center gap-2 py-2">
            <div className="w-3 h-3 bg-black dark:bg-white rounded-full animate-pulse" />
            <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Listening...
            </span>
          </div>
        )}

        {/* Transcript Container */}
        <div className="flex-1">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
            Your Speech
          </h3>
          <div className="card p-4 min-h-[150px]">
            <p className={`text-lg leading-relaxed ${
              transcript ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'
            }`}>
              {transcript || 'Start speaking to see your text here...'}
            </p>
          </div>
        </div>

        {/* Location Info */}
        {location && (
          <div className="text-xs text-center text-gray-400 dark:text-gray-500">
            Location: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
          </div>
        )}
        {locationError && (
          <div className="text-xs text-center text-red-500">
            {locationError}
          </div>
        )}
        {voiceWarning && (
          <div className="text-xs text-center text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 py-2 px-4 rounded-xl">
            {voiceWarning}
          </div>
        )}
      </main>

      {/* Motion Detection Confirmation Modal */}
      {showMotionModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-sm mx-4 shadow-xl">
            <div className="text-center">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                Sudden Movement Detected
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                A sudden movement was detected. Send emergency alert to your guardian?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={handleCancelEmergency}
                  className="flex-1 px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmEmergency}
                  className="flex-1 px-4 py-3 rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
                >
                  Yes, Send Alert
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Patient;
