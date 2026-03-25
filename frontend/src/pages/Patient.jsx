import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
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
  LogOut,
  Play,
  Zap,
  Navigation
} from 'lucide-react';
import { speakText, loadVoices, getVoiceDebugInfo, hasNativeVoice, isSpeaking as checkSpeaking } from '../utils/speech';
import { getIndianLanguages, getInternationalLanguages } from '../utils/language';
import { onAuthChange, signOutUser, auth } from '../utils/firebase';
import { generateGoogleSpeech, playBase64Audio } from '../utils/googleTTS';

function Patient() {
  const navigate = useNavigate();
  
  // Debug log
  console.log('Patient loaded successfully');
  
  // Settings from localStorage
  const [selectedLanguage, setSelectedLanguage] = useState(localStorage.getItem('language') || 'en-US');
  const [voiceType, setVoiceType] = useState(localStorage.getItem('voice') || 'female');
  const [voiceTone, setVoiceTone] = useState(localStorage.getItem('tone') || 'calm');
  const [voiceRecordings, setVoiceRecordings] = useState(() => {
    const saved = localStorage.getItem('voiceRecordings');
    return saved ? JSON.parse(saved) : null;
  });
  const [autoDispatch, setAutoDispatch] = useState(localStorage.getItem('autoDispatch') === 'true');
  const [autoTriggerTimeout, setAutoTriggerTimeout] = useState(parseInt(localStorage.getItem('autoTriggerTimeout')) || 20);
  const [useGoogleCloudTTS, setUseGoogleCloudTTS] = useState(localStorage.getItem('useGoogleCloudTTS') === 'true');
  
  // State
  const [inputText, setInputText] = useState('');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [indianLanguages] = useState(getIndianLanguages());
  const [internationalLanguages] = useState(getInternationalLanguages());
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [emergencyTriggered, setEmergencyTriggered] = useState(false);
  const [gestureDetected, setGestureDetected] = useState(null);
  const [activityStatus, setActivityStatus] = useState('Monitoring');
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [newPhrase, setNewPhrase] = useState('');
  const [savedPhrases, setSavedPhrases] = useState([]);
  const [voiceWarning, setVoiceWarning] = useState('');
  const [showMotionModal, setShowMotionModal] = useState(false);
  const [pendingEmergency, setPendingEmergency] = useState(false);
  const [motionSensitivity, setMotionSensitivity] = useState(localStorage.getItem('motionSensitivity') || 'medium');
  const [motionAutoTrigger, setMotionAutoTrigger] = useState(localStorage.getItem('motionAutoTrigger') !== 'false');
  const [motionDelay, setMotionDelay] = useState(parseInt(localStorage.getItem('motionDelay')) || 5);
  
  // Demo mode state
  const [demoMode, setDemoMode] = useState(false);
  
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
    
    // Load offline queue from localStorage
    const queue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
    setOfflineQueue(queue);
  }, []);

  // Monitor online/offline status
  useEffect(() => {
    // Set initial state
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine);
      
      const handleOnline = () => {
        setIsOnline(true);
        // Sync queued messages when back online
        syncOfflineQueue();
      };
      
      const handleOffline = () => {
        setIsOnline(false);
      };
      
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }
  }, []);

  // Sync offline queue to backend when online
  const syncOfflineQueue = useCallback(async () => {
    if (!sessionId || offlineQueue.length === 0) return;
    
    const queue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
    if (queue.length === 0) return;
    
    // Try to send each queued message
    const remainingQueue = [];
    
    for (const item of queue) {
      try {
        if (item.type === 'location') {
          await fetch('/api/location', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: item.sessionId,
              latitude: item.latitude,
              longitude: item.longitude
            })
          });
        } else if (item.type === 'emergency') {
          await fetch('/api/emergency', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: item.sessionId,
              type: item.emergencyType,
              message: item.message,
              location: item.location
            })
          });
        }
      } catch (error) {
        // Keep failed items in queue
        remainingQueue.push(item);
      }
    }
    
    // Update queue
    setOfflineQueue(remainingQueue);
    localStorage.setItem('offlineQueue', JSON.stringify(remainingQueue));
  }, [sessionId, offlineQueue]);

  // Add item to offline queue
  const addToOfflineQueue = useCallback((item) => {
    const newQueue = [...offlineQueue, { ...item, timestamp: Date.now() }];
    setOfflineQueue(newQueue);
    localStorage.setItem('offlineQueue', JSON.stringify(newQueue));
  }, [offlineQueue]);

  // Track patient activity for guardian insights
  const trackActivity = useCallback((type) => {
    if (!sessionId) return;
    
    const today = new Date().toDateString();
    const activityKey = `patientActivity_${sessionId}`;
    const stored = JSON.parse(localStorage.getItem(activityKey) || '{}');
    
    // Initialize today if needed
    if (!stored[today]) {
      stored[today] = {
        messages: 0,
        locationUpdates: 0,
        emergencies: 0,
        lastActive: null
      };
    }
    
    // Update activity based on type
    if (type === 'message') stored[today].messages++;
    if (type === 'location') stored[today].locationUpdates++;
    if (type === 'emergency') stored[today].emergencies++;
    stored[today].lastActive = new Date().toISOString();
    
    localStorage.setItem(activityKey, JSON.stringify(stored));
  }, [sessionId]);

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
    const tone = localStorage.getItem('tone');
    const auto = localStorage.getItem('autoDispatch');
    const autoTime = localStorage.getItem('autoTriggerTimeout');
    const sens = localStorage.getItem('motionSensitivity');
    const autoTrig = localStorage.getItem('motionAutoTrigger');
    const delay = localStorage.getItem('motionDelay');
    const googleTTS = localStorage.getItem('useGoogleCloudTTS');
    const savedRecordings = localStorage.getItem('voiceRecordings');
    
    if (lang) setSelectedLanguage(lang);
    if (voice) setVoiceType(voice);
    if (tone) setVoiceTone(tone);
    if (auto) setAutoDispatch(auto === 'true');
    if (autoTime) setAutoTriggerTimeout(parseInt(autoTime));
    if (sens) setMotionSensitivity(sens);
    if (autoTrig) setMotionAutoTrigger(autoTrig !== 'false');
    if (delay) setMotionDelay(parseInt(delay));
    if (googleTTS) setUseGoogleCloudTTS(googleTTS === 'true');
    if (savedRecordings) setVoiceRecordings(JSON.parse(savedRecordings));
    
    // Load voices for speech synthesis
    loadVoices();
  }, []);

  // Send location to backend
  const sendLocationToBackend = useCallback(async (locationData) => {
    if (!sessionId) return;
    
    try {
      await fetch('/api/location', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: sessionId,
          latitude: locationData.lat,
          longitude: locationData.lng
        })
      });
      
      // Track location update for activity insights
      trackActivity('location');
    } catch (error) {
      console.error('Error sending location to backend:', error);
    }
  }, [sessionId, trackActivity]);

  // Get location using watchPosition for live tracking
  const getLocation = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      // Use watchPosition for continuous tracking
      navigator.geolocation.watchPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString()
          };
          setLocation(newLocation);
          setLocationError('');
          
          // Store location in localStorage for guardian to access (fallback)
          localStorage.setItem('patientLocation', JSON.stringify(newLocation));
          
          // Send location to backend for live tracking
          sendLocationToBackend(newLocation);
        },
        (error) => {
          setLocationError('Unable to get location');
          console.error('Location error:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 5000
        }
      );
    } else {
      setLocationError('Geolocation not supported');
    }
  }, [sendLocationToBackend]);

  // Get location on mount and periodically
  useEffect(() => {
    getLocation();
    const locationInterval = setInterval(getLocation, 30000); // Update every 30 seconds
    return () => clearInterval(locationInterval);
  }, [getLocation]);

  // Cleanup function
  useEffect(() => {
    if (autoDispatchTimerRef.current) {
      clearTimeout(autoDispatchTimerRef.current);
    }
  }, []);

  // Motion-based gesture detection (shake & tilt)
  useEffect(() => {
    // Gesture configuration
    const GESTURE_COOLDOWN = 3000; // 3 seconds between gestures
    const SHAKE_THRESHOLD = 25; // acceleration threshold for shake
    const TILT_THRESHOLD = 15; // degrees threshold for tilt
    
    // Tracking for gesture detection
    let lastGestureTime = 0;
    let lastX = null;
    let shakeCount = 0;
    let lastAccelTime = 0;
    
    const handleMotion = (event) => {
      const now = Date.now();
      
      // Check cooldown
      if (now - lastGestureTime < GESTURE_COOLDOWN) return;
      
      // Get acceleration data including gravity (for tilt detection)
      const acc = event.accelerationIncludingGravity || {};
      const x = acc.x || 0;
      const y = acc.y || 0;
      const z = acc.z || 0;
      
      // Shake detection: rapid acceleration changes
      const totalAccel = Math.abs(x) + Math.abs(y) + Math.abs(z);
      if (totalAccel > SHAKE_THRESHOLD) {
        if (now - lastAccelTime < 500) {
          shakeCount++;
          if (shakeCount >= 3) {
            // Shake detected - "Help me"
            triggerGesture('shake', 'Help me');
            lastGestureTime = now;
            shakeCount = 0;
          }
        } else {
          shakeCount = 1;
        }
        lastAccelTime = now;
      }
      
      // Tilt detection: sustained tilt in one direction
      if (lastX !== null) {
        const tiltDelta = x - lastX;
        
        // Tilt left: x < -15 (lean phone to left)
        if (x < -TILT_THRESHOLD) {
          triggerGesture('tilt_left', 'I need water');
          lastGestureTime = now;
        }
        // Tilt right: x > 15 (lean phone to right)
        else if (x > TILT_THRESHOLD) {
          triggerGesture('tilt_right', 'I need food');
          lastGestureTime = now;
        }
      }
      
      lastX = x;
    };
    
    // Function to handle detected gesture
    const triggerGesture = (type, message) => {
      // Show gesture feedback
      setGestureDetected({ type, message });
      
      // Clear after 2 seconds
      setTimeout(() => setGestureDetected(null), 2000);
      
      // Speak the message - use the function directly
      if (typeof speakMessage === 'function') {
        speakMessage(message);
      }
      
      // Track activity
      trackActivity('message');
    };
    
    // Check if DeviceMotionEvent is available and window exists
    if (typeof window !== 'undefined' && typeof DeviceMotionEvent !== 'undefined') {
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
      if (typeof window !== 'undefined') {
        window.removeEventListener('devicemotion', handleMotion);
      }
    };
  }, []);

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
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Check if native voice available
      const hasNative = hasNativeVoice(selectedLanguage);
      let warning = '';
      
      if (!hasNative) {
        warning = 'Native voice not available, using closest match';
        setVoiceWarning(warning);
        setTimeout(() => setVoiceWarning(''), 3000);
      }

      speakText(text, selectedLanguage, voiceType, voiceTone, voiceRecordings, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false)
      });
    }
  };

  const handleClear = () => {
    setInputText('');
  };

  // Trigger emergency alert (fall detection or manual)
  const triggerEmergency = useCallback(async (type = 'manual', message = null) => {
    setEmergencyTriggered(true);
    
    const emergencyMessage = message || 'Emergency alert triggered';
    const emergencyType = type; // 'fall_detected' or 'manual'
    
    const emergencyData = {
      sessionId,
      type: emergencyType,
      message: emergencyMessage,
      timestamp: new Date().toISOString(),
      location: location
    };
    
    // Store emergency for guardian (localStorage fallback)
    const storedEmergencies = JSON.parse(localStorage.getItem('emergencies') || '[]');
    storedEmergencies.push(emergencyData);
    localStorage.setItem('emergencies', JSON.stringify(storedEmergencies));
    
    // Track emergency for activity insights
    trackActivity('emergency');
    
    // Send to backend for live tracking
    try {
      await fetch('/api/emergency', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: sessionId,
          type: emergencyType,
          message: emergencyMessage,
          location: location ? {
            lat: location.lat,
            lng: location.lng
          } : null
        })
      });
    } catch (error) {
      console.error('Error sending emergency to backend:', error);
    }
    
    // Speak emergency message
    speakMessage('Emergency! I need help!');
    
    setTimeout(() => setEmergencyTriggered(false), 5000);
  }, [sessionId, location, speakMessage, trackActivity]);

  // Handle confirmed emergency from modal
  const handleConfirmEmergency = () => {
    setShowMotionModal(false);
    setPendingEmergency(false);
    triggerEmergency('fall_detected', 'Fall detected - possible emergency');
  };

  // Handle cancel emergency from modal
  const handleCancelEmergency = () => {
    setShowMotionModal(false);
    setPendingEmergency(false);
  };

  const handleManualSend = () => {
    if (inputText.trim()) {
      speakMessage(inputText);
      setInputText('');
      // Track activity for guardian insights
      trackActivity('message');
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
    // Track activity for guardian insights
    trackActivity('message');
  };

  const handleDeletePhrase = (index) => {
    const updatedPhrases = savedPhrases.filter((_, i) => i !== index);
    setSavedPhrases(updatedPhrases);
    localStorage.setItem('savedPhrases', JSON.stringify(updatedPhrases));
  };

  // Demo mode functions - for hackathon presentations
  const simulateFall = () => {
    // Simulate fall detection by manually triggering emergency
    triggerEmergency('fall_detected', 'Demo: Fall detected');
  };

  const simulateLocation = () => {
    // Simulate location update with random coordinates
    const mockLocation = {
      lat: 12.9716 + (Math.random() - 0.5) * 0.01,
      lng: 77.5946 + (Math.random() - 0.5) * 0.01,
      timestamp: new Date().toISOString()
    };
    setLocation(mockLocation);
    localStorage.setItem('patientLocation', JSON.stringify(mockLocation));
    sendLocationToBackend(mockLocation);
    trackActivity('location');
  };

  const simulateEmergency = () => {
    // Simulate manual emergency trigger
    triggerEmergency('manual', 'Demo: Emergency button pressed');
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
              onClick={() => setDemoMode(!demoMode)}
              className={`p-2 rounded-xl transition-colors ${demoMode ? 'bg-black dark:bg-white text-white dark:text-black' : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'}`}
              title="Demo Mode"
            >
              <Zap className="w-5 h-5" />
            </button>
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
            {/* Gesture feedback indicator */}
            {gestureDetected && (
              <span className="text-xs text-blue-500 font-medium animate-pulse">
                → {gestureDetected.message}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 py-6 flex flex-col gap-6 overflow-y-auto">
        
        {/* Demo Mode Panel */}
        {demoMode && (
          <div className="bg-black dark:bg-white rounded-2xl p-4 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white dark:text-black">
                🎯 Demo Mode
              </h3>
              <button 
                onClick={() => setDemoMode(false)}
                className="p-1 hover:bg-gray-800 dark:hover:bg-gray-200 rounded-full"
              >
                <X className="w-4 h-4 text-white dark:text-black" />
              </button>
            </div>
            <p className="text-xs text-gray-300 dark:text-gray-600 mb-3">
              Simulate scenarios for demo
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={simulateFall}
                className="flex flex-col items-center gap-1 p-3 bg-red-500 hover:bg-red-600 rounded-xl transition-all active:scale-95"
              >
                <Zap className="w-5 h-5 text-white" />
                <span className="text-xs font-medium text-white">Fall</span>
              </button>
              <button
                onClick={simulateLocation}
                className="flex flex-col items-center gap-1 p-3 bg-gray-800 dark:bg-gray-200 hover:bg-gray-700 dark:hover:bg-gray-300 rounded-xl transition-all active:scale-95"
              >
                <Navigation className="w-5 h-5 text-white dark:text-black" />
                <span className="text-xs font-medium text-white dark:text-black">Location</span>
              </button>
              <button
                onClick={simulateEmergency}
                className="flex flex-col items-center gap-1 p-3 bg-red-500 hover:bg-red-600 rounded-xl transition-all active:scale-95"
              >
                <AlertCircle className="w-5 h-5 text-white" />
                <span className="text-xs font-medium text-white">Emergency</span>
              </button>
            </div>
          </div>
        )}
        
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
